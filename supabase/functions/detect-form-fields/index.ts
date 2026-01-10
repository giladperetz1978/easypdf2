import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface FieldMatch {
  fieldType: 'firstName' | 'lastName' | 'idNumber' | 'phone' | 'email' | 'address' | 'city';
  x: number;
  y: number;
  language: 'he' | 'en';
}

interface DetectionResult {
  fields: FieldMatch[];
  documentLanguage: 'he' | 'en';
  signatureArea?: { x: number; y: number };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { pdfText, pageWidth, pageHeight, pageImage } = await req.json();

    if (!pdfText && !pageImage) {
      return new Response(JSON.stringify({ error: 'PDF text or image is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    console.log('Analyzing PDF text for field detection...');
    console.log('Text length:', pdfText.length);
    console.log('Page dimensions:', pageWidth, 'x', pageHeight);

    const systemPrompt = `You are an expert at analyzing form documents and identifying EXACT field locations for auto-fill.
You are analyzing an IMAGE of a form. Your task is to find the EXACT pixel positions where user data should be typed.

CRITICAL RULES:
1. Identify the document language (Hebrew 'he' or English 'en') based on the majority of text
2. Look for form field indicators:
   - Empty lines next to labels (______, ........, or blank spaces)
   - Text boxes or input areas
   - Labels like: שם פרטי, שם משפחה, ת.ז., טלפון, דוא"ל, כתובת, עיר (Hebrew)
   - Labels like: First Name, Last Name, ID, Phone, Email, Address, City (English)
3. Return the EXACT X,Y percentage position (0-100) where TEXT SHOULD BE TYPED
   - NOT the label position - the INPUT/BLANK AREA position
   - For RTL (Hebrew) forms: input is usually to the LEFT of the label
   - For LTR (English) forms: input is usually to the RIGHT of the label
4. If you see underlines (______) or dots (......), place the field at the START of that line
5. Email is ALWAYS filled in English regardless of document language
6. Look for signature areas: "חתימה", "signature", empty boxes at bottom

ACCURACY IS CRITICAL - measure positions carefully from the image!

Respond ONLY with valid JSON:
{
  "documentLanguage": "he" or "en",
  "fields": [
    { "fieldType": "firstName", "x": 25, "y": 30, "language": "he" },
    { "fieldType": "lastName", "x": 25, "y": 35, "language": "he" }
  ],
  "signatureArea": { "x": 20, "y": 85 } or null
}

Field types: firstName, lastName, idNumber, phone, email, address, city`;

    // Build messages based on whether we have an image
    const messages: any[] = [
      { role: 'system', content: systemPrompt }
    ];

    if (pageImage) {
      // Use vision with the actual page image
      messages.push({
        role: 'user',
        content: [
          {
            type: 'image_url',
            image_url: { url: pageImage }
          },
          {
            type: 'text',
            text: `Analyze this form image and identify the EXACT positions where user data should be filled in. The page dimensions are ${pageWidth}x${pageHeight} pixels. Return percentage-based coordinates (0-100).${pdfText ? `\n\nExtracted text for context:\n${pdfText.substring(0, 3000)}` : ''}`
          }
        ]
      });
    } else {
      // Fallback to text-only analysis
      messages.push({
        role: 'user',
        content: `Analyze this form text and identify field positions:\n\n${pdfText.substring(0, 8000)}`
      });
    }

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash', // Use 2.5 for better vision support
        messages,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI gateway error:', response.status, errorText);
      
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }), {
          status: 429,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: 'AI credits required. Please add credits to continue.' }), {
          status: 402,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const aiResponse = data.choices?.[0]?.message?.content;

    console.log('AI response:', aiResponse);

    // Parse the JSON from AI response
    let result: DetectionResult;
    try {
      // Extract JSON from response (handle markdown code blocks)
      let jsonStr = aiResponse;
      const jsonMatch = aiResponse.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
      if (jsonMatch) {
        jsonStr = jsonMatch[1];
      }
      const parsed = JSON.parse(jsonStr.trim());
      result = {
        documentLanguage: parsed.documentLanguage || 'he',
        fields: parsed.fields || [],
        signatureArea: parsed.signatureArea || undefined
      };
    } catch (parseError) {
      console.error('Failed to parse AI response:', parseError);
      // Fallback to basic detection
      result = {
        documentLanguage: /[\u0590-\u05FF]/.test(pdfText) ? 'he' : 'en',
        fields: [],
        signatureArea: undefined
      };
    }

    // Convert percentage positions to actual pixel positions
    const finalResult: DetectionResult = {
      documentLanguage: result.documentLanguage,
      fields: result.fields.map(field => ({
        ...field,
        x: Math.round((field.x / 100) * pageWidth),
        y: Math.round((field.y / 100) * pageHeight),
      })),
      signatureArea: result.signatureArea ? {
        x: Math.round((result.signatureArea.x / 100) * pageWidth),
        y: Math.round((result.signatureArea.y / 100) * pageHeight),
      } : undefined
    };

    console.log('Final detection result:', JSON.stringify(finalResult));

    return new Response(JSON.stringify(finalResult), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : 'Unknown error';
    console.error('Error in detect-form-fields:', errorMessage);
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

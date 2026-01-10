import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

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

export function useAIFieldDetection() {
  const [isDetecting, setIsDetecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const detectFields = useCallback(async (
    pdfText: string,
    pageWidth: number,
    pageHeight: number,
    pageImage?: string
  ): Promise<DetectionResult | null> => {
    setIsDetecting(true);
    setError(null);

    try {
      const { data, error: fnError } = await supabase.functions.invoke('detect-form-fields', {
        body: { pdfText, pageWidth, pageHeight, pageImage }
      });

      if (fnError) {
        throw new Error(fnError.message);
      }

      if (data.error) {
        throw new Error(data.error);
      }

      return data as DetectionResult;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to detect fields';
      setError(message);
      console.error('AI field detection error:', err);
      return null;
    } finally {
      setIsDetecting(false);
    }
  }, []);

  return {
    detectFields,
    isDetecting,
    error,
  };
}

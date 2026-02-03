import { Filesystem, Directory } from '@capacitor/filesystem';
import { Capacitor } from '@capacitor/core';

/**
 * Converts a Blob to a base64 data string (without the data URL prefix)
 */
async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        // Remove the data URL prefix (e.g., "data:application/pdf;base64,")
        const base64 = reader.result.split(',')[1];
        resolve(base64);
      } else {
        reject(new Error('Failed to read blob as base64'));
      }
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Downloads a file using native Capacitor Filesystem on mobile,
 * or standard web APIs on desktop/browser
 */
export async function downloadFile(
  blob: Blob,
  fileName: string,
  mimeType: string
): Promise<{ success: boolean; method: string }> {
  const isNative = Capacitor.isNativePlatform();
  
  console.log(`[Download] Starting download: ${fileName}, isNative: ${isNative}`);

  // Method 1: Native Capacitor Filesystem (for Android/iOS apps)
  if (isNative) {
    try {
      console.log('[Download] Using Capacitor Filesystem...');
      
      const base64Data = await blobToBase64(blob);
      console.log(`[Download] Converted to base64, length: ${base64Data.length}`);
      
      // Save to Downloads directory on Android
      const result = await Filesystem.writeFile({
        path: fileName,
        data: base64Data,
        directory: Directory.Documents,
        recursive: true,
      });
      
      console.log('[Download] File saved successfully:', result.uri);
      return { success: true, method: 'capacitor-filesystem' };
    } catch (error) {
      console.error('[Download] Capacitor Filesystem failed:', error);
      // Fall through to web methods
    }
  }

  // Method 2: Web Share API (good for mobile browsers)
  if (navigator.share && navigator.canShare) {
    try {
      console.log('[Download] Trying Web Share API...');
      const file = new File([blob], fileName, { type: mimeType });
      
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: fileName,
        });
        console.log('[Download] Web Share API succeeded');
        return { success: true, method: 'web-share' };
      }
    } catch (error) {
      console.log('[Download] Web Share API failed:', error);
    }
  }

  // Method 3: Standard download link with Blob URL
  try {
    console.log('[Download] Using standard blob download...');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    // Clean up blob URL after a delay
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    
    console.log('[Download] Standard download initiated');
    return { success: true, method: 'blob-download' };
  } catch (error) {
    console.error('[Download] Standard download failed:', error);
    return { success: false, method: 'none' };
  }
}

/**
 * Downloads a PDF file
 */
export async function downloadPDF(blob: Blob, fileName: string = 'document.pdf') {
  return downloadFile(blob, fileName, 'application/pdf');
}

/**
 * Downloads an image file
 */
export async function downloadImage(blob: Blob, fileName: string = 'image.png') {
  return downloadFile(blob, fileName, 'image/png');
}

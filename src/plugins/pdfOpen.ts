import { registerPlugin } from '@capacitor/core';

export interface PendingPdfResult {
  available: boolean;
  fileName?: string;
  mimeType?: string;
  base64?: string;
}

interface PdfOpenPlugin {
  getPendingPdf(): Promise<PendingPdfResult>;
}

export const PdfOpen = registerPlugin<PdfOpenPlugin>('PdfOpen');

export function base64ToFile(base64: string, fileName: string, mimeType: string): File {
  const binary = atob(base64);
  const length = binary.length;
  const bytes = new Uint8Array(length);
  for (let i = 0; i < length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], fileName, { type: mimeType });
}

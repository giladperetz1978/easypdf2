import { registerPlugin } from '@capacitor/core';

export interface PaddleOcrStatus {
  available: boolean;
  engine: 'paddle-mobile';
  reason?: string;
}

export interface PaddleDetectedField {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  isSignature?: boolean;
}

export interface PaddleDetectResult {
  available: boolean;
  fields: PaddleDetectedField[];
  tookMs?: number;
  reason?: string;
}

export interface PaddleDetectOptions {
  imageBase64: string;
  pageIndex: number;
}

interface PaddleOcrPlugin {
  isReady(): Promise<PaddleOcrStatus>;
  detectTableFields(options: PaddleDetectOptions): Promise<PaddleDetectResult>;
}

export const PaddleOcr = registerPlugin<PaddleOcrPlugin>('PaddleOcr');
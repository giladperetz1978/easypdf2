export type Tool = 'select' | 'text' | 'markX' | 'markV' | 'draw' | 'signature' | 'image';

export interface TextAnnotation {
  id: string;
  type: 'text';
  x: number;
  y: number;
  nudgeX?: number;
  nudgeY?: number;
  content: string;
  width?: number;
  lockWidth?: boolean;
  direction?: 'rtl' | 'ltr';
  fontSize: number;
  color: string;
  pageIndex: number;
}

export interface MarkAnnotation {
  id: string;
  type: 'markX' | 'markV';
  x: number;
  y: number;
  size: number;
  pageIndex: number;
}

export interface DrawAnnotation {
  id: string;
  type: 'draw';
  paths: { x: number; y: number }[];
  strokeWidth: number;
  color: string;
  pageIndex: number;
}

export interface SignatureAnnotation {
  id: string;
  type: 'signature';
  x: number;
  y: number;
  dataUrl: string;
  width: number;
  height: number;
  pageIndex: number;
}

export interface ImageAnnotation {
  id: string;
  type: 'image';
  x: number;
  y: number;
  dataUrl: string;
  width: number;
  height: number;
  rotation?: number;
  pageIndex: number;
}

export type Annotation = TextAnnotation | MarkAnnotation | DrawAnnotation | SignatureAnnotation | ImageAnnotation;

export interface PDFPageData {
  pageIndex: number;
  width: number;
  height: number;
}

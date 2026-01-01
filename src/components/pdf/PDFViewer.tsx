import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { cn } from '@/lib/utils';
import type { Annotation } from '@/types/pdf';
import { AnnotationLayer } from './AnnotationLayer';

// Use the worker from node_modules via URL import
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

interface PDFViewerProps {
  file: File;
  currentPage: number;
  onPageChange: (page: number) => void;
  totalPages: number;
  onTotalPagesChange: (total: number) => void;
  scale: number;
  annotations: Annotation[];
  onAnnotationAdd: (annotation: Annotation) => void;
  onAnnotationUpdate: (id: string, updates: Record<string, unknown>) => void;
  onAnnotationRemove: (id: string) => void;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  activeTool: string;
  toolSettings: {
    fontSize: number;
    textColor: string;
    markSize: number;
    strokeWidth: number;
    drawColor: string;
  };
  onPlaceSignature: (x: number, y: number) => void;
}

export function PDFViewer({
  file,
  currentPage,
  onPageChange,
  totalPages,
  onTotalPagesChange,
  scale,
  annotations,
  onAnnotationAdd,
  onAnnotationUpdate,
  onAnnotationRemove,
  selectedId,
  onSelect,
  activeTool,
  toolSettings,
  onPlaceSignature,
}: PDFViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageSize, setPageSize] = useState({ width: 0, height: 0 });

  // Load PDF with cMap support for Hebrew and other languages
  useEffect(() => {
    const loadPDF = async () => {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({
        data: arrayBuffer,
        cMapUrl: 'https://unpkg.com/pdfjs-dist@4.0.379/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: 'https://unpkg.com/pdfjs-dist@4.0.379/standard_fonts/',
      }).promise;
      setPdfDoc(pdf);
      onTotalPagesChange(pdf.numPages);
    };
    loadPDF();
  }, [file, onTotalPagesChange]);

  // Render page with high DPI support for crisp text
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;

    const renderPage = async () => {
      const page = await pdfDoc.getPage(currentPage);
      const canvas = canvasRef.current!;
      const context = canvas.getContext('2d')!;
      
      // Use device pixel ratio for sharper rendering
      const pixelRatio = window.devicePixelRatio || 1;
      const viewport = page.getViewport({ scale: scale * pixelRatio });
      
      // Set actual canvas size (high res)
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      
      // Set display size (CSS pixels)
      canvas.style.width = `${viewport.width / pixelRatio}px`;
      canvas.style.height = `${viewport.height / pixelRatio}px`;
      
      setPageSize({ 
        width: viewport.width / pixelRatio, 
        height: viewport.height / pixelRatio 
      });

      // Clear canvas and render
      context.clearRect(0, 0, canvas.width, canvas.height);
      
      await page.render({
        canvasContext: context,
        viewport,
      }).promise;
    };

    renderPage();
  }, [pdfDoc, currentPage, scale]);

  const handleCanvasClick = (e: React.MouseEvent) => {
    if (activeTool === 'select') {
      onSelect(null);
      return;
    }

    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (activeTool === 'text') {
      onAnnotationAdd({
        id: crypto.randomUUID(),
        type: 'text',
        x,
        y,
        content: '',
        fontSize: toolSettings.fontSize,
        color: toolSettings.textColor,
        pageIndex: currentPage,
      });
    } else if (activeTool === 'markX') {
      onAnnotationAdd({
        id: crypto.randomUUID(),
        type: 'markX',
        x,
        y,
        size: toolSettings.markSize,
        pageIndex: currentPage,
      });
    } else if (activeTool === 'markV') {
      onAnnotationAdd({
        id: crypto.randomUUID(),
        type: 'markV',
        x,
        y,
        size: toolSettings.markSize,
        pageIndex: currentPage,
      });
    } else if (activeTool === 'signature') {
      onPlaceSignature(x, y);
    }
  };

  const currentAnnotations = annotations.filter(a => a.pageIndex === currentPage);

  return (
    <div className="flex flex-col items-center gap-4 pt-20 pb-8">
      {/* Page navigation */}
      <div className="flex items-center gap-4 text-sm text-muted-foreground">
        <button
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          disabled={currentPage <= 1}
          className="px-3 py-1 rounded bg-secondary hover:bg-accent disabled:opacity-50"
        >
          הקודם
        </button>
        <span>
          עמוד {currentPage} מתוך {totalPages}
        </span>
        <button
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage >= totalPages}
          className="px-3 py-1 rounded bg-secondary hover:bg-accent disabled:opacity-50"
        >
          הבא
        </button>
      </div>

      {/* PDF Canvas */}
      <div
        ref={containerRef}
        className="relative bg-card rounded-lg shadow-lg overflow-hidden"
        style={{ width: pageSize.width || 'auto', height: pageSize.height || 'auto' }}
      >
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className={cn(
            "cursor-crosshair",
            activeTool === 'select' && "cursor-default"
          )}
        />
        <AnnotationLayer
          annotations={currentAnnotations}
          selectedId={selectedId}
          onSelect={onSelect}
          onUpdate={onAnnotationUpdate}
          onRemove={onAnnotationRemove}
          activeTool={activeTool}
          toolSettings={toolSettings}
          pageSize={pageSize}
          currentPage={currentPage}
          onAnnotationAdd={onAnnotationAdd}
        />
      </div>
    </div>
  );
}

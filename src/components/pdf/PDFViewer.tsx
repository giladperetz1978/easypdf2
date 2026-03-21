import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { cn } from '@/lib/utils';
import type { Annotation } from '@/types/pdf';
import type { UserProfile } from '@/types/user';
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
  onScaleChange: (scale: number) => void;
  currentUser: UserProfile | null;
  topOffset?: number;
  formFieldHighlights?: Array<{
    pageIndex: number;
    x: number;
    y: number;
    width: number;
    height: number;
    isSignature: boolean;
  }>;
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
  onScaleChange,
  currentUser,
  topOffset = 96,
  formFieldHighlights = [],
}: PDFViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageSize, setPageSize] = useState({ width: 0, height: 0 });
  const lastPinchDistRef = useRef<number | null>(null);
  
  // Track touch start position to differentiate tap vs pan
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const touchHandledRef = useRef(false); // Prevent click after touch
  const TAP_THRESHOLD = 10; // Max movement in pixels to still count as a tap

  // Pinch-to-zoom handler on PDF container
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        lastPinchDistRef.current = Math.sqrt(dx * dx + dy * dy);
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && lastPinchDistRef.current !== null) {
        e.preventDefault();
        e.stopPropagation();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const delta = dist - lastPinchDistRef.current;
        
        if (Math.abs(delta) > 15) {
          onScaleChange(Math.min(3, Math.max(0.5, scale + delta * 0.001)));
          lastPinchDistRef.current = dist;
        }
      }
    };

    const handleTouchEnd = () => {
      lastPinchDistRef.current = null;
    };

    container.addEventListener('touchstart', handleTouchStart, { passive: false });
    container.addEventListener('touchmove', handleTouchMove, { passive: false });
    container.addEventListener('touchend', handleTouchEnd);
    container.addEventListener('touchcancel', handleTouchEnd);

    return () => {
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchmove', handleTouchMove);
      container.removeEventListener('touchend', handleTouchEnd);
      container.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, [scale, onScaleChange]);

  // Load PDF with cMap support for Hebrew and other languages
  useEffect(() => {
    const loadPDF = async () => {
      const arrayBuffer = await file.arrayBuffer();
      
      const pdf = await pdfjsLib.getDocument({
        data: arrayBuffer,
        // Use CDN for cMaps - essential for Hebrew/Arabic text
        cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/cmaps/',
        cMapPacked: true,
        // Use CDN for standard fonts
        standardFontDataUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/standard_fonts/',
        // Use system fonts for better Hebrew support
        useSystemFonts: true,
        disableFontFace: false,
      }).promise;
      setPdfDoc(pdf);
      onTotalPagesChange(pdf.numPages);
    };
    loadPDF();
  }, [file, onTotalPagesChange]);

  // Render page - using transform array for HiDPI (official pdf.js approach)
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;

    const renderPage = async () => {
      const page = await pdfDoc.getPage(currentPage);
      const canvas = canvasRef.current!;
      const context = canvas.getContext('2d')!;
      
      // Get viewport at user scale
      const viewport = page.getViewport({ scale });
      
      // Get device pixel ratio for HiDPI support
      const outputScale = window.devicePixelRatio || 1;
      
      // Set canvas internal size (multiplied by outputScale for sharpness)
      canvas.width = Math.floor(viewport.width * outputScale);
      canvas.height = Math.floor(viewport.height * outputScale);

      // Use identical CSS dimensions for canvas and overlay layer to avoid zoom drift.
      const cssWidth = Math.floor(viewport.width);
      const cssHeight = Math.floor(viewport.height);
      
      // Set CSS size (what user sees)
      canvas.style.width = cssWidth + 'px';
      canvas.style.height = cssHeight + 'px';
      
      setPageSize({ 
        width: cssWidth,
        height: cssHeight,
      });

      // Use transform matrix for HiDPI - this is the official pdf.js approach
      const transform = outputScale !== 1
        ? [outputScale, 0, 0, outputScale, 0, 0] as [number, number, number, number, number, number]
        : undefined;

      // Clear canvas
      context.clearRect(0, 0, canvas.width, canvas.height);

      // Render with transform for proper HiDPI support
      await page.render({
        canvasContext: context,
        viewport,
        transform,
      }).promise;
    };

    renderPage();
  }, [pdfDoc, currentPage, scale]);

  const getEventCoords = (e: React.MouseEvent | React.TouchEvent) => {
    const container = containerRef.current;
    if (!container) return null;

    const rect = container.getBoundingClientRect();

    if ('changedTouches' in e && e.changedTouches.length > 0) {
      // For touch events, use changedTouches (works for touchend)
      const touch = e.changedTouches[0];
      return {
        x: touch.clientX - rect.left,
        y: touch.clientY - rect.top,
      };
    } else if ('touches' in e && e.touches.length > 0) {
      const touch = e.touches[0];
      return {
        x: touch.clientX - rect.left,
        y: touch.clientY - rect.top,
      };
    } else if ('clientX' in e) {
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    }
    
    return null;
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      const touch = e.touches[0];
      touchStartRef.current = {
        x: touch.clientX,
        y: touch.clientY,
        time: Date.now(),
      };
    }
  };

  const handleCanvasInteraction = (e: React.MouseEvent | React.TouchEvent) => {
    // For touch events, check if it was a tap (no significant movement)
    if ('changedTouches' in e) {
      if (touchStartRef.current) {
        const touch = e.changedTouches[0];
        const dx = Math.abs(touch.clientX - touchStartRef.current.x);
        const dy = Math.abs(touch.clientY - touchStartRef.current.y);
        
        // If moved more than threshold, it's a pan - don't create annotation
        if (dx > TAP_THRESHOLD || dy > TAP_THRESHOLD) {
          touchStartRef.current = null;
          return;
        }
      }
      touchStartRef.current = null;
    }

    if (activeTool === 'select') {
      onSelect(null);
      return;
    }

    const coords = getEventCoords(e);
    if (!coords) return;

    // Normalize coordinates to scale=1 for storage
    const x = coords.x / scale;
    const y = coords.y / scale;

    if (activeTool === 'text') {
      const newId = crypto.randomUUID();
      onAnnotationAdd({
        id: newId,
        type: 'text',
        x: (coords.x - 55) / scale,
        y: (coords.y - 10) / scale,
        content: '',
        fontSize: toolSettings.fontSize,
        color: toolSettings.textColor,
        pageIndex: currentPage,
      });
      onSelect(newId);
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
      onPlaceSignature((coords.x - 70) / scale, (coords.y - 20) / scale);
    }
  };

  const currentAnnotations = annotations.filter(a => a.pageIndex === currentPage);
  const currentHighlights = formFieldHighlights.filter((f) => f.pageIndex === currentPage);
  const navTop = Math.max(8, topOffset);

  return (
    <div className="flex flex-col items-center gap-4 pb-8" style={{ paddingTop: `${topOffset}px` }}>
      {/* Page navigation - fixed on mobile so it's always accessible */}
      {totalPages > 1 && (
        <div
          className="flex items-center gap-4 text-sm text-muted-foreground sticky z-20 bg-background/90 backdrop-blur-sm px-4 py-2 rounded-lg shadow-sm"
          style={{ top: `${navTop}px` }}
        >
          <button
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            disabled={currentPage <= 1}
            className="px-3 py-1 rounded bg-secondary hover:bg-accent disabled:opacity-50 min-w-[60px]"
          >
            הקודם
          </button>
          <span className="whitespace-nowrap">
            עמוד {currentPage} מתוך {totalPages}
          </span>
          <button
            onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
            disabled={currentPage >= totalPages}
            className="px-3 py-1 rounded bg-secondary hover:bg-accent disabled:opacity-50 min-w-[60px]"
          >
            הבא
          </button>
        </div>
      )}

      {/* Scrollable PDF Container - LTR for correct coordinate calculation */}
      <div 
        className="max-w-full max-h-[70vh] overflow-auto touch-pan-x touch-pan-y"
        style={{ WebkitOverflowScrolling: 'touch', direction: 'ltr' }}
      >
        {/* PDF Canvas */}
        <div
          ref={containerRef}
          className="relative bg-card rounded-lg shadow-lg"
          style={{ width: pageSize.width || 'auto', height: pageSize.height || 'auto', direction: 'ltr' }}
        >
          <canvas
            ref={canvasRef}
            onClick={(e) => {
              // Skip if touch already handled this interaction
              if (touchHandledRef.current) {
                touchHandledRef.current = false;
                return;
              }
              handleCanvasInteraction(e);
            }}
            onTouchStart={handleTouchStart}
            onTouchEnd={(e) => {
              handleCanvasInteraction(e);
              // Flag to prevent the subsequent click event from duplicating
              touchHandledRef.current = true;
              setTimeout(() => { touchHandledRef.current = false; }, 400);
            }}
            className={cn(
              "cursor-crosshair",
              activeTool === 'select' && "cursor-default",
              activeTool === 'draw' && "touch-none"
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
            scale={scale}
            currentUser={currentUser}
          />

          {currentHighlights.map((field, index) => (
            <div
              key={`${field.pageIndex}-${field.x}-${field.y}-${index}`}
              className="absolute pointer-events-none border-2 rounded"
              style={{
                left: field.x * scale,
                top: field.y * scale,
                width: Math.max(24, field.width * scale),
                height: Math.max(16, field.height * scale),
                borderColor: 'rgba(34, 197, 94, 0.95)',
                backgroundColor: field.isSignature ? 'rgba(34, 197, 94, 0.12)' : 'rgba(34, 197, 94, 0.18)',
                boxShadow: '0 0 0 1px rgba(34, 197, 94, 0.4) inset',
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

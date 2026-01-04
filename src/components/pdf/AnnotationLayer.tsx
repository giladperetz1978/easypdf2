import React, { useState, useRef, useEffect } from 'react';
import { X, Trash2, GripVertical } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Annotation, TextAnnotation, MarkAnnotation, DrawAnnotation, SignatureAnnotation } from '@/types/pdf';

interface AnnotationLayerProps {
  annotations: Annotation[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onUpdate: (id: string, updates: Record<string, unknown>) => void;
  onRemove: (id: string) => void;
  activeTool: string;
  toolSettings: {
    fontSize: number;
    textColor: string;
    markSize: number;
    strokeWidth: number;
    drawColor: string;
  };
  pageSize: { width: number; height: number };
  currentPage: number;
  onAnnotationAdd: (annotation: Annotation) => void;
  scale: number;
}

export function AnnotationLayer({
  annotations,
  selectedId,
  onSelect,
  onUpdate,
  onRemove,
  activeTool,
  toolSettings,
  pageSize,
  currentPage,
  onAnnotationAdd,
  scale,
}: AnnotationLayerProps) {
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawPath, setDrawPath] = useState<{ x: number; y: number }[]>([]);
  const layerRef = useRef<HTMLDivElement>(null);

  const getEventCoords = (e: React.MouseEvent | React.TouchEvent | MouseEvent | TouchEvent) => {
    const rect = layerRef.current?.getBoundingClientRect();
    if (!rect) return null;

    if ('touches' in e) {
      const touch = e.touches[0] || (e as TouchEvent).changedTouches[0];
      if (!touch) return null;
      return {
        // Normalize to scale=1 for storage
        x: (touch.clientX - rect.left) / scale,
        y: (touch.clientY - rect.top) / scale,
      };
    }
    
    return {
      // Normalize to scale=1 for storage
      x: ((e as MouseEvent).clientX - rect.left) / scale,
      y: ((e as MouseEvent).clientY - rect.top) / scale,
    };
  };

  const handleStart = (e: React.MouseEvent | React.TouchEvent) => {
    if (activeTool !== 'draw') return;
    e.preventDefault();
    
    const coords = getEventCoords(e);
    if (!coords) return;

    setIsDrawing(true);
    setDrawPath([coords]);
  };

  const handleMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || activeTool !== 'draw') return;
    e.preventDefault();

    const coords = getEventCoords(e);
    if (!coords) return;

    setDrawPath(prev => [...prev, coords]);
  };

  const handleEnd = () => {
    if (!isDrawing || drawPath.length < 2) {
      setIsDrawing(false);
      setDrawPath([]);
      return;
    }

    onAnnotationAdd({
      id: crypto.randomUUID(),
      type: 'draw',
      paths: drawPath,
      strokeWidth: toolSettings.strokeWidth,
      color: toolSettings.drawColor,
      pageIndex: currentPage,
    });

    setIsDrawing(false);
    setDrawPath([]);
  };

  // Only capture mouse events for drawing tool
  const shouldCaptureEvents = activeTool === 'draw';

  return (
    <div
      ref={layerRef}
      className={cn(
        "absolute inset-0 touch-none",
        shouldCaptureEvents ? "pointer-events-auto" : "pointer-events-none"
      )}
      onMouseDown={shouldCaptureEvents ? handleStart : undefined}
      onMouseMove={shouldCaptureEvents ? handleMove : undefined}
      onMouseUp={shouldCaptureEvents ? handleEnd : undefined}
      onMouseLeave={shouldCaptureEvents ? handleEnd : undefined}
      onTouchStart={shouldCaptureEvents ? handleStart : undefined}
      onTouchMove={shouldCaptureEvents ? handleMove : undefined}
      onTouchEnd={shouldCaptureEvents ? handleEnd : undefined}
      onTouchCancel={shouldCaptureEvents ? handleEnd : undefined}
    >
      {/* Current drawing path - scaled for display */}
      {isDrawing && drawPath.length > 0 && (
        <svg className="absolute inset-0 w-full h-full pointer-events-none">
          <path
            d={pathToSvg(drawPath.map(p => ({ x: p.x * scale, y: p.y * scale })))}
            fill="none"
            stroke={toolSettings.drawColor}
            strokeWidth={toolSettings.strokeWidth * scale}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}

      {/* Rendered annotations */}
      {annotations.map((ann) => (
        <AnnotationItem
          key={ann.id}
          annotation={ann}
          isSelected={selectedId === ann.id}
          onSelect={onSelect}
          onUpdate={onUpdate}
          onRemove={onRemove}
          activeTool={activeTool}
          scale={scale}
        />
      ))}
    </div>
  );
}

interface AnnotationItemProps {
  annotation: Annotation;
  isSelected: boolean;
  onSelect: (id: string | null) => void;
  onUpdate: (id: string, updates: Record<string, unknown>) => void;
  onRemove: (id: string) => void;
  activeTool: string;
  scale: number;
}

function AnnotationItem({
  annotation,
  isSelected,
  onSelect,
  onUpdate,
  onRemove,
  activeTool,
  scale,
}: AnnotationItemProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const getEventClientCoords = (e: MouseEvent | TouchEvent) => {
    if ('touches' in e) {
      const touch = e.touches[0] || e.changedTouches[0];
      return { clientX: touch.clientX, clientY: touch.clientY };
    }
    return { clientX: e.clientX, clientY: e.clientY };
  };

  const handlePointerDown = (e: React.MouseEvent | React.TouchEvent) => {
    if (activeTool !== 'select') return;
    e.stopPropagation();
    e.preventDefault();
    onSelect(annotation.id);
    setIsDragging(true);
    
    if ('touches' in e) {
      const touch = e.touches[0];
      setDragStart({ x: touch.clientX, y: touch.clientY });
    } else {
      setDragStart({ x: e.clientX, y: e.clientY });
    }
  };

  useEffect(() => {
    if (!isDragging) return;

    const handleMove = (e: MouseEvent | TouchEvent) => {
      e.preventDefault();
      const { clientX, clientY } = getEventClientCoords(e);
      const dx = (clientX - dragStart.x) / scale;
      const dy = (clientY - dragStart.y) / scale;
      
      if ('x' in annotation && 'y' in annotation) {
        onUpdate(annotation.id, {
          x: annotation.x + dx,
          y: annotation.y + dy,
        });
      }
      setDragStart({ x: clientX, y: clientY });
    };

    const handleUp = () => {
      setIsDragging(false);
    };

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    window.addEventListener('touchmove', handleMove, { passive: false });
    window.addEventListener('touchend', handleUp);
    window.addEventListener('touchcancel', handleUp);
    
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
      window.removeEventListener('touchmove', handleMove);
      window.removeEventListener('touchend', handleUp);
      window.removeEventListener('touchcancel', handleUp);
    };
  }, [isDragging, dragStart, annotation, onUpdate, scale]);

  if (annotation.type === 'text') {
    return (
      <TextAnnotationItem
        annotation={annotation}
        isSelected={isSelected}
        onPointerDown={handlePointerDown}
        onUpdate={onUpdate}
        onRemove={onRemove}
        scale={scale}
      />
    );
  }

  if (annotation.type === 'markX' || annotation.type === 'markV') {
    return (
      <MarkAnnotationItem
        annotation={annotation}
        isSelected={isSelected}
        onPointerDown={handlePointerDown}
        onRemove={onRemove}
        scale={scale}
      />
    );
  }

  if (annotation.type === 'draw') {
    return (
      <DrawAnnotationItem
        annotation={annotation}
        isSelected={isSelected}
        onClick={() => onSelect(annotation.id)}
        onRemove={onRemove}
        scale={scale}
      />
    );
  }

  if (annotation.type === 'signature') {
    return (
      <SignatureAnnotationItem
        annotation={annotation}
        isSelected={isSelected}
        onPointerDown={handlePointerDown}
        onRemove={onRemove}
        scale={scale}
      />
    );
  }

  return null;
}

function TextAnnotationItem({
  annotation,
  isSelected,
  onPointerDown,
  onUpdate,
  onRemove,
  scale,
}: {
  annotation: TextAnnotation;
  isSelected: boolean;
  onPointerDown: (e: React.MouseEvent | React.TouchEvent) => void;
  onUpdate: (id: string, updates: Record<string, unknown>) => void;
  onRemove: (id: string) => void;
  scale: number;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (isSelected && annotation.content === '' && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [isSelected, annotation.content]);

  // Auto-resize textarea based on content
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
    }
  }, [annotation.content, annotation.fontSize, scale]);

  // Calculate width based on longest line
  const getTextWidth = () => {
    const lines = annotation.content.split('\n');
    const longestLine = lines.reduce((a, b) => a.length > b.length ? a : b, '');
    // Approximate width: characters * fontSize * 0.6 (average character width ratio)
    const minWidth = 100;
    const charWidth = annotation.fontSize * scale * 0.6;
    const calculatedWidth = Math.max(longestLine.length * charWidth, minWidth);
    return calculatedWidth;
  };

  return (
    <div
      className={cn(
        "absolute group pointer-events-auto touch-none",
        isSelected && "ring-2 ring-primary rounded"
      )}
      style={{ left: annotation.x * scale, top: annotation.y * scale }}
      onMouseDown={onPointerDown}
      onTouchStart={onPointerDown}
    >
      <textarea
        ref={textareaRef}
        value={annotation.content}
        onChange={(e) => onUpdate(annotation.id, { content: e.target.value })}
        className="bg-transparent border-none outline-none resize-none overflow-hidden"
        style={{
          fontSize: annotation.fontSize * scale,
          color: annotation.color,
          direction: 'rtl',
          width: getTextWidth(),
          minWidth: '100px',
          lineHeight: 1.2,
        }}
        placeholder="הקלד טקסט..."
        rows={1}
      />
      {isSelected && (
        <button
          onClick={() => onRemove(annotation.id)}
          className="absolute -top-2 -right-2 p-1 bg-destructive text-destructive-foreground rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
        >
          <X className="w-3 h-3" />
        </button>
      )}
    </div>
  );
}

function MarkAnnotationItem({
  annotation,
  isSelected,
  onPointerDown,
  onRemove,
  scale,
}: {
  annotation: MarkAnnotation;
  isSelected: boolean;
  onPointerDown: (e: React.MouseEvent | React.TouchEvent) => void;
  onRemove: (id: string) => void;
  scale: number;
}) {
  const baseSize = 12;
  const size = (baseSize + annotation.size * 3) * scale;

  return (
    <div
      className={cn(
        "absolute flex items-center justify-center cursor-move group pointer-events-auto touch-none",
        isSelected && "ring-2 ring-primary rounded"
      )}
      style={{
        left: annotation.x * scale - size / 2,
        top: annotation.y * scale - size / 2,
        width: size,
        height: size,
      }}
      onMouseDown={onPointerDown}
      onTouchStart={onPointerDown}
    >
      <span
        className="font-bold text-foreground select-none"
        style={{ fontSize: size * 0.8 }}
      >
        {annotation.type === 'markX' ? '✗' : '✓'}
      </span>
      {isSelected && (
        <button
          onClick={() => onRemove(annotation.id)}
          className="absolute -top-2 -right-2 p-1 bg-destructive text-destructive-foreground rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
        >
          <X className="w-3 h-3" />
        </button>
      )}
    </div>
  );
}

function DrawAnnotationItem({
  annotation,
  isSelected,
  onClick,
  onRemove,
  scale,
}: {
  annotation: DrawAnnotation;
  isSelected: boolean;
  onClick: () => void;
  onRemove: (id: string) => void;
  scale: number;
}) {
  const scaledPath = annotation.paths.map(p => ({ x: p.x * scale, y: p.y * scale }));
  
  return (
    <svg
      className={cn(
        "absolute inset-0 w-full h-full pointer-events-none",
        isSelected && "outline outline-2 outline-primary"
      )}
      onClick={onClick}
    >
      <path
        d={pathToSvg(scaledPath)}
        fill="none"
        stroke={annotation.color}
        strokeWidth={annotation.strokeWidth * scale}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="pointer-events-stroke cursor-pointer"
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
      />
    </svg>
  );
}

function SignatureAnnotationItem({
  annotation,
  isSelected,
  onPointerDown,
  onRemove,
  scale,
}: {
  annotation: SignatureAnnotation;
  isSelected: boolean;
  onPointerDown: (e: React.MouseEvent | React.TouchEvent) => void;
  onRemove: (id: string) => void;
  scale: number;
}) {
  return (
    <div
      className={cn(
        "absolute cursor-move group pointer-events-auto touch-none bg-transparent",
        isSelected && "ring-2 ring-primary rounded"
      )}
      style={{
        left: annotation.x * scale,
        top: annotation.y * scale,
        width: annotation.width * scale,
        height: annotation.height * scale,
      }}
      onMouseDown={onPointerDown}
      onTouchStart={onPointerDown}
    >
      <img
        src={annotation.dataUrl}
        alt="חתימה"
        className="w-full h-full object-contain pointer-events-none"
        style={{ background: 'transparent' }}
      />
      {isSelected && (
        <button
          onClick={() => onRemove(annotation.id)}
          className="absolute -top-2 -right-2 p-1 bg-destructive text-destructive-foreground rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
        >
          <X className="w-3 h-3" />
        </button>
      )}
    </div>
  );
}

function pathToSvg(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    d += ` L ${points[i].x} ${points[i].y}`;
  }
  return d;
}

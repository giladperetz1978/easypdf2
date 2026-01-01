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
        x: touch.clientX - rect.left,
        y: touch.clientY - rect.top,
      };
    }
    
    return {
      x: (e as MouseEvent).clientX - rect.left,
      y: (e as MouseEvent).clientY - rect.top,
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
      {/* Current drawing path */}
      {isDrawing && drawPath.length > 0 && (
        <svg className="absolute inset-0 w-full h-full pointer-events-none">
          <path
            d={pathToSvg(drawPath)}
            fill="none"
            stroke={toolSettings.drawColor}
            strokeWidth={toolSettings.strokeWidth}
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
}

function AnnotationItem({
  annotation,
  isSelected,
  onSelect,
  onUpdate,
  onRemove,
  activeTool,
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
      const dx = clientX - dragStart.x;
      const dy = clientY - dragStart.y;
      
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
  }, [isDragging, dragStart, annotation, onUpdate]);

  if (annotation.type === 'text') {
    return (
      <TextAnnotationItem
        annotation={annotation}
        isSelected={isSelected}
        onPointerDown={handlePointerDown}
        onUpdate={onUpdate}
        onRemove={onRemove}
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
}: {
  annotation: TextAnnotation;
  isSelected: boolean;
  onPointerDown: (e: React.MouseEvent | React.TouchEvent) => void;
  onUpdate: (id: string, updates: Record<string, unknown>) => void;
  onRemove: (id: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isSelected && annotation.content === '' && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isSelected, annotation.content]);

  return (
    <div
      className={cn(
        "absolute group pointer-events-auto touch-none",
        isSelected && "ring-2 ring-primary rounded"
      )}
      style={{ left: annotation.x, top: annotation.y }}
      onMouseDown={onPointerDown}
      onTouchStart={onPointerDown}
    >
      <input
        ref={inputRef}
        type="text"
        value={annotation.content}
        onChange={(e) => onUpdate(annotation.id, { content: e.target.value })}
        className="bg-transparent border-none outline-none min-w-[100px]"
        style={{
          fontSize: annotation.fontSize,
          color: annotation.color,
          direction: 'rtl',
        }}
        placeholder="הקלד טקסט..."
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
}: {
  annotation: MarkAnnotation;
  isSelected: boolean;
  onPointerDown: (e: React.MouseEvent | React.TouchEvent) => void;
  onRemove: (id: string) => void;
}) {
  const baseSize = 12;
  const size = baseSize + annotation.size * 3;

  return (
    <div
      className={cn(
        "absolute flex items-center justify-center cursor-move group pointer-events-auto touch-none",
        isSelected && "ring-2 ring-primary rounded"
      )}
      style={{
        left: annotation.x - size / 2,
        top: annotation.y - size / 2,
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
}: {
  annotation: DrawAnnotation;
  isSelected: boolean;
  onClick: () => void;
  onRemove: (id: string) => void;
}) {
  return (
    <svg
      className={cn(
        "absolute inset-0 w-full h-full pointer-events-none",
        isSelected && "outline outline-2 outline-primary"
      )}
      onClick={onClick}
    >
      <path
        d={pathToSvg(annotation.paths)}
        fill="none"
        stroke={annotation.color}
        strokeWidth={annotation.strokeWidth}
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
}: {
  annotation: SignatureAnnotation;
  isSelected: boolean;
  onPointerDown: (e: React.MouseEvent | React.TouchEvent) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div
      className={cn(
        "absolute cursor-move group pointer-events-auto touch-none",
        isSelected && "ring-2 ring-primary rounded"
      )}
      style={{
        left: annotation.x,
        top: annotation.y,
        width: annotation.width,
        height: annotation.height,
      }}
      onMouseDown={onPointerDown}
      onTouchStart={onPointerDown}
    >
      <img
        src={annotation.dataUrl}
        alt="חתימה"
        className="w-full h-full object-contain pointer-events-none"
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

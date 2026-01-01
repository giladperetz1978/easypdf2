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

  const handleMouseDown = (e: React.MouseEvent) => {
    if (activeTool !== 'draw') return;
    
    const rect = layerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    setIsDrawing(true);
    setDrawPath([{ x, y }]);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDrawing || activeTool !== 'draw') return;

    const rect = layerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    setDrawPath(prev => [...prev, { x, y }]);
  };

  const handleMouseUp = () => {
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
        "absolute inset-0",
        shouldCaptureEvents ? "pointer-events-auto" : "pointer-events-none"
      )}
      onMouseDown={shouldCaptureEvents ? handleMouseDown : undefined}
      onMouseMove={shouldCaptureEvents ? handleMouseMove : undefined}
      onMouseUp={shouldCaptureEvents ? handleMouseUp : undefined}
      onMouseLeave={shouldCaptureEvents ? handleMouseUp : undefined}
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

  const handleMouseDown = (e: React.MouseEvent) => {
    if (activeTool !== 'select') return;
    e.stopPropagation();
    onSelect(annotation.id);
    setIsDragging(true);
    setDragStart({ x: e.clientX, y: e.clientY });
  };

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      const dx = e.clientX - dragStart.x;
      const dy = e.clientY - dragStart.y;
      
      if ('x' in annotation && 'y' in annotation) {
        onUpdate(annotation.id, {
          x: annotation.x + dx,
          y: annotation.y + dy,
        });
      }
      setDragStart({ x: e.clientX, y: e.clientY });
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, dragStart, annotation, onUpdate]);

  if (annotation.type === 'text') {
    return (
      <TextAnnotationItem
        annotation={annotation}
        isSelected={isSelected}
        onMouseDown={handleMouseDown}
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
        onMouseDown={handleMouseDown}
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
        onMouseDown={handleMouseDown}
        onRemove={onRemove}
      />
    );
  }

  return null;
}

function TextAnnotationItem({
  annotation,
  isSelected,
  onMouseDown,
  onUpdate,
  onRemove,
}: {
  annotation: TextAnnotation;
  isSelected: boolean;
  onMouseDown: (e: React.MouseEvent) => void;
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
        "absolute group pointer-events-auto",
        isSelected && "ring-2 ring-primary rounded"
      )}
      style={{ left: annotation.x, top: annotation.y }}
      onMouseDown={onMouseDown}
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
  onMouseDown,
  onRemove,
}: {
  annotation: MarkAnnotation;
  isSelected: boolean;
  onMouseDown: (e: React.MouseEvent) => void;
  onRemove: (id: string) => void;
}) {
  const baseSize = 12;
  const size = baseSize + annotation.size * 3;

  return (
    <div
      className={cn(
        "absolute flex items-center justify-center cursor-move group pointer-events-auto",
        isSelected && "ring-2 ring-primary rounded"
      )}
      style={{
        left: annotation.x - size / 2,
        top: annotation.y - size / 2,
        width: size,
        height: size,
      }}
      onMouseDown={onMouseDown}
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
  onMouseDown,
  onRemove,
}: {
  annotation: SignatureAnnotation;
  isSelected: boolean;
  onMouseDown: (e: React.MouseEvent) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div
      className={cn(
        "absolute cursor-move group pointer-events-auto",
        isSelected && "ring-2 ring-primary rounded"
      )}
      style={{
        left: annotation.x,
        top: annotation.y,
        width: annotation.width,
        height: annotation.height,
      }}
      onMouseDown={onMouseDown}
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

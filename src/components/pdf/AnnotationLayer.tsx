import React, { useState, useRef, useEffect } from 'react';
import { X, Trash2, GripVertical, RotateCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Annotation, TextAnnotation, MarkAnnotation, DrawAnnotation, SignatureAnnotation, ImageAnnotation } from '@/types/pdf';
import type { UserProfile } from '@/types/user';
import { TextAutocomplete } from './TextAutocomplete';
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
  currentUser: UserProfile | null;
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
  currentUser,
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
          currentUser={currentUser}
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
  currentUser: UserProfile | null;
}

function AnnotationItem({
  annotation,
  isSelected,
  onSelect,
  onUpdate,
  onRemove,
  activeTool,
  scale,
  currentUser,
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
        currentUser={currentUser}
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

  if (annotation.type === 'image') {
    return (
      <ImageAnnotationItem
        annotation={annotation}
        isSelected={isSelected}
        onPointerDown={handlePointerDown}
        onUpdate={onUpdate}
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
  currentUser,
}: {
  annotation: TextAnnotation;
  isSelected: boolean;
  onPointerDown: (e: React.MouseEvent | React.TouchEvent) => void;
  onUpdate: (id: string, updates: Record<string, unknown>) => void;
  onRemove: (id: string) => void;
  scale: number;
  currentUser: UserProfile | null;
}) {
  const contentDirection = annotation.direction ?? 'ltr';

  return (
    <div
      className={cn(
        "absolute group pointer-events-auto touch-none",
        isSelected && "ring-2 ring-primary rounded"
      )}
      style={{
        left: annotation.x * scale + (annotation.nudgeX ?? 0),
        top: annotation.y * scale + (annotation.nudgeY ?? 0),
        width: annotation.lockWidth ? (annotation.width ?? 100) * scale : undefined,
      }}
      onMouseDown={onPointerDown}
      onTouchStart={onPointerDown}
    >
      {annotation.lockWidth && !isSelected ? (
        <div
          className="pointer-events-none select-none"
          style={{
            width: `${annotation.width ?? 100}px`,
            minWidth: `${annotation.width ?? 100}px`,
            fontSize: annotation.fontSize,
            lineHeight: 1.2,
            color: annotation.color,
            direction: contentDirection,
            textAlign: 'center',
            whiteSpace: 'nowrap',
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        >
          {annotation.content}
        </div>
      ) : (
        <TextAutocomplete
          value={annotation.content}
          onChange={(value) => onUpdate(annotation.id, { content: value })}
          user={currentUser}
          fontSize={annotation.fontSize}
          color={annotation.color}
          scale={scale}
          isSelected={isSelected}
          minWidth={annotation.width}
          lockWidth={annotation.lockWidth}
          directionOverride={annotation.direction}
        />
      )}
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

function ImageAnnotationItem({
  annotation,
  isSelected,
  onPointerDown,
  onUpdate,
  onRemove,
  scale,
}: {
  annotation: ImageAnnotation;
  isSelected: boolean;
  onPointerDown: (e: React.MouseEvent | React.TouchEvent) => void;
  onUpdate: (id: string, updates: Record<string, unknown>) => void;
  onRemove: (id: string) => void;
  scale: number;
}) {
  const [isResizing, setIsResizing] = useState(false);
  const resizeStartRef = useRef<{ x: number; y: number; w: number; h: number } | null>(null);

  const handleResizeStart = (e: React.MouseEvent | React.TouchEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setIsResizing(true);
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    resizeStartRef.current = {
      x: clientX,
      y: clientY,
      w: annotation.width,
      h: annotation.height,
    };
  };

  useEffect(() => {
    if (!isResizing) return;

    const handleMove = (e: MouseEvent | TouchEvent) => {
      e.preventDefault();
      if (!resizeStartRef.current) return;
      const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
      const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
      const dx = (clientX - resizeStartRef.current.x) / scale;
      const dy = (clientY - resizeStartRef.current.y) / scale;
      // Maintain aspect ratio
      const aspectRatio = resizeStartRef.current.w / resizeStartRef.current.h;
      const delta = Math.max(dx, dy / aspectRatio);
      const newW = Math.max(30, resizeStartRef.current.w + delta);
      const newH = newW / aspectRatio;
      onUpdate(annotation.id, { width: newW, height: newH });
    };

    const handleUp = () => {
      setIsResizing(false);
      resizeStartRef.current = null;
    };

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    window.addEventListener('touchmove', handleMove, { passive: false });
    window.addEventListener('touchend', handleUp);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
      window.removeEventListener('touchmove', handleMove);
      window.removeEventListener('touchend', handleUp);
    };
  }, [isResizing, annotation.id, annotation.width, annotation.height, scale, onUpdate]);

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
        alt="תמונה"
        className="w-full h-full object-contain pointer-events-none"
        draggable={false}
        style={{ transform: `rotate(${annotation.rotation || 0}deg)` }}
      />
      {isSelected && (
        <>
          <button
            onClick={() => onRemove(annotation.id)}
            className="absolute -top-2 -right-2 p-1 bg-destructive text-destructive-foreground rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <X className="w-3 h-3" />
          </button>
          {/* Rotate handle */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onUpdate(annotation.id, { rotation: ((annotation.rotation || 0) + 90) % 360 });
            }}
            className="absolute -top-2 -left-2 p-1 bg-primary text-primary-foreground rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <RotateCw className="w-3 h-3" />
          </button>
          {/* Resize handle */}
          <div
            className="absolute -bottom-2 -right-2 w-5 h-5 bg-primary rounded-full cursor-se-resize flex items-center justify-center"
            onMouseDown={handleResizeStart}
            onTouchStart={handleResizeStart}
          >
            <GripVertical className="w-3 h-3 text-primary-foreground rotate-45" />
          </div>
        </>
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

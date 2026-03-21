import { useState, useCallback, useRef } from 'react';
import type { Annotation } from '@/types/pdf';

export function useAnnotations() {
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  
  // History for undo/redo
  const historyRef = useRef<Annotation[][]>([[]]);
  const historyIndexRef = useRef(0);

  const saveToHistory = useCallback((newAnnotations: Annotation[]) => {
    // Remove any future states if we're not at the end
    const newHistory = historyRef.current.slice(0, historyIndexRef.current + 1);
    newHistory.push([...newAnnotations]);
    historyRef.current = newHistory;
    historyIndexRef.current = newHistory.length - 1;
  }, []);

  const addAnnotation = useCallback((annotation: Annotation) => {
    setAnnotations(prev => {
      const newAnnotations = [...prev, annotation];
      saveToHistory(newAnnotations);
      return newAnnotations;
    });
  }, [saveToHistory]);

  const updateAnnotation = useCallback((id: string, updates: Record<string, unknown>) => {
    setAnnotations(prev => {
      const newAnnotations = prev.map(ann => 
        ann.id === id ? { ...ann, ...updates } as Annotation : ann
      );
      saveToHistory(newAnnotations);
      return newAnnotations;
    });
  }, [saveToHistory]);

  const removeAnnotation = useCallback((id: string) => {
    setAnnotations(prev => {
      const newAnnotations = prev.filter(ann => ann.id !== id);
      saveToHistory(newAnnotations);
      return newAnnotations;
    });
    if (selectedId === id) setSelectedId(null);
  }, [selectedId, saveToHistory]);

  const getAnnotationsForPage = useCallback(
    (pageIndex: number) => annotations.filter(ann => ann.pageIndex === pageIndex),
    [annotations]
  );

  const clearAll = useCallback(() => {
    saveToHistory([]);
    setAnnotations([]);
    setSelectedId(null);
  }, [saveToHistory]);

  const replaceAll = useCallback((nextAnnotations: Annotation[]) => {
    saveToHistory(nextAnnotations);
    setAnnotations(nextAnnotations);
    setSelectedId(null);
  }, [saveToHistory]);

  const undo = useCallback(() => {
    if (historyIndexRef.current > 0) {
      historyIndexRef.current -= 1;
      setAnnotations([...historyRef.current[historyIndexRef.current]]);
      setSelectedId(null);
    }
  }, []);

  const redo = useCallback(() => {
    if (historyIndexRef.current < historyRef.current.length - 1) {
      historyIndexRef.current += 1;
      setAnnotations([...historyRef.current[historyIndexRef.current]]);
      setSelectedId(null);
    }
  }, []);

  const canUndo = historyIndexRef.current > 0;
  const canRedo = historyIndexRef.current < historyRef.current.length - 1;

  return {
    annotations,
    selectedId,
    setSelectedId,
    addAnnotation,
    updateAnnotation,
    removeAnnotation,
    getAnnotationsForPage,
    clearAll,
    replaceAll,
    undo,
    redo,
    canUndo,
    canRedo,
  };
}

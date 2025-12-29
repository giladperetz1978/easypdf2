import { useState, useCallback } from 'react';
import type { Annotation } from '@/types/pdf';

export function useAnnotations() {
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const addAnnotation = useCallback((annotation: Annotation) => {
    setAnnotations(prev => [...prev, annotation]);
  }, []);

  const updateAnnotation = useCallback((id: string, updates: Record<string, unknown>) => {
    setAnnotations(prev =>
      prev.map(ann => (ann.id === id ? { ...ann, ...updates } as Annotation : ann))
    );
  }, []);

  const removeAnnotation = useCallback((id: string) => {
    setAnnotations(prev => prev.filter(ann => ann.id !== id));
    if (selectedId === id) setSelectedId(null);
  }, [selectedId]);

  const getAnnotationsForPage = useCallback(
    (pageIndex: number) => annotations.filter(ann => ann.pageIndex === pageIndex),
    [annotations]
  );

  const clearAll = useCallback(() => {
    setAnnotations([]);
    setSelectedId(null);
  }, []);

  return {
    annotations,
    selectedId,
    setSelectedId,
    addAnnotation,
    updateAnnotation,
    removeAnnotation,
    getAnnotationsForPage,
    clearAll,
  };
}

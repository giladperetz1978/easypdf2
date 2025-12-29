import { useState, useEffect, useCallback } from 'react';

const SIGNATURE_KEY = 'pdf-filler-saved-signature';

export function useSavedSignature() {
  const [savedSignature, setSavedSignature] = useState<string | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem(SIGNATURE_KEY);
    if (stored) {
      setSavedSignature(stored);
    }
  }, []);

  const saveSignature = useCallback((dataUrl: string) => {
    localStorage.setItem(SIGNATURE_KEY, dataUrl);
    setSavedSignature(dataUrl);
  }, []);

  const deleteSignature = useCallback(() => {
    localStorage.removeItem(SIGNATURE_KEY);
    setSavedSignature(null);
  }, []);

  return {
    savedSignature,
    saveSignature,
    deleteSignature,
    hasSignature: !!savedSignature,
  };
}

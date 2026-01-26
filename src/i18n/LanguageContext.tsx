import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Language, translations, languages } from './translations';

interface LanguageContextType {
  language: Language | null;
  setLanguage: (lang: Language) => void;
  t: (key: string, replacements?: Record<string, string | number>) => string;
  direction: 'ltr' | 'rtl';
  isLanguageSelected: boolean;
}

const LanguageContext = createContext<LanguageContextType | null>(null);

const STORAGE_KEY = 'pdf-filler-language';

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language | null>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? (saved as Language) : null;
  });

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem(STORAGE_KEY, lang);
  }, []);

  const direction = language 
    ? languages.find(l => l.code === language)?.direction || 'ltr'
    : 'ltr';

  const t = useCallback((key: string, replacements?: Record<string, string | number>): string => {
    if (!language) return key;
    
    let text = translations[language][key] || translations['en'][key] || key;
    
    if (replacements) {
      Object.entries(replacements).forEach(([k, v]) => {
        text = text.replace(`{${k}}`, String(v));
      });
    }
    
    return text;
  }, [language]);

  // Update document direction when language changes
  useEffect(() => {
    if (language) {
      document.documentElement.dir = direction;
      document.documentElement.lang = language;
    }
  }, [language, direction]);

  return (
    <LanguageContext.Provider 
      value={{ 
        language, 
        setLanguage, 
        t, 
        direction,
        isLanguageSelected: language !== null 
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}

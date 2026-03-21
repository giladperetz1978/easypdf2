import { useState, useEffect, useRef, useMemo } from 'react';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/i18n/LanguageContext';
import type { UserProfile, CustomField } from '@/types/user';

interface TextAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  user: UserProfile | null;
  fontSize: number;
  color: string;
  scale: number;
  isSelected: boolean;
  minWidth?: number;
  lockWidth?: boolean;
  directionOverride?: 'rtl' | 'ltr';
  placeholder?: string;
}

export function TextAutocomplete({
  value,
  onChange,
  user,
  fontSize,
  color,
  scale,
  isSelected,
  minWidth,
  lockWidth,
  directionOverride,
  placeholder = 'Type here...',
}: TextAutocompleteProps) {
  const { direction } = useLanguage();
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [filteredSuggestions, setFilteredSuggestions] = useState<{ label: string; value: string }[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);

  // Build suggestions from user profile
  const allSuggestions = useMemo(() => {
    if (!user) return [];
    
    const suggestions: { label: string; value: string }[] = [];
    
    // Standard fields
    if (user.firstName) suggestions.push({ label: 'שם פרטי', value: user.firstName });
    if (user.lastName) suggestions.push({ label: 'שם משפחה', value: user.lastName });
    if (user.firstName && user.lastName) suggestions.push({ label: 'שם מלא', value: `${user.firstName} ${user.lastName}` });
    if (user.idNumber) suggestions.push({ label: 'תעודת זהות', value: user.idNumber });
    if (user.phone) suggestions.push({ label: 'טלפון', value: user.phone });
    if (user.email) suggestions.push({ label: 'אימייל', value: user.email });
    if (user.address) suggestions.push({ label: 'כתובת', value: user.address });
    if (user.city) suggestions.push({ label: 'עיר', value: user.city });
    if (user.address && user.city) suggestions.push({ label: 'כתובת מלאה', value: `${user.address}, ${user.city}` });
    
    // Custom fields
    if (user.customFields) {
      user.customFields.forEach((field: CustomField) => {
        if (field.label && field.value) {
          suggestions.push({ label: field.label, value: field.value });
        }
      });
    }
    
    return suggestions;
  }, [user]);

  // Filter suggestions based on input
  useEffect(() => {
    if (!value.trim()) {
      setFilteredSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    const searchTerm = value.toLowerCase();
    const filtered = allSuggestions.filter(
      s => s.value.toLowerCase().includes(searchTerm) || 
           s.label.toLowerCase().includes(searchTerm)
    );
    
    setFilteredSuggestions(filtered);
    setShowSuggestions(filtered.length > 0 && isSelected);
    setSelectedIndex(0);
  }, [value, allSuggestions, isSelected]);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
    }
  }, [value, fontSize, scale]);

  // Focus on selection
  useEffect(() => {
    if (isSelected && value === '' && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [isSelected, value]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!showSuggestions || filteredSuggestions.length === 0) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex(prev => 
          prev < filteredSuggestions.length - 1 ? prev + 1 : prev
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex(prev => prev > 0 ? prev - 1 : 0);
        break;
      case 'Tab':
      case 'Enter':
        if (filteredSuggestions[selectedIndex]) {
          e.preventDefault();
          onChange(filteredSuggestions[selectedIndex].value);
          setShowSuggestions(false);
        }
        break;
      case 'Escape':
        setShowSuggestions(false);
        break;
    }
  };

  const handleSuggestionClick = (suggestion: { label: string; value: string }) => {
    onChange(suggestion.value);
    setShowSuggestions(false);
    textareaRef.current?.focus();
  };

  // Calculate width based on actual text measurement
  const getTextWidth = () => {
    const lines = value.split('\n');
    const baseMinWidth = (minWidth ?? 100) * scale;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      // Fallback to character count
      const longestLine = lines.reduce((a, b) => a.length > b.length ? a : b, '');
      return Math.max(longestLine.length * fontSize * scale * 0.6, baseMinWidth);
    }
    ctx.font = `${fontSize * scale}px sans-serif`;
    let maxWidth = 0;
    for (const line of lines) {
      const measured = ctx.measureText(line);
      if (measured.width > maxWidth) maxWidth = measured.width;
    }
    return Math.max(maxWidth + fontSize * scale, baseMinWidth);
  };

  return (
    <div className="relative">
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        onFocus={() => {
          if (value.trim() && filteredSuggestions.length > 0) {
            setShowSuggestions(true);
          }
        }}
        onBlur={() => {
          // Delay hiding to allow click on suggestion
          setTimeout(() => setShowSuggestions(false), 150);
        }}
        className="bg-transparent border-none outline-none resize-none overflow-hidden"
        wrap="off"
        style={{
          fontSize: fontSize * scale,
          color: color,
          direction: directionOverride ?? direction,
          width: lockWidth ? `${(minWidth ?? 100) * scale}px` : getTextWidth(),
          minWidth: `${(minWidth ?? 100) * scale}px`,
          lineHeight: 1.2,
          whiteSpace: 'nowrap',
          textAlign: 'center',
        }}
        placeholder={placeholder}
        rows={1}
      />
      
      {showSuggestions && filteredSuggestions.length > 0 && (
        <div
          ref={suggestionsRef}
          className="absolute top-full left-0 right-0 mt-1 bg-popover border border-border rounded-md shadow-lg z-50 max-h-40 overflow-y-auto"
          style={{ minWidth: '200px' }}
        >
          {filteredSuggestions.map((suggestion, index) => (
            <button
              key={`${suggestion.label}-${index}`}
              type="button"
              className={cn(
                "w-full px-3 py-2 text-right text-sm transition-colors",
                "hover:bg-accent",
                index === selectedIndex && "bg-accent"
              )}
              onMouseDown={(e) => {
                e.preventDefault();
                handleSuggestionClick(suggestion);
              }}
            >
              <div className="font-medium">{suggestion.value}</div>
              <div className="text-xs text-muted-foreground">{suggestion.label}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
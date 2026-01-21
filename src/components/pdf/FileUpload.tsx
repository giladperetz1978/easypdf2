import React, { useCallback, useRef, useEffect, useState } from 'react';
import { Upload, FileText, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface FileUploadProps {
  onFileSelect: (file: File) => void;
  onBack?: () => void;
}

export function FileUpload({ onFileSelect, onBack }: FileUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    // Detect mobile/touch device
    const checkMobile = () => {
      setIsMobile('ontouchstart' in window || navigator.maxTouchPoints > 0);
    };
    checkMobile();
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const file = e.dataTransfer.files[0];
      if (file && file.type === 'application/pdf') {
        onFileSelect(file);
      }
    },
    [onFileSelect]
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        onFileSelect(file);
      }
      // Reset input value to allow selecting the same file again
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    },
    [onFileSelect]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  return (
    <div
      className="flex flex-col items-center justify-center min-h-screen w-full p-4 sm:p-8 bg-background"
      onDrop={handleDrop}
      onDragOver={handleDragOver}
    >
      {onBack && (
        <div className="fixed top-4 right-4 z-10">
          <Button variant="ghost" size="icon" onClick={onBack}>
            <ArrowRight className="w-5 h-5" />
          </Button>
        </div>
      )}
      
      {/* Use label with htmlFor for reliable mobile file selection */}
      <label
        htmlFor="pdf-file-input"
        className={cn(
          "flex flex-col items-center justify-center w-full max-w-lg",
          "min-h-[280px] sm:h-72",
          "border-2 border-dashed border-border rounded-lg",
          "bg-card hover:bg-accent/50 active:bg-accent/70 transition-colors cursor-pointer",
          "touch-manipulation select-none"
        )}
      >
        <div className="flex flex-col items-center gap-4 p-6">
          <div className="p-4 rounded-full bg-secondary transition-colors">
            <Upload className="w-10 h-10 text-muted-foreground" />
          </div>
          <div className="text-center">
            <p className="text-lg font-medium text-foreground">
              {isMobile ? 'לחץ כאן לבחירת קובץ' : 'גרור קובץ PDF לכאן'}
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              {isMobile ? 'קבצי PDF בלבד' : 'או לחץ לבחירת קובץ'}
            </p>
          </div>
          {!isMobile && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <FileText className="w-4 h-4" />
              <span>קבצי PDF בלבד</span>
            </div>
          )}
        </div>
        
        {/* Input inside label for reliable association */}
        <input
          ref={inputRef}
          id="pdf-file-input"
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          onChange={handleChange}
        />
      </label>

      {/* Extra button for mobile - uses label trigger */}
      {isMobile && (
        <label
          htmlFor="pdf-file-input"
          className="mt-6 w-full max-w-xs"
        >
          <Button 
            asChild
            className="w-full"
            size="lg"
          >
            <span>
              <Upload className="w-5 h-5 ml-2" />
              בחר קובץ PDF
            </span>
          </Button>
        </label>
      )}
    </div>
  );
}
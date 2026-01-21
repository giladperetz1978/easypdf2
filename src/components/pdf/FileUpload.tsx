import React, { useCallback, useRef } from 'react';
import { Upload, FileText, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface FileUploadProps {
  onFileSelect: (file: File) => void;
  onBack?: () => void;
}

export function FileUpload({ onFileSelect, onBack }: FileUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);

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
      
      {/* Upload area with transparent file input overlay - most reliable for mobile */}
      <div
        className={cn(
          "relative flex flex-col items-center justify-center w-full max-w-lg",
          "min-h-[280px] sm:h-72",
          "border-2 border-dashed border-border rounded-lg",
          "bg-card hover:bg-accent/50 active:bg-accent/70 transition-colors cursor-pointer",
          "touch-manipulation select-none"
        )}
      >
        {/* Transparent file input covering the entire area */}
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
          onChange={handleChange}
        />
        
        <div className="flex flex-col items-center gap-4 p-6 pointer-events-none">
          <div className="p-4 rounded-full bg-secondary transition-colors">
            <Upload className="w-10 h-10 text-muted-foreground" />
          </div>
          <div className="text-center">
            <p className="text-lg font-medium text-foreground">
              לחץ כאן לבחירת קובץ PDF
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              או גרור קובץ לכאן
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <FileText className="w-4 h-4" />
            <span>קבצי PDF בלבד</span>
          </div>
        </div>
      </div>

      {/* Extra visible button with its own file input - backup for mobile */}
      <div className="relative mt-6 w-full max-w-xs sm:hidden">
        <input
          type="file"
          accept="application/pdf,.pdf"
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
          onChange={handleChange}
        />
        <Button 
          className="w-full pointer-events-none"
          size="lg"
        >
          <Upload className="w-5 h-5 ml-2" />
          בחר קובץ PDF
        </Button>
      </div>
    </div>
  );
}
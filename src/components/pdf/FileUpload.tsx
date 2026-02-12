import React, { useCallback, useRef } from 'react';
import { Upload, FileText, ArrowRight, ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/i18n/LanguageContext';

interface FileUploadProps {
  onFileSelect: (file: File) => void;
  onBack?: () => void;
}

export function FileUpload({ onFileSelect, onBack }: FileUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { t, direction } = useLanguage();
  const BackArrow = direction === 'rtl' ? ArrowRight : ArrowLeft;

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
        <div className={cn("fixed top-4 z-10 flex items-center gap-1", direction === 'rtl' ? 'right-4' : 'left-4')}>
          <Button variant="ghost" size="sm" onClick={onBack} className="gap-1.5">
            <BackArrow className="w-5 h-5 shrink-0" />
            <span className="text-sm">{t('fileUpload.backToMain')}</span>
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
              {t('fileUpload.dragAndDrop')}
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              PDF
            </p>
          </div>
        </div>
      </div>

      {/* Extra visible button - always visible, backup for mobile */}
      <div className="relative mt-6 w-full max-w-xs">
        <input
          type="file"
          accept="application/pdf,.pdf"
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
          onChange={handleChange}
        />
        <Button 
          className="w-full pointer-events-none"
          size="lg"
          variant="default"
        >
          <Upload className="w-5 h-5 mx-2" />
          {t('fileUpload.selectFile')}
        </Button>
      </div>
    </div>
  );
}
import React, { useCallback } from 'react';
import { Upload, FileText, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface FileUploadProps {
  onFileSelect: (file: File) => void;
  onBack?: () => void;
}

export function FileUpload({ onFileSelect, onBack }: FileUploadProps) {
  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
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
    },
    [onFileSelect]
  );

  return (
    <div
      className="flex flex-col items-center justify-center min-h-[80vh] p-8"
      onDrop={handleDrop}
      onDragOver={(e) => e.preventDefault()}
    >
      {onBack && (
        <div className="absolute top-4 right-4">
          <Button variant="ghost" size="icon" onClick={onBack}>
            <ArrowRight className="w-5 h-5" />
          </Button>
        </div>
      )}
      
      <label
        className={cn(
          "flex flex-col items-center justify-center w-full max-w-lg h-72",
          "border-2 border-dashed border-border rounded-lg",
          "bg-card hover:bg-accent/50 transition-colors cursor-pointer",
          "group"
        )}
      >
        <div className="flex flex-col items-center gap-4 p-6">
          <div className="p-4 rounded-full bg-secondary group-hover:bg-primary/10 transition-colors">
            <Upload className="w-10 h-10 text-muted-foreground group-hover:text-foreground transition-colors" />
          </div>
          <div className="text-center">
            <p className="text-lg font-medium text-foreground">
              גרור קובץ PDF לכאן
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              או לחץ לבחירת קובץ
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <FileText className="w-4 h-4" />
            <span>קבצי PDF בלבד</span>
          </div>
        </div>
        <input
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={handleChange}
        />
      </label>
    </div>
  );
}

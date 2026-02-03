import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface FileNameDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultFileName: string;
  fileExtension: string;
  onConfirm: (fileName: string) => void;
  title?: string;
}

export function FileNameDialog({
  open,
  onOpenChange,
  defaultFileName,
  fileExtension,
  onConfirm,
  title = 'בחר שם לקובץ',
}: FileNameDialogProps) {
  const [fileName, setFileName] = useState(defaultFileName);

  useEffect(() => {
    if (open) {
      // Generate unique default name with timestamp
      const timestamp = new Date().toLocaleString('he-IL', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).replace(/[/:]/g, '-').replace(/, /g, '_');
      setFileName(`מסמך_${timestamp}`);
    }
  }, [open]);

  const handleConfirm = () => {
    const finalName = fileName.trim() || 'מסמך';
    onConfirm(`${finalName}.${fileExtension}`);
    onOpenChange(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleConfirm();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle className="text-right">{title}</DialogTitle>
        </DialogHeader>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">.{fileExtension}</span>
          <Input
            value={fileName}
            onChange={(e) => setFileName(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="הזן שם קובץ"
            className="text-right"
            autoFocus
          />
        </div>
        <DialogFooter className="flex-row-reverse gap-2 sm:justify-start">
          <Button onClick={handleConfirm}>שמור</Button>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            ביטול
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

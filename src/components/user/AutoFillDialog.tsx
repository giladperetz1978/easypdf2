import { useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Loader2 } from 'lucide-react';
import type { UserProfile } from '@/types/user';

interface AutoFillDialogProps {
  isOpen: boolean;
  user: UserProfile | null;
  onConfirm: () => void;
  onCancel: () => void;
  isLoading?: boolean;
}

export function AutoFillDialog({
  isOpen,
  user,
  onConfirm,
  onCancel,
  isLoading = false,
}: AutoFillDialogProps) {
  if (!user) return null;

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => !open && !isLoading && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>מילוי אוטומטי חכם</AlertDialogTitle>
          <AlertDialogDescription>
            {isLoading ? (
              <span className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                מנתח את המסמך ומזהה שדות...
              </span>
            ) : (
              <>
                האם למלא אוטומטית את הפרטים של {user.firstName} {user.lastName}?
                <br />
                <span className="text-xs text-muted-foreground mt-1 block">
                  המערכת תזהה את השדות במסמך ותמלא אותם בשפה המתאימה
                </span>
              </>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-row-reverse gap-2">
          <AlertDialogCancel onClick={onCancel} disabled={isLoading}>
            לא, תודה
          </AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} disabled={isLoading}>
            {isLoading ? (
              <span className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                מזהה...
              </span>
            ) : (
              'כן, מלא פרטים'
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

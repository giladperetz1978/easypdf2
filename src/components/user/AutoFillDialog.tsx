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
import { useLanguage } from '@/i18n/LanguageContext';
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
  const { t } = useLanguage();
  
  if (!user) return null;

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => !open && !isLoading && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('autoFill.title')}</AlertDialogTitle>
          <AlertDialogDescription>
            {isLoading ? (
              <span className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                {t('autoFill.description')}
              </span>
            ) : (
              <>
                {t('autoFill.description')}
                <br />
                <span className="text-xs text-muted-foreground mt-1 block">
                  {user.firstName} {user.lastName}
                </span>
              </>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-row-reverse gap-2">
          <AlertDialogCancel onClick={onCancel} disabled={isLoading}>
            {t('autoFill.cancel')}
          </AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} disabled={isLoading}>
            {isLoading ? (
              <span className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                ...
              </span>
            ) : (
              t('autoFill.confirm')
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

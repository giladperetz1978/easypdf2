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
import type { UserProfile } from '@/types/user';

interface AutoFillDialogProps {
  isOpen: boolean;
  user: UserProfile | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export function AutoFillDialog({
  isOpen,
  user,
  onConfirm,
  onCancel,
}: AutoFillDialogProps) {
  if (!user) return null;

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>מילוי אוטומטי</AlertDialogTitle>
          <AlertDialogDescription>
            האם למלא אוטומטית את הפרטים השמורים של {user.firstName} {user.lastName}?
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-row-reverse gap-2">
          <AlertDialogCancel onClick={onCancel}>לא, תודה</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>
            כן, מלא פרטים
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

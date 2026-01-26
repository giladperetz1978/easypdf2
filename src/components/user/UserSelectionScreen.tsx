import { User, Plus, Edit, Trash2, UserCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { UserProfile } from '@/types/user';
import { MAX_USERS } from '@/types/user';
import { useLanguage } from '@/i18n/LanguageContext';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

interface UserSelectionScreenProps {
  users: UserProfile[];
  onSelectUser: (user: UserProfile) => void;
  onCreateUser: () => void;
  onEditUser: (user: UserProfile) => void;
  onDeleteUser: (userId: string) => void;
  onGuestEntry: () => void;
  canAddMore: boolean;
}

export function UserSelectionScreen({
  users,
  onSelectUser,
  onCreateUser,
  onEditUser,
  onDeleteUser,
  onGuestEntry,
  canAddMore,
}: UserSelectionScreenProps) {
  const { t } = useLanguage();

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold text-foreground">{t('userSelection.title')}</h1>
          <p className="text-muted-foreground text-sm">
            {t('userSelection.subtitle')} ({users.length}/{MAX_USERS})
          </p>
        </div>

        <div className="space-y-3">
          {users.map((user) => (
            <Card
              key={user.id}
              className="p-4 hover:bg-accent/50 transition-colors"
            >
              <div className="flex items-center gap-4">
                <div 
                  className="flex-1 flex items-center gap-3 cursor-pointer"
                  onClick={() => onSelectUser(user)}
                >
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <User className="w-5 h-5 text-primary" />
                  </div>
                  <div className="flex-1 text-right">
                    <p className="font-medium text-foreground">
                      {user.firstName} {user.lastName}
                    </p>
                    {user.email && (
                      <p className="text-sm text-muted-foreground">{user.email}</p>
                    )}
                  </div>
                </div>
                
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditUser(user);
                    }}
                    title={t('userSelection.editDetails')}
                  >
                    <Edit className="w-4 h-4" />
                  </Button>
                  
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={(e) => e.stopPropagation()}
                        title={t('userSelection.deleteUser')}
                      >
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>{t('userSelection.deleteConfirmTitle')}</AlertDialogTitle>
                        <AlertDialogDescription>
                          {t('userSelection.deleteConfirmDescription', { name: `${user.firstName} ${user.lastName}` })}
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter className="flex-row-reverse gap-2">
                        <AlertDialogCancel>{t('userSelection.cancel')}</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => onDeleteUser(user.id)}
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                          {t('userSelection.delete')}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            </Card>
          ))}

          {canAddMore && (
            <Button
              variant="outline"
              className="w-full h-16 border-dashed"
              onClick={onCreateUser}
            >
              <Plus className="w-5 h-5 ml-2" />
              {t('userSelection.createNew')}
            </Button>
          )}

          {/* Guest Entry Button */}
          <Button
            variant="ghost"
            className="w-full h-14 text-muted-foreground hover:text-foreground"
            onClick={onGuestEntry}
          >
            <UserCircle className="w-5 h-5 ml-2" />
            {t('userSelection.guestEntry')}
          </Button>
        </div>
      </div>
    </div>
  );
}

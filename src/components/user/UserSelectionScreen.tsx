import { User, Plus, Edit, Trash2, UserCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { UserProfile } from '@/types/user';
import { MAX_USERS } from '@/types/user';
import { useLanguage } from '@/i18n/LanguageContext';
import { languages, type Language } from '@/i18n/translations';
import { cn } from '@/lib/utils';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
  onClearLocalData: () => void;
}

export function UserSelectionScreen({
  users,
  onSelectUser,
  onCreateUser,
  onEditUser,
  onDeleteUser,
  onGuestEntry,
  canAddMore,
  onClearLocalData,
}: UserSelectionScreenProps) {
  const { t, language, setLanguage, direction } = useLanguage();

  return (
    <div className="min-h-screen relative flex flex-col items-center justify-center p-4 overflow-hidden">
      {/* Language dropdown - change language if user was confused on first screen */}
      {language && (
        <div className={cn("fixed top-4 z-20 w-44", direction === 'rtl' ? 'left-4' : 'right-4')}>
          <Select value={language} onValueChange={(v) => setLanguage(v as Language)}>
            <SelectTrigger className="bg-white/80 backdrop-blur-sm border-white/60">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {languages.map((lang) => (
                <SelectItem key={lang.code} value={lang.code}>
                  <span className="flex items-center gap-2">
                    <span>{lang.flag}</span>
                    <span>{lang.nativeName}</span>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Translucent multicolor gradient background */}
      <div className="absolute inset-0 bg-gradient-to-br from-blue-300/25 via-violet-300/20 via-fuchsia-300/20 via-amber-300/25 to-emerald-300/25" aria-hidden />
      <div className="absolute inset-0 bg-gradient-to-tl from-cyan-300/20 via-rose-300/15 to-indigo-300/20" aria-hidden />
      <div className="absolute inset-0 bg-background/40 backdrop-blur-sm" aria-hidden />

      <div className="relative z-10 w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold text-foreground drop-shadow-sm">{t('userSelection.title')}</h1>
          <p className="text-muted-foreground text-sm">
            {t('userSelection.subtitle')} ({users.length}/{MAX_USERS})
          </p>
          {users.length > 0 && (
            <p className="text-muted-foreground/90 text-sm italic">
              {t('userSelection.clickToStart')}
            </p>
          )}
        </div>

        <div className="space-y-3">
          {users.map((user) => (
            <Card
              key={user.id}
              className="p-4 hover:bg-accent/50 transition-colors bg-white/70 backdrop-blur-sm border-white/50"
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
              className="w-full h-16 border-dashed bg-white/60 backdrop-blur-sm border-white/70 hover:bg-white/80"
              onClick={onCreateUser}
            >
              <Plus className="w-5 h-5 ml-2" />
              {t('userSelection.createNew')}
            </Button>
          )}

          {/* Guest Entry Button */}
          <Button
            variant="ghost"
            className="w-full h-14 text-muted-foreground hover:text-foreground bg-white/50 backdrop-blur-sm hover:bg-white/70"
            onClick={onGuestEntry}
          >
            <UserCircle className="w-5 h-5 ml-2" />
            {t('userSelection.guestEntry')}
          </Button>

          <Button
            variant="ghost"
            className="w-full h-12 text-destructive hover:text-destructive bg-white/50 backdrop-blur-sm hover:bg-white/70"
            onClick={onClearLocalData}
          >
            <Trash2 className="w-4 h-4 ml-2" />
            {t('userSelection.clearLocalData')}
          </Button>
        </div>
      </div>
    </div>
  );
}

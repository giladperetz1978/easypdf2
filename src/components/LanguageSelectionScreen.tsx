import { languages, Language } from '@/i18n/translations';
import { useLanguage } from '@/i18n/LanguageContext';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export function LanguageSelectionScreen() {
  const { setLanguage } = useLanguage();

  const handleSelectLanguage = (code: Language) => {
    setLanguage(code);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-blue-50 to-cyan-50 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8 animate-fade-in">
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold text-sky-900/90">
            Select Language
          </h1>
          <p className="text-sky-800/70 text-sm">
            בחר שפה / Выберите язык / 选择语言
          </p>
        </div>

        {/* Language Options */}
        <div className="space-y-3">
          {languages.map((lang) => (
            <Card
              key={lang.code}
              onClick={() => handleSelectLanguage(lang.code)}
              className={cn(
                "p-4 cursor-pointer transition-all duration-200",
                "hover:bg-sky-100/60 hover:shadow-md hover:scale-[1.02]",
                "border-sky-200/50 bg-white/80 backdrop-blur-sm"
              )}
            >
              <div className="flex items-center gap-4">
                <span className="text-3xl">{lang.flag}</span>
                <div className="flex-1">
                  <p className="font-medium text-sky-900">{lang.nativeName}</p>
                  <p className="text-sm text-sky-700/70">{lang.name}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

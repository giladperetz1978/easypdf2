import React, { useEffect, useState } from 'react';
import { FileCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SplashScreenProps {
  onComplete: () => void;
  duration?: number;
}

export function SplashScreen({ onComplete, duration = 2000 }: SplashScreenProps) {
  const [fadeOut, setFadeOut] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => {
      setFadeOut(true);
    }, duration - 500);

    const completeTimer = setTimeout(() => {
      onComplete();
    }, duration);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(completeTimer);
    };
  }, [onComplete, duration]);

  return (
    <div 
      className={cn(
        "fixed inset-0 z-50 flex flex-col items-center justify-center transition-opacity duration-500",
        "bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100",
        fadeOut && "opacity-0"
      )}
    >
      {/* Animated icon container */}
      <div className="animate-fade-in">
        <div 
          className={cn(
            "relative p-8 rounded-3xl",
            "bg-gradient-to-br from-amber-100/80 to-orange-100/60",
            "shadow-[0_8px_32px_rgba(217,180,150,0.4)]",
            "backdrop-blur-sm"
          )}
        >
          {/* Pulse ring animation */}
          <div 
            className="absolute inset-0 rounded-3xl bg-amber-200/30 animate-ping" 
            style={{ animationDuration: '2s' }} 
          />
          
          {/* Icon */}
          <FileCheck 
            className="w-20 h-20 text-amber-900/80 relative z-10" 
            strokeWidth={1.5}
          />
        </div>
      </div>
      
      {/* App Title */}
      <div className="mt-10 text-center animate-fade-in" style={{ animationDelay: '0.2s' }}>
        <p className="text-xl text-amber-800/70 tracking-wide">
          Feel easy to Fill
        </p>
        <h1 className="text-4xl font-bold text-amber-900/90 tracking-wide mt-1">
          PDF filler
        </h1>
      </div>
      
      {/* Loading indicator */}
      <div className="flex gap-2 mt-8 animate-fade-in" style={{ animationDelay: '0.4s' }}>
        <div 
          className="w-2.5 h-2.5 rounded-full bg-amber-600/60 animate-bounce" 
          style={{ animationDelay: '0ms' }} 
        />
        <div 
          className="w-2.5 h-2.5 rounded-full bg-amber-600/60 animate-bounce" 
          style={{ animationDelay: '150ms' }} 
        />
        <div 
          className="w-2.5 h-2.5 rounded-full bg-amber-600/60 animate-bounce" 
          style={{ animationDelay: '300ms' }} 
        />
      </div>
    </div>
  );
}

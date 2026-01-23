import React from 'react';
import { FileCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

interface LoadingScreenProps {
  message?: string;
  subMessage?: string;
}

export function LoadingScreen({ 
  message = "טוען את המסמך...", 
  subMessage = "אנא המתן" 
}: LoadingScreenProps) {
  return (
    <div 
      className={cn(
        "fixed inset-0 z-50 flex flex-col items-center justify-center",
        "bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100"
      )}
    >
      {/* Animated icon container */}
      <div className="animate-fade-in">
        <div 
          className={cn(
            "relative p-6 rounded-3xl",
            "bg-gradient-to-br from-amber-100/80 to-orange-100/60",
            "shadow-[0_8px_32px_rgba(217,180,150,0.3)]",
            "backdrop-blur-sm"
          )}
        >
          {/* Pulse ring animation */}
          <div className="absolute inset-0 rounded-3xl bg-amber-200/30 animate-ping" style={{ animationDuration: '2s' }} />
          
          {/* Icon */}
          <FileCheck 
            className="w-16 h-16 text-amber-900/80 relative z-10" 
            strokeWidth={1.5}
          />
        </div>
      </div>
      
      {/* Text */}
      <div className="mt-8 text-center animate-fade-in" style={{ animationDelay: '0.2s' }}>
        <h2 className="text-2xl font-semibold text-amber-900/90 tracking-wide">
          {message}
        </h2>
        <p className="mt-2 text-amber-800/60 text-lg">
          {subMessage}
        </p>
      </div>
      
      {/* Loading dots */}
      <div className="flex gap-2 mt-6 animate-fade-in" style={{ animationDelay: '0.4s' }}>
        <div 
          className="w-2 h-2 rounded-full bg-amber-600/60 animate-bounce" 
          style={{ animationDelay: '0ms' }} 
        />
        <div 
          className="w-2 h-2 rounded-full bg-amber-600/60 animate-bounce" 
          style={{ animationDelay: '150ms' }} 
        />
        <div 
          className="w-2 h-2 rounded-full bg-amber-600/60 animate-bounce" 
          style={{ animationDelay: '300ms' }} 
        />
      </div>
    </div>
  );
}

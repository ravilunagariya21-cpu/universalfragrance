import React from 'react';
import { Check } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function Toast() {
  const { toast } = useStore();
  if (!toast) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 animate-[fadeIn_0.2s_ease-out]">
      <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#1E261B] text-[#F7F5EF] shadow-xl border border-[#F7F5EF]/10 max-w-sm">
        <span className="w-6 h-6 rounded-full bg-[#E8412C] flex items-center justify-center shrink-0">
          <Check className="w-3.5 h-3.5 text-white" />
        </span>
        <div className="text-xs sm:text-sm">
          <p className="font-semibold leading-snug">{toast.message}</p>
          {toast.subtext && <p className="text-[#9CAF88] text-xs mt-0.5">{toast.subtext}</p>}
        </div>
      </div>
    </div>
  );
}

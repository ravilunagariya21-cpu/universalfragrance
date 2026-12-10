import React from 'react';
import { useStore } from '../context/StoreContext';

export function AnnouncementBar() {
  const { settings } = useStore();

  if (settings.show_announcement_bar === false) return null;
  const text =
    settings.announcement_text ||
    '✨ Free Shipping above ₹1,999  •  🎁 Make Your Own 2–6 Scent Combo Box  •  🏷️ Use code WELCOME10 for 10% OFF on orders above ₹1,000';

  return (
    <div
      className="bg-[#1E261B] text-[#F7F5EF] border-b border-[#9CAF88]/35 overflow-hidden select-none"
      role="region"
      aria-label="Store promotions"
    >
      <div className="animate-uf-marquee py-2 text-[11px] sm:text-xs font-medium tracking-wide whitespace-nowrap">
        <span className="px-8">{text}</span>
        <span className="px-8" aria-hidden="true">
          {text}
        </span>
        <span className="px-8" aria-hidden="true">
          {text}
        </span>
        <span className="px-8" aria-hidden="true">
          {text}
        </span>
      </div>
    </div>
  );
}

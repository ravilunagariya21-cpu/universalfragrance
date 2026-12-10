import React from 'react';

export function BrandLogo({ dark = false }) {
  const textColor = dark ? 'text-[#F7F5EF]' : 'text-[#1E261B]';
  const subColor = dark ? 'text-[#9CAF88]' : 'text-[#53604E]';
  const strokeColor = dark ? '#F7F5EF' : '#1E261B';

  return (
    <div className="inline-flex flex-col items-center select-none leading-none">
      <svg
        width="30"
        height="18"
        viewBox="0 0 36 22"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="mb-0.5"
        aria-hidden="true"
      >
        <path
          d="M7 2H29L34 8L18 20L2 8L7 2Z"
          stroke={strokeColor}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path d="M2 8H34" stroke={strokeColor} strokeWidth="1.1" />
        <path d="M12 2L10 8L18 20L26 8L24 2" stroke={strokeColor} strokeWidth="1.1" strokeLinejoin="round" />
        <path d="M18 2V20" stroke={strokeColor} strokeWidth="1" opacity="0.65" />
      </svg>
      <span className={`font-crest text-[17px] sm:text-[19px] font-bold tracking-[0.06em] ${textColor}`}>
        UNIVERSAL
      </span>
      <span className={`text-[7.5px] font-semibold tracking-[0.34em] uppercase mt-0.5 ${subColor}`}>
        FRAGRANCE
      </span>
    </div>
  );
}

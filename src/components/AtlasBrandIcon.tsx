import React from 'react';

interface AtlasBrandIconProps {
  size?: number;
  className?: string;
}

export const AtlasBrandIcon: React.FC<AtlasBrandIconProps> = ({
  size = 36,
  className = '',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="atlasBrandGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#000000" />
          <stop offset="65%" stopColor="#0A0A0A" />
          <stop offset="100%" stopColor="#2E2A12" />
        </linearGradient>
        <linearGradient id="atlasPeakGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFC400" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#EAB308" stopOpacity="0.45" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill="url(#atlasBrandGrad)" />
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="13.5"
        stroke="#FFC400"
        strokeOpacity="0.7"
        strokeWidth="1.4"
      />
      {/* Stylized abstract peaks */}
      <path d="M5 50 L20 29 L29 38 L42 23 L59 50 Z" fill="#FFC400" fillOpacity="0.24" />
      <path d="M4 52 L17 34 L25 42 L37 26 L48 41 L60 52 Z" fill="url(#atlasPeakGrad)" />
      {/* Play circle */}
      <circle cx="32" cy="32" r="10.5" fill="#000000" fillOpacity="0.95" stroke="#FFC400" strokeWidth="1.7" />
      <path d="M29.5 27.2 L37.5 32 L29.5 36.8 Z" fill="#FFC400" />
      {/* Record dot */}
      <circle cx="48.5" cy="15.5" r="4.5" fill="#FFC400" stroke="#000000" strokeWidth="1.4" />
    </svg>
  );
};

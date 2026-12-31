import React from 'react';

interface MLogoProps {
  size?: number;
  className?: string;
}

/**
 * Emblema M: placa preta plana, M geométrico inclinado ~20° à esquerda
 * com sombra inferior suave e roxo básico (sem halo luminoso excessivo).
 */
export const MLogo: React.FC<MLogoProps> = ({ size = 36, className = '' }) => {
  const uid = React.useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Logótipo M"
    >
      <defs>
        <linearGradient id={`mBg_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#111111" />
          <stop offset="100%" stopColor="#000000" />
        </linearGradient>
        <linearGradient id={`mFill_${uid}`} x1="12%" y1="5%" x2="88%" y2="95%">
          <stop offset="0%" stopColor="#DDD6FE" />
          <stop offset="45%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#6D28D9" />
        </linearGradient>
        <filter id={`mShadow_${uid}`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3.5" />
        </filter>
      </defs>

      {/* Placa preta plana */}
      <rect x="3" y="3" width="114" height="114" rx="28" fill={`url(#mBg_${uid})`} />
      <rect
        x="4"
        y="4"
        width="112"
        height="112"
        rx="27"
        fill="none"
        stroke="rgba(255,255,255,0.12)"
        strokeWidth="1.5"
      />

      {/* Sombra inferior discreta sob o M inclinado */}
      <ellipse
        cx="60"
        cy="94"
        rx="30"
        ry="5.5"
        fill="#000000"
        fillOpacity="0.85"
        filter={`url(#mShadow_${uid})`}
      />

      {/* M geométrico inclinado ~20° à esquerda */}
      <g transform="translate(60 57) skewX(20) translate(-60 -57)">
        <path
          d="M28 82 L28 34 L41 34 L60 60 L79 34 L92 34 L92 82 L79 82 L79 54 L63 75 L57 75 L41 54 L41 82 Z"
          fill={`url(#mFill_${uid})`}
        />
        <path
          d="M28 34 L41 34 L60 60 L79 34 L92 34"
          stroke="#FFFFFF"
          strokeOpacity="0.35"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
};

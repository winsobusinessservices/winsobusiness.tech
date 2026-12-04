import React from 'react';

interface WinsoLogoProps {
  className?: string;
  opacity?: number;
}

export const WinsoLogo: React.FC<WinsoLogoProps> = ({ className = '', opacity = 1 }) => {
  return (
    <svg
      viewBox="0 0 220 155"
      className={className}
      style={{ opacity }}
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Winso Business Services Private Limited"
    >
      {/* Top W I N */}
      <g fontFamily="Arial Black, Impact, sans-serif" fontWeight="900">
        <text
          x="10"
          y="70"
          fontSize="74"
          fill="#8b2c88"
          stroke="#4a1448"
          strokeWidth="1.5"
          letterSpacing="-3"
        >
          W
        </text>
        {/* Stylized 'I' with orange/gold dot */}
        <rect x="92" y="24" width="14" height="46" fill="#8b2c88" stroke="#4a1448" strokeWidth="1" />
        <circle cx="99" cy="14" r="7.5" fill="#f4a11a" />
        <text
          x="114"
          y="70"
          fontSize="74"
          fill="#8b2c88"
          stroke="#4a1448"
          strokeWidth="1.5"
        >
          N
        </text>
      </g>

      {/* Bottom-left S O */}
      <g fontFamily="Arial Black, Impact, sans-serif" fontWeight="900">
        <text
          x="10"
          y="124"
          fontSize="60"
          fill="#357a29"
          stroke="#1f4d17"
          strokeWidth="1"
        >
          S
        </text>
        <text
          x="55"
          y="124"
          fontSize="60"
          fill="#357a29"
          stroke="#1f4d17"
          strokeWidth="1"
        >
          O
        </text>
      </g>

      {/* BUSINESS */}
      <text
        x="104"
        y="94"
        fontFamily="Arial, Helvetica, sans-serif"
        fontWeight="900"
        fontSize="21"
        fill="#a31c44"
        letterSpacing="0.5"
      >
        BUSINESS
      </text>

      {/* SERVICES */}
      <text
        x="104"
        y="121"
        fontFamily="Arial, Helvetica, sans-serif"
        fontWeight="900"
        fontSize="21"
        fill="none"
        stroke="#357a29"
        strokeWidth="1.4"
        letterSpacing="0.5"
      >
        SERVICES
      </text>

      {/* Private Limited */}
      <text
        x="10"
        y="147"
        fontFamily="Georgia, Times New Roman, serif"
        fontWeight="700"
        fontSize="24"
        fill="#357a29"
        letterSpacing="0.5"
      >
        Private Limited
      </text>
    </svg>
  );
};

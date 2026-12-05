import React, { useEffect, useRef, useState } from 'react';

interface SteppedCurvyCardProps {
  children: React.ReactNode;
  className?: string;
  /** Fraction of card width for the raised left tab (0 to 1) */
  tabRatio?: number;
  /** Height in px of the step-down on the right side */
  stepHeight?: number;
  /** Corner radius in px */
  radius?: number;
}

export const SteppedCurvyCard: React.FC<SteppedCurvyCardProps> = ({
  children,
  className = '',
  tabRatio = 0.56,
  stepHeight = 84,
  radius = 18,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 420, h: 320 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      setSize({
        w: Math.max(200, el.clientWidth),
        h: Math.max(160, el.clientHeight),
      });
    };
    update();

    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const { w, h } = size;
  const r = Math.min(radius, stepHeight / 2 - 2);
  const tabW = Math.round(w * tabRatio);
  const s = stepHeight;

  // Smooth interlocking L-shaped path with rounded corners and S-curve step
  const pathData = [
    `M 1 ${r + 1}`,
    `Q 1 1 ${r + 1} 1`,
    `L ${tabW - r} 1`,
    `Q ${tabW} 1 ${tabW} ${r + 1}`,
    `L ${tabW} ${s - r}`,
    `Q ${tabW} ${s} ${tabW + r} ${s}`,
    `L ${w - r - 1} ${s}`,
    `Q ${w - 1} ${s} ${w - 1} ${s + r}`,
    `L ${w - 1} ${h - r - 1}`,
    `Q ${w - 1} ${h - 1} ${w - r - 1} ${h - 1}`,
    `L ${r + 1} ${h - 1}`,
    `Q 1 ${h - 1} 1 ${h - r - 1}`,
    'Z',
  ].join(' ');

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {/* Desktop stepped curvy SVG background + hard shadow */}
      <svg
        className="hidden sm:block absolute inset-0 pointer-events-none overflow-visible"
        width={w}
        height={h}
        viewBox={`0 0 ${w} ${h}`}
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="steppedCardGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ccecff" />
            <stop offset="50%" stopColor="#eef6f8" />
            <stop offset="100%" stopColor="#fbf4cc" />
          </linearGradient>
        </defs>
        {/* Hard neo-brutalist shadow */}
        <path d={pathData} fill="#0f172a" transform="translate(4, 4)" />
        {/* Main card fill + crisp 2px border */}
        <path
          d={pathData}
          fill="url(#steppedCardGrad)"
          stroke="#0f172a"
          strokeWidth="2"
        />
      </svg>

      {/* Mobile fallback simple rounded card */}
      <div className="sm:hidden absolute inset-0 rounded-2xl border-2 border-[#0f172a] bg-gradient-to-br from-[#ccecff] via-[#eef6f8] to-[#fbf4cc] shadow-[4px_4px_0px_#0f172a] pointer-events-none" />

      <div className="relative z-10 p-4">{children}</div>
    </div>
  );
};

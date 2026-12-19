import React, { useRef, useState } from 'react';
import { GeometricRosette } from './IslamicOrnaments';

interface Spatial3DRosetteCrestProps {
  className?: string;
}

/**
 * Multi-layer 3D perspective geometric Khatam brass crest for external chrome/lockup cards.
 * Uses Z-separated hardware layers + smooth damped pointer tilt (strictly outside book pages).
 */
export const Spatial3DRosetteCrest: React.FC<Spatial3DRosetteCrestProps> = ({
  className = 'w-14 h-14',
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ rx: 8, ry: -10, hovering: false });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = hostRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: -ny * 26,
      ry: nx * 26,
      hovering: true,
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 8, ry: -10, hovering: false });
  };

  return (
    <div
      ref={hostRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      aria-hidden="true"
      className={`relative select-none ${className}`}
      style={{ perspective: '680px' }}
    >
      <div
        className="relative w-full h-full"
        style={{
          transformStyle: 'preserve-3d',
          transform: `rotateX(${tilt.rx.toFixed(1)}deg) rotateY(${tilt.ry.toFixed(
            1
          )}deg) scale(${tilt.hovering ? 1.08 : 1})`,
          transition: tilt.hovering
            ? 'transform 140ms cubic-bezier(0.16, 1, 0.3, 1)'
            : 'transform 520ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <div
          className="relative w-full h-full spatial-3d-idle"
          style={{ transformStyle: 'preserve-3d' }}
        >
        {/* Back recessed cast shadow plane */}
        <div
          className="absolute inset-[10%] rounded-full bg-black/30 blur-[3px]"
          style={{ transform: 'translateZ(-9px)' }}
        />

        {/* Outer calibrated astrolabe bezel ring */}
        <div
          className="absolute inset-0 text-[var(--accent-gold)] opacity-75"
          style={{ transform: 'translateZ(0px)' }}
        >
          <GeometricRosette className="w-full h-full" />
        </div>

        {/* Elevated Khatam geometric star layer */}
        <div
          className="absolute inset-[14%] rounded-full border border-[var(--accent-gold)]/55 bg-[var(--accent-emerald)]/75 shadow-[inset_0_1px_4px_rgba(255,235,175,0.28)]"
          style={{ transform: 'translateZ(6px)' }}
        />
        <div
          className="absolute inset-[12%] text-[var(--accent-champagne)]"
          style={{ transform: 'translateZ(9px)' }}
        >
          <svg
            viewBox="0 0 100 100"
            fill="none"
            className="w-full h-full"
            shapeRendering="geometricPrecision"
          >
            <rect
              x="23"
              y="23"
              width="54"
              height="54"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeOpacity="0.92"
            />
            <rect
              x="23"
              y="23"
              width="54"
              height="54"
              transform="rotate(45 50 50)"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeOpacity="0.92"
            />
          </svg>
        </div>

        {/* Central brass jewel dome */}
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[22%] h-[22%] rounded-full border border-[#F5E1A8]/80 shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
          style={{
            transform: 'translateZ(14px)',
            background:
              'radial-gradient(circle at 32% 28%, #FCEEC2 0%, #D8B058 55%, #8B651A 100%)',
          }}
        />
        </div>
      </div>
    </div>
  );
};

interface Spatial3DIconProps {
  children: React.ReactNode;
  className?: string;
  framed?: boolean;
  active?: boolean;
}

/**
 * Hardware-accelerated 3D tactile housing for external navigation/toolbar/drawer icons.
 * Never used inside book folios.
 */
export const Spatial3DIcon: React.FC<Spatial3DIconProps> = ({
  children,
  className = '',
  framed = false,
  active = false,
}) => {
  return (
    <span
      aria-hidden="true"
      className={`spatial-3d-icon-host inline-flex items-center justify-center relative shrink-0 ${
        framed
          ? `rounded-[5px] border border-[var(--gold-hairline)] shadow-[0_3px_8px_-2px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,244,204,0.22)] ${
              active
                ? 'bg-gradient-to-br from-[#19533F] via-[#0E3628] to-[#061D15] border-[var(--accent-gold)]'
                : 'bg-gradient-to-br from-[var(--page-bg-secondary)] to-[var(--page-bg)]'
            }`
          : ''
      } ${className}`}
    >
      <span className="spatial-3d-icon-face inline-flex items-center justify-center">
        {children}
      </span>
    </span>
  );
};

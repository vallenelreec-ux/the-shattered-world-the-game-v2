import React, { useCallback, useEffect, useRef, useState } from 'react';

interface LdoeJoystickProps {
  disabled?: boolean;
  onMove: (sx: number, sy: number) => void;
}

export const LdoeJoystick: React.FC<LdoeJoystickProps> = ({
  disabled = false,
  onMove,
}) => {
  const ringRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const MAX_RADIUS = 38;

  const updateFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const el = ringRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(MAX_RADIUS, dist);
      const angle = Math.atan2(dy, dx);
      const kx = Math.cos(angle) * clamped;
      const ky = Math.sin(angle) * clamped;
      setKnob({ x: kx, y: ky, active: true });
      onMove(kx / MAX_RADIUS, ky / MAX_RADIUS);
    },
    [onMove]
  );

  const reset = useCallback(() => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onMove(0, 0);
  }, [onMove]);

  useEffect(() => {
    if (disabled) reset();
  }, [disabled, reset]);

  useEffect(() => {
    const onBlur = () => reset();
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, [reset]);

  return (
    <div
      dir="ltr"
      ref={ringRef}
      role="application"
      aria-label="عصا التحكم بالحركة"
      onPointerDown={(e) => {
        if (disabled) return;
        e.preventDefault();
        e.stopPropagation();
        pointerIdRef.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId || disabled) return;
        e.preventDefault();
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.preventDefault();
        reset();
      }}
      onPointerCancel={() => reset()}
      className={`relative flex h-28 w-28 touch-none select-none items-center justify-center rounded-full border-2 transition-colors sm:h-32 sm:w-32 ${
        knob.active
          ? 'border-[#e8b04a]/80 bg-[#0d1720]/85'
          : 'border-white/20 bg-[#0d1720]/70 hover:border-white/35'
      } ${disabled ? 'pointer-events-none opacity-40' : 'cursor-grab active:cursor-grabbing'}`}
    >
      {/* Inner crosshair ring */}
      <div className="pointer-events-none absolute inset-4 rounded-full border border-dashed border-white/15" />

      {/* Cardinal subtle notches */}
      <span className="pointer-events-none absolute top-1.5 text-[9px] font-bold text-white/40">
        ▲
      </span>
      <span className="pointer-events-none absolute bottom-1.5 text-[9px] font-bold text-white/40">
        ▼
      </span>
      <span className="pointer-events-none absolute left-2 text-[9px] font-bold text-white/40">
        ◀
      </span>
      <span className="pointer-events-none absolute right-2 text-[9px] font-bold text-white/40">
        ▶
      </span>

      {/* Movable thumb */}
      <div
        className={`pointer-events-none flex h-11 w-11 items-center justify-center rounded-full border-2 shadow-lg transition-colors sm:h-12 sm:w-12 ${
          knob.active
            ? 'border-[#ffd45e] bg-[#e8b04a] text-[#141008]'
            : 'border-white/40 bg-[#1a2b3a] text-white/80'
        }`}
        style={{
          transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
        }}
      >
        <div
          className={`h-3 w-3 rounded-full ${
            knob.active ? 'bg-[#141008]/60' : 'bg-white/35'
          }`}
        />
      </div>
    </div>
  );
};

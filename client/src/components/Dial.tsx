import { useEffect, useRef } from 'react';
import type { KeyboardEvent, PointerEvent, ReactNode } from 'react';
import { plural } from './Common';

interface DialProps {
  minutes: number;
  interactive?: boolean;
  onChange?: (minutes: number) => void;
  label?: string;
  centre?: ReactNode;
  empty?: boolean;
  size?: number;
  className?: string;
}

const MIN = 10;
const MAX = 180;
const STEP = 5;
const TWO_PI = Math.PI * 2;
const TICK_COUNT = 36;

const TICKS = Array.from({ length: TICK_COUNT }, (_, i) => {
  const a = (i / TICK_COUNT) * TWO_PI - Math.PI / 2;
  const major = i % 6 === 0;
  const inner = major ? 80 : 87;
  return {
    i,
    major,
    x1: 100 + inner * Math.cos(a),
    y1: 100 + inner * Math.sin(a),
    x2: 100 + 97 * Math.cos(a),
    y2: 100 + 97 * Math.sin(a),
  };
});

const clamp = (v: number) => Math.min(MAX, Math.max(MIN, v));

function Ticks({ ticks }: { ticks: typeof TICKS }) {
  return (
    <>
      {ticks.map((t) => (
        <line
          key={t.i}
          x1={t.x1}
          y1={t.y1}
          x2={t.x2}
          y2={t.y2}
          strokeWidth={t.major ? 3.4 : 2.4}
          strokeLinecap="round"
        />
      ))}
    </>
  );
}

export function Dial({
  minutes,
  interactive = false,
  onChange,
  label,
  centre,
  empty = false,
  size,
  className,
}: DialProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const bandRef = useRef<SVGCircleElement>(null);
  const knobRef = useRef<SVGCircleElement>(null);
  const dragging = useRef(false);
  const prev = useRef(minutes);
  const pinned = useRef<number | null>(null);

  useEffect(() => {
    if (!interactive) return;
    const block = (e: Event) => {
      if (e.cancelable) e.preventDefault();
    };
    const nodes = [bandRef.current, knobRef.current].filter((n): n is SVGCircleElement => n !== null);
    for (const node of nodes) {
      node.addEventListener('touchstart', block, { passive: false });
      node.addEventListener('touchmove', block, { passive: false });
    }
    return () => {
      for (const node of nodes) {
        node.removeEventListener('touchstart', block);
        node.removeEventListener('touchmove', block);
      }
    };
  }, [interactive]);

  const value = interactive ? clamp(minutes) : minutes;
  const litLimit = empty ? 0 : Math.min(value, MAX);
  const lit = TICKS.filter((t) => t.i * STEP < litLimit);
  const unlit = TICKS.filter((t) => t.i * STEP >= litLimit);

  const knobAngle = (clamp(minutes) / MAX) * TWO_PI - Math.PI / 2;
  const knobX = 100 + 91 * Math.cos(knobAngle);
  const knobY = 100 + 91 * Math.sin(knobAngle);

  const unlimited = value >= MAX;
  const text = interactive ? (unlimited ? '∞' : String(value)) : String(value);
  const unit = interactive ? (unlimited ? 'время не важно' : 'минут, не дольше') : label;

  const classes = ['dial', interactive ? 'dial--live' : '', className ?? ''].filter(Boolean).join(' ');

  const fromPoint = (clientX: number, clientY: number): number | null => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const x = clientX - (rect.left + rect.width / 2);
    const y = clientY - (rect.top + rect.height / 2);
    let angle = Math.atan2(y, x) + Math.PI / 2;
    if (angle < 0) angle += TWO_PI;
    const v = Math.round((angle / TWO_PI) * TICK_COUNT) * STEP;
    return clamp(v === 0 ? MAX : v);
  };

  const apply = (e: PointerEvent<SVGElement>, guard: boolean) => {
    let v = fromPoint(e.clientX, e.clientY);
    if (v === null) return;
    if (guard) {
      const end = pinned.current;
      if (end !== null) {
        if (Math.abs(v - end) <= 10) pinned.current = null;
        else v = end;
      } else if (Math.abs(v - prev.current) > 90) {
        pinned.current = prev.current > 90 ? MAX : MIN;
        v = pinned.current;
      }
    }
    if (v !== prev.current) {
      prev.current = v;
      onChange?.(v);
    }
  };

  const startDrag = (e: PointerEvent<SVGElement>, tap: boolean) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragging.current = true;
    prev.current = clamp(minutes);
    pinned.current = null;
    if (tap) apply(e, false);
    inputRef.current?.focus({ preventScroll: true });
  };

  const onBandDown = (e: PointerEvent<SVGElement>) => startDrag(e, true);
  const onKnobDown = (e: PointerEvent<SVGElement>) => startDrag(e, false);

  const onPointerMove = (e: PointerEvent<SVGElement>) => {
    if (dragging.current) apply(e, true);
  };

  const onPointerEnd = () => {
    dragging.current = false;
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    let next: number | null = null;
    if (e.key === 'PageUp') next = clamp(value + 30);
    else if (e.key === 'PageDown') next = clamp(value - 30);
    else if (e.key === 'Home') next = MIN;
    else if (e.key === 'End') next = MAX;
    if (next === null) return;
    e.preventDefault();
    if (next !== value) onChange?.(next);
  };

  return (
    <div
      className={classes}
      style={size ? { width: size } : undefined}
      onClick={interactive ? () => inputRef.current?.focus({ preventScroll: true }) : undefined}
    >
      <svg ref={svgRef} viewBox="0 0 200 200" aria-hidden="true">
        <circle className="dial__face" cx="100" cy="100" r="73" />
        <circle className="dial__rim" cx="100" cy="100" r="73" strokeWidth="1" />
        <g className="dial__off">
          <Ticks ticks={unlit} />
        </g>
        <g className="dial__glow">
          <Ticks ticks={lit} />
        </g>
        <g className="dial__on">
          <Ticks ticks={lit} />
        </g>
        {interactive && (
          <>
            <circle
              ref={bandRef}
              className="dial__band"
              cx="100"
              cy="100"
              r="86"
              strokeWidth="28"
              onPointerDown={onBandDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerEnd}
              onPointerCancel={onPointerEnd}
            />
            <circle
              ref={knobRef}
              className="dial__knob"
              cx={knobX}
              cy={knobY}
              r="9"
              strokeWidth="4"
              onPointerDown={onKnobDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerEnd}
              onPointerCancel={onPointerEnd}
            />
          </>
        )}
      </svg>
      <span className="dial__c">
        {centre ?? (
          !empty && (
            <>
              <span className="dial__n num" data-len={Math.min(4, Math.max(1, text.length))}>
                {text}
              </span>
              {unit && <span className="dial__u">{unit}</span>}
            </>
          )
        )}
      </span>
      {interactive && (
        <input
          ref={inputRef}
          type="range"
          className="sr"
          min={MIN}
          max={MAX}
          step={STEP}
          value={value}
          aria-label="Сколько минут есть на готовку"
          aria-valuetext={unlimited ? 'без ограничений' : `${value} ${plural(value, 'минута', 'минуты', 'минут')}`}
          onChange={(e) => onChange?.(Number(e.target.value))}
          onKeyDown={onKeyDown}
        />
      )}
    </div>
  );
}

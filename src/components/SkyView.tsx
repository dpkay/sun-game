import { useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { facingAzimuthDeg, sunPosition, wrap180 } from '../lib/solar';

interface Props {
  latDeg: number;
  day: number;
  time: number;
  onTimeChange: (t: number) => void;
}

const HORIZON = 470;
const SPAN = 135; // degrees of azimuth to each side of facing
const DEG = Math.PI / 180;

// ---- color helpers ------------------------------------------------------
function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}
function mix(a: string, b: string, f: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const r = Math.round(ca[0] + (cb[0] - ca[0]) * f);
  const g = Math.round(ca[1] + (cb[1] - ca[1]) * f);
  const bl = Math.round(ca[2] + (cb[2] - ca[2]) * f);
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(bl)}`;
}
function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

// ---- fixed star field (above y 400) -------------------------------------
const STARS: Array<[number, number, number]> = [
  [60, 60, 1.6], [130, 40, 1.2], [190, 90, 1.8], [250, 50, 1.1], [310, 110, 1.5],
  [370, 70, 1.3], [440, 40, 1.7], [500, 95, 1.2], [560, 55, 1.5], [620, 85, 1.1],
  [690, 45, 1.8], [750, 100, 1.3], [810, 60, 1.6], [880, 90, 1.2], [940, 50, 1.5],
  [90, 150, 1.3], [200, 190, 1.5], [300, 230, 1.1], [410, 170, 1.7], [520, 210, 1.2],
  [640, 180, 1.5], [730, 240, 1.3], [840, 200, 1.6], [930, 250, 1.2], [150, 300, 1.4],
  [360, 330, 1.2], [480, 300, 1.5], [600, 340, 1.1], [780, 320, 1.6], [900, 350, 1.3],
];

const TICK_AZ: Array<[number, number]> = [
  [45, 0], [135, 0], [225, 0], [315, 0],
];

const CARDINALS: Array<{ az: number; label: string; color: string }> = [
  { az: 0, label: 'N', color: '#3a7bd5' },
  { az: 90, label: 'E', color: '#4caf50' },
  { az: 180, label: 'S', color: '#f5a623' },
  { az: 270, label: 'W', color: '#9c6ade' },
];

export default function SkyView(props: Props) {
  const { latDeg, day, time, onTimeChange } = props;
  const svgRef = useRef<SVGSVGElement>(null);
  const [dragging, setDragging] = useState(false);

  const facing = facingAzimuthDeg(latDeg, day);

  function projX(azDeg: number): number {
    const rel = wrap180(azDeg - facing);
    return 500 + (rel / SPAN) * 500;
  }
  function projY(altDeg: number): number {
    return HORIZON - Math.sin(Math.max(altDeg, 0) * DEG) * 430;
  }

  // daylight samples for the arc + dragging, memoized on (lat, day)
  const samples = useMemo(() => {
    const arr: Array<{ t: number; x: number; y: number }> = [];
    for (let t = 0; t <= 24.0001; t += 0.1) {
      const p = sunPosition(latDeg, day, t);
      if (p.altDeg > 0) {
        const rel = wrap180(p.azDeg - facing);
        arr.push({
          t,
          x: 500 + (rel / SPAN) * 500,
          y: HORIZON - Math.sin(p.altDeg * DEG) * 430,
        });
      }
    }
    return arr;
  }, [latDeg, day, facing]);

  const sun = sunPosition(latDeg, day, time);
  const sunX = projX(sun.azDeg);
  const sunY = projY(sun.altDeg);
  const sunOpacity = clamp((sun.altDeg + 6) / 6, 0, 1);

  // moon: opposite the sun
  const moonAlt = -sun.altDeg;
  const moonAz = sun.azDeg + 180;
  const moonX = projX(moonAz);
  const moonY = projY(moonAlt);

  // day / night blending
  const dayness = clamp((sun.altDeg + 8) / 16, 0, 1);
  const nightness = 1 - dayness;
  const glow = Math.exp(-Math.pow(sun.altDeg / 7, 2));
  const skyTop = mix('#0a1a3a', '#4a9fe8', dayness);
  const skyBottom = mix(mix('#16244d', '#bfe3ff', dayness), '#ffb26b', glow * 0.75);

  // arc polyline points
  const arcPoints = samples.map((s) => `${s.x},${s.y}`).join(' ');

  // ---- pointer / dragging -----------------------------------------------
  function clientToViewBox(clientX: number, clientY: number): { x: number; y: number } | null {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    // preserveAspectRatio xMidYMid slice: uniform scale = max, centered
    const scale = Math.max(rect.width / 1000, rect.height / 600);
    const x = (clientX - rect.left - (rect.width - 1000 * scale) / 2) / scale;
    const y = (clientY - rect.top - (rect.height - 600 * scale) / 2) / scale;
    return { x, y };
  }

  function pickNearest(px: number, py: number): void {
    if (samples.length === 0) return;
    let best = samples[0];
    let bestD = Infinity;
    for (const s of samples) {
      const dx = s.x - px;
      const dy = s.y - py;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    onTimeChange(best.t);
  }

  function handlePointerDownSun(e: ReactPointerEvent<SVGGElement>): void {
    e.preventDefault();
    svgRef.current?.setPointerCapture(e.pointerId);
    setDragging(true);
  }
  function handlePointerMove(e: ReactPointerEvent<SVGSVGElement>): void {
    if (!dragging) return;
    const p = clientToViewBox(e.clientX, e.clientY);
    if (p) pickNearest(p.x, p.y);
  }
  function handlePointerUp(e: ReactPointerEvent<SVGSVGElement>): void {
    if (!dragging) return;
    setDragging(false);
    if (svgRef.current?.hasPointerCapture(e.pointerId)) {
      svgRef.current.releasePointerCapture(e.pointerId);
    }
  }

  const sunScale = dragging ? 1.08 : 1;
  const rays = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2);

  return (
    <div className="sky-view">
      <svg
        ref={svgRef}
        viewBox="0 0 1000 600"
        width="100%"
        preserveAspectRatio="xMidYMid slice"
        style={{ display: 'block', height: '100%' }}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <defs>
          <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={skyTop} />
            <stop offset="100%" stopColor={skyBottom} />
          </linearGradient>
          <radialGradient id="sunGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fff3c4" stopOpacity="0.9" />
            <stop offset="45%" stopColor="#ffd75e" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#ffd75e" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="windowGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffe9a8" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#ffe9a8" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="nightTint" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0a1230" stopOpacity="0" />
            <stop offset="100%" stopColor="#0a1230" stopOpacity="1" />
          </linearGradient>
        </defs>

        {/* 1. sky */}
        <rect x="0" y="0" width="1000" height="600" fill="url(#skyGrad)" />

        {/* 2. stars */}
        <g opacity={nightness}>
          {STARS.map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill="#ffffff" />
          ))}
        </g>

        {/* 3. sun's arc for today */}
        {samples.length > 1 && (
          <polyline
            points={arcPoints}
            fill="none"
            stroke="#ffffff"
            strokeWidth={2}
            strokeDasharray="6 8"
            strokeLinecap="round"
            opacity={0.5}
          />
        )}

        {/* 4. moon */}
        {moonAlt > 2 && (
          <g opacity={nightness}>
            <circle cx={moonX} cy={moonY} r={20} fill="#f3f4ea" />
            <circle cx={moonX - 6} cy={moonY - 5} r={3} fill="#dcdccb" />
            <circle cx={moonX + 5} cy={moonY + 3} r={2.5} fill="#dcdccb" />
            <circle cx={moonX + 2} cy={moonY - 8} r={2} fill="#dcdccb" />
          </g>
        )}

        {/* 5. the sun (behind landscape) */}
        {sun.altDeg > -6 && (
          <g
            transform={`translate(${sunX},${sunY}) scale(${sunScale})`}
            opacity={sunOpacity}
            style={{ cursor: 'grab' }}
            onPointerDown={handlePointerDownSun}
          >
            <circle cx={0} cy={0} r={60} fill="url(#sunGlow)" />
            {rays.map((a, i) => {
              const x1 = Math.cos(a) * 36;
              const y1 = Math.sin(a) * 36;
              const x2 = Math.cos(a) * 48;
              const y2 = Math.sin(a) * 48;
              return (
                <line
                  key={i}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="#F5A623"
                  strokeWidth={5}
                  strokeLinecap="round"
                />
              );
            })}
            <circle cx={0} cy={0} r={28} fill="#FFD75E" stroke="#F5A623" strokeWidth={3} />
            <circle cx={-9} cy={-4} r={3.5} fill="#5a4020" />
            <circle cx={9} cy={-4} r={3.5} fill="#5a4020" />
            <path d="M -10 7 Q 0 17 10 7" fill="none" stroke="#5a4020" strokeWidth={3} strokeLinecap="round" />
          </g>
        )}

        {/* 6. landscape */}
        {/* back mountains */}
        <polygon points="0,470 120,340 220,410 340,300 470,470" fill="#b8c7dd" />
        <polygon points="300,470 430,320 540,410 660,330 780,470" fill="#c3d0e3" />
        <polygon points="620,470 760,340 870,400 1000,320 1000,470" fill="#b8c7dd" />
        {/* snowcaps */}
        <polygon points="340,300 312,338 368,338" fill="#ffffff" />
        <polygon points="430,320 405,354 455,354" fill="#ffffff" />
        <polygon points="660,330 636,364 684,364" fill="#ffffff" />
        <polygon points="1000,320 976,354 1024,354" fill="#ffffff" />
        {/* front green hills */}
        <path d="M 0 470 Q 180 400 380 460 T 760 450 T 1000 470 L 1000 470 L 0 470 Z" fill="#8fce6b" />
        {/* meadow */}
        <rect x="0" y="470" width="1000" height="130" fill="#7cb85c" />

        {/* lake on the right */}
        <ellipse cx={780} cy={540} rx={190} ry={42} fill="#7ec8e3" />
        <ellipse cx={770} cy={534} rx={140} ry={26} fill="#a7ddef" />

        {/* tree */}
        <g>
          <rect x={332} y={492} width={12} height={34} rx={4} fill="#9c6b3f" />
          <circle cx={338} cy={484} r={26} fill="#79c15a" />
          <circle cx={320} cy={494} r={18} fill="#8ccf6b" />
          <circle cx={356} cy={494} r={18} fill="#8ccf6b" />
        </g>

        {/* little house on the left */}
        <g>
          <rect x={120} y={486} width={110} height={78} rx={6} fill="#fbf1dc" stroke="#e9d9b8" strokeWidth={2} />
          <polygon points="110,488 175,440 240,488" fill="#d9694b" />
          <rect x={162} y={524} width={26} height={40} rx={4} fill="#b07a4e" />
          <circle cx={182} cy={546} r={2.6} fill="#f7e6c4" />
          {/* window (also referenced by night glow layer 8) */}
          <rect x={135} y={502} width={22} height={22} rx={3} fill="#cfe6f2" stroke="#e9d9b8" strokeWidth={2} />
        </g>

        {/* flowers */}
        {[
          { x: 280, y: 550, c: '#ff8fb3' },
          { x: 430, y: 560, c: '#ffd35e' },
          { x: 520, y: 548, c: '#b98cff' },
          { x: 90, y: 560, c: '#ff8fb3' },
          { x: 620, y: 556, c: '#ffd35e' },
          { x: 190, y: 552, c: '#ff9d6e' },
          { x: 360, y: 566, c: '#b98cff' },
        ].map((f, i) => (
          <g key={i}>
            <line x1={f.x} y1={f.y} x2={f.x} y2={f.y + 16} stroke="#5aa04a" strokeWidth={2.5} />
            <circle cx={f.x} cy={f.y} r={4.5} fill={f.c} />
            <circle cx={f.x} cy={f.y} r={2} fill="#fff6d6" />
          </g>
        ))}

        {/* 7. night tint */}
        <rect x="0" y="360" width="1000" height="240" fill="url(#nightTint)" opacity={nightness * 0.45} />

        {/* 8. house window glow */}
        <g opacity={nightness}>
          <circle cx={146} cy={513} r={34} fill="url(#windowGlow)" />
          <rect x={135} y={502} width={22} height={22} rx={3} fill="#ffe9a8" />
        </g>

        {/* 9. horizon direction labels */}
        {TICK_AZ.map(([az], i) => {
          const rel = wrap180(az - facing);
          if (Math.abs(rel) > 130) return null;
          const x = 500 + (rel / SPAN) * 500;
          return (
            <line key={`tick${i}`} x1={x} y1={462} x2={x} y2={478} stroke="#ffffff" strokeWidth={2} opacity={0.7} />
          );
        })}
        {CARDINALS.map((c) => {
          const rel = wrap180(c.az - facing);
          if (Math.abs(rel) > 130) return null;
          const x = 500 + (rel / SPAN) * 500;
          return (
            <g key={c.label}>
              <rect x={x - 17} y={452} width={34} height={34} rx={10} fill="#ffffff" opacity={0.92} />
              <text
                x={x}
                y={476}
                textAnchor="middle"
                fontSize={24}
                fontWeight={800}
                fill={c.color}
                fontFamily="-apple-system, system-ui, sans-serif"
              >
                {c.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

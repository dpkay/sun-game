import { useMemo } from 'react';
import { sunPosition } from '../lib/solar';

interface Props {
  latDeg: number;
  day: number;
  time: number;
}

const CX = 85;
const CY = 85;
const RIM = 62;
const DEG = Math.PI / 180;

function point(azDeg: number, r: number): { x: number; y: number } {
  const a = azDeg * DEG;
  return { x: CX + r * Math.sin(a), y: CY - r * Math.cos(a) };
}

const CARDINALS: Array<{ az: number; label: string; color: string }> = [
  { az: 0, label: 'N', color: '#3a7bd5' },
  { az: 90, label: 'E', color: '#4caf50' },
  { az: 180, label: 'S', color: '#f5a623' },
  { az: 270, label: 'W', color: '#9c6ade' },
];

const INTERCARDINALS = [45, 135, 225, 315];

export default function CompassView(props: Props) {
  const { latDeg, day, time } = props;

  // today's daylight path from above
  const path = useMemo(() => {
    const pts: string[] = [];
    for (let t = 0; t <= 24.0001; t += 0.2) {
      const p = sunPosition(latDeg, day, t);
      if (p.altDeg > 0) {
        const pt = point(p.azDeg, RIM);
        pts.push(`${pt.x.toFixed(1)},${pt.y.toFixed(1)}`);
      }
    }
    return pts.join(' ');
  }, [latDeg, day]);

  const sun = sunPosition(latDeg, day, time);
  const sunPt = point(sun.azDeg, RIM);
  const below = sun.altDeg < 0;
  const sunOpacity = below ? 0.3 : 1;

  const rays = [0, 90, 180, 270].map((d) => (d * DEG));

  return (
    <svg viewBox="0 0 170 170" width="170" height="170">
      {/* background disc */}
      <circle cx={CX} cy={CY} r={80} fill="#ffffff" opacity={0.85} stroke="#d7d0c2" strokeWidth={2} />
      <circle cx={CX} cy={CY} r={70} fill="none" stroke="#eee6d6" strokeWidth={1} />

      {/* intercardinal dots */}
      {INTERCARDINALS.map((az) => {
        const p = point(az, 72);
        return <circle key={az} cx={p.x} cy={p.y} r={1.8} fill="#b9b09c" />;
      })}

      {/* today's sun path */}
      {path.length > 0 && (
        <polyline
          points={path}
          fill="none"
          stroke="#f5a623"
          strokeWidth={2}
          strokeDasharray="4 5"
          strokeLinecap="round"
        />
      )}

      {/* center → sun line */}
      <line
        x1={CX}
        y1={CY}
        x2={sunPt.x}
        y2={sunPt.y}
        stroke="#f5a623"
        strokeWidth={2}
        strokeDasharray={below ? '3 4' : undefined}
        opacity={sunOpacity}
      />

      {/* current sun */}
      <g opacity={sunOpacity}>
        {rays.map((a, i) => (
          <line
            key={i}
            x1={sunPt.x + Math.cos(a) * 11}
            y1={sunPt.y + Math.sin(a) * 11}
            x2={sunPt.x + Math.cos(a) * 15}
            y2={sunPt.y + Math.sin(a) * 15}
            stroke="#f5a623"
            strokeWidth={2}
            strokeLinecap="round"
          />
        ))}
        <circle cx={sunPt.x} cy={sunPt.y} r={9} fill="#ffd75e" stroke="#f5a623" strokeWidth={2} />
      </g>

      {/* cardinal letters */}
      {CARDINALS.map((c) => {
        const p = point(c.az, 66);
        return (
          <text
            key={c.label}
            x={p.x}
            y={p.y}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={17}
            fontWeight={800}
            fill={c.color}
            fontFamily="-apple-system, system-ui, sans-serif"
          >
            {c.label}
          </text>
        );
      })}

      {/* kid at center */}
      <text
        x={CX}
        y={CY}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={26}
      >
        🧒
      </text>
    </svg>
  );
}

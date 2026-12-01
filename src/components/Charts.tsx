import React from 'react';
import { RiasecDimension, RiasecScores } from '../types/sipena';

export const RiasecRadarChart: React.FC<{ scores: RiasecScores; maxScore?: number }> = ({
  scores,
  maxScore = 35,
}) => {
  const dims: RiasecDimension[] = ['R', 'I', 'A', 'S', 'E', 'C'];
  const cx = 140;
  const cy = 140;
  const radius = 92;

  const getPoint = (idx: number, val: number) => {
    const angle = (Math.PI / 3) * idx - Math.PI / 2;
    const ratio = Math.max(0, Math.min(1, val / maxScore));
    return {
      x: cx + Math.cos(angle) * radius * ratio,
      y: cy + Math.sin(angle) * radius * ratio,
    };
  };

  const rings = [0.25, 0.5, 0.75, 1];
  const dataPoints = dims.map((d, i) => getPoint(i, scores[d] || 0));
  const polygonPath = dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <svg viewBox="0 0 280 280" className="w-full max-w-[280px] mx-auto select-none">
      {rings.map((r) => {
        const ringPts = dims
          .map((_, i) => {
            const p = getPoint(i, maxScore * r);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          })
          .join(' ');
        return (
          <polygon
            key={r}
            points={ringPts}
            fill="none"
            stroke="#f5d08a"
            strokeWidth="1"
          />
        );
      })}

      {dims.map((d, i) => {
        const edge = getPoint(i, maxScore);
        const labelPos = getPoint(i, maxScore * 1.2);
        return (
          <g key={d}>
            <line x1={cx} y1={cy} x2={edge.x} y2={edge.y} stroke="#e7b970" strokeWidth="1" />
            <text
              x={labelPos.x}
              y={labelPos.y}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-[#5c111b] text-[11px] font-bold"
            >
              {d} ({scores[d] || 0})
            </text>
          </g>
        );
      })}

      <polygon
        points={polygonPath}
        fill="rgba(180, 83, 9, 0.22)"
        stroke="#7c1d24"
        strokeWidth="2.5"
      />
      {dataPoints.map((p, i) => (
        <circle key={dims[i]} cx={p.x} cy={p.y} r="4.5" fill="#047857" stroke="#fef3c7" strokeWidth="1.5" />
      ))}
    </svg>
  );
};

export const RaporTrendChart: React.FC<{
  semesters: Array<{ semester: number; averageScore: number }>;
}> = ({ semesters }) => {
  const sorted = [...semesters].sort((a, b) => a.semester - b.semester);
  const width = 420;
  const height = 180;
  const padX = 36;
  const padY = 24;
  const minVal = 60;
  const maxVal = 100;

  if (sorted.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-sm text-amber-900/70 border border-dashed border-amber-300 rounded-lg bg-amber-50/50">
        Belum ada data rapor semester 1–5 untuk digambarkan.
      </div>
    );
  }

  const coords = sorted.map((item, idx) => {
    const x =
      sorted.length === 1
        ? width / 2
        : padX + (idx / (sorted.length - 1)) * (width - padX * 2);
    const clamped = Math.max(minVal, Math.min(maxVal, item.averageScore));
    const y =
      height - padY - ((clamped - minVal) / (maxVal - minVal)) * (height - padY * 2);
    return { ...item, x, y };
  });

  const linePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const maungThresholdY =
    height - padY - ((85 - minVal) / (maxVal - minVal)) * (height - padY * 2);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44 select-none">
      {[70, 80, 90, 100].map((val) => {
        const y = height - padY - ((val - minVal) / (maxVal - minVal)) * (height - padY * 2);
        return (
          <g key={val}>
            <line x1={padX} y1={y} x2={width - padX} y2={y} stroke="#fde68a" strokeWidth="1" />
            <text x={8} y={y + 3} className="fill-amber-800 text-[10px] font-mono">
              {val}
            </text>
          </g>
        );
      })}

      <line
        x1={padX}
        y1={maungThresholdY}
        x2={width - padX}
        y2={maungThresholdY}
        stroke="#047857"
        strokeWidth="1.2"
        strokeDasharray="4 4"
      />
      <text x={width - padX} y={maungThresholdY - 4} textAnchor="end" className="fill-emerald-800 text-[9px] font-semibold">
        Batas Minimal MAUNG (85)
      </text>

      {coords.length > 1 && (
        <polyline
          fill="none"
          stroke="#7c1d24"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={linePoints}
        />
      )}

      {coords.map((c) => (
        <g key={c.semester}>
          <circle cx={c.x} cy={c.y} r="4.5" fill="#d97706" stroke="#4a0e17" strokeWidth="2" />
          <text x={c.x} y={c.y - 10} textAnchor="middle" className="fill-[#4a0e17] text-[10px] font-mono font-bold">
            {c.averageScore.toFixed(1)}
          </text>
          <text x={c.x} y={height - 6} textAnchor="middle" className="fill-amber-900 text-[10px] font-medium">
            Sem {c.semester}
          </text>
        </g>
      ))}
    </svg>
  );
};

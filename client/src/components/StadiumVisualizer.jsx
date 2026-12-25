import { useState } from 'react';

const VIEW_MODES = [
  { id: 'tactical', label: 'Tactical View' },
  { id: 'field', label: 'Field Map' },
  { id: 'hawkeye', label: 'Hawkeye' },
];

/**
 * Deterministic trajectory coordinates derived from the latest live ball (seq, runs, wicket, extras)
 * so every delivery renders a vivid broadcast arc across the floodlit stadium.
 */
function getShotGeometry(ball) {
  if (!ball) {
    return {
      endX: 430,
      endY: 120,
      ctrlX: 380,
      ctrlY: 60,
      color: '#38bdf8',
      label: 'LIVE FEED READY',
      showArc: false,
    };
  }

  const seed = (ball.seq * 73 + (ball.over ?? 1) * 19 + (ball.ballInOver ?? 1) * 7) % 100;
  const side = seed % 2 === 0 ? 1 : -1;
  const runsBat = ball.runsBat ?? 0;
  const extraType = ball.extras?.type ?? 'none';

  if (ball.wicket) {
    return {
      endX: 320 + side * (45 + (seed % 55)),
      endY: 118 + (seed % 32),
      ctrlX: 320 + side * 30,
      ctrlY: 64,
      color: '#f43f5e',
      label: `W · ${ball.wicket.kind.toUpperCase()}`,
      showArc: true,
    };
  }

  if (runsBat === 6) {
    const distance = 82 + (seed % 26);
    return {
      endX: 320 + side * (155 + (seed % 45)),
      endY: 66 + (seed % 28),
      ctrlX: 320 + side * 95,
      ctrlY: 10,
      color: '#fbbf24',
      label: `6 · SIX! (${distance}m)`,
      showArc: true,
    };
  }

  if (runsBat === 4) {
    return {
      endX: 320 + side * (160 + (seed % 40)),
      endY: 112 + (seed % 48),
      ctrlX: 320 + side * 90,
      ctrlY: 82,
      color: '#38bdf8',
      label: '4 · FOUR!',
      showArc: true,
    };
  }

  if (extraType !== 'none') {
    return {
      endX: 320 + side * 42,
      endY: 112,
      ctrlX: 320 + side * 20,
      ctrlY: 118,
      color: '#f59e0b',
      label: `${extraType.toUpperCase()} +${ball.extras?.runs ?? 1}`,
      showArc: true,
    };
  }

  if (runsBat > 0) {
    return {
      endX: 320 + side * (70 + (seed % 55)),
      endY: 122 + (seed % 38),
      ctrlX: 320 + side * 45,
      ctrlY: 96,
      color: '#34d399',
      label: `${runsBat} RUN${runsBat === 1 ? '' : 'S'}`,
      showArc: true,
    };
  }

  return {
    endX: 320 + side * 24,
    endY: 138,
    ctrlX: 320 + side * 12,
    ctrlY: 130,
    color: '#94a3b8',
    label: 'DOT BALL',
    showArc: true,
  };
}

export default function StadiumVisualizer({ latestBall }) {
  const [viewMode, setViewMode] = useState('tactical');
  const shot = getShotGeometry(latestBall);
  const labelX = Math.max(96, Math.min(544, shot.endX));
  const labelY = Math.max(30, shot.endY - 16);

  return (
    <div className="relative overflow-hidden rounded-none border border-slate-700/70 bg-[#060c18]">
      <svg
        viewBox="0 0 640 240"
        className="block h-44 w-full sm:h-56"
        role="img"
        aria-label={latestBall ? `Stadium view: ${shot.label}` : 'Live cricket stadium view'}
      >
        <defs>
          <radialGradient id="kb-night-sky" cx="50%" cy="15%" r="85%">
            <stop offset="0%" stopColor="#1e3a6d" stopOpacity="0.85" />
            <stop offset="55%" stopColor="#0b1528" stopOpacity="0.96" />
            <stop offset="100%" stopColor="#050a14" />
          </radialGradient>
          <radialGradient id="kb-turf" cx="50%" cy="55%" r="58%">
            <stop offset="0%" stopColor="#2e7d32" />
            <stop offset="65%" stopColor="#1f5e27" />
            <stop offset="100%" stopColor="#133d1b" />
          </radialGradient>
          <radialGradient id="kb-flood-l" cx="22%" cy="10%" r="35%">
            <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#e0f2fe" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="kb-flood-r" cx="78%" cy="10%" r="35%">
            <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#e0f2fe" stopOpacity="0" />
          </radialGradient>
          <filter id="kb-arc-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Stadium bowl & night sky */}
        <rect width="640" height="240" fill="url(#kb-night-sky)" />
        <rect width="640" height="240" fill="url(#kb-flood-l)" />
        <rect width="640" height="240" fill="url(#kb-flood-r)" />

        {/* Upper stands silhouette */}
        <path
          d="M 18 118 Q 320 26 622 118 L 622 162 Q 320 78 18 162 Z"
          fill="#0d1729"
          stroke="#263b5e"
          strokeWidth="1"
          opacity="0.95"
        />
        <path
          d="M 38 128 Q 320 46 602 128"
          fill="none"
          stroke="#38bdf8"
          strokeWidth="1"
          strokeOpacity="0.28"
        />

        {/* Floodlight towers */}
        {[95, 195, 445, 545].map((x) => (
          <g key={x} opacity="0.9">
            <line x1={x} y1="68" x2={x} y2="26" stroke="#334155" strokeWidth="2" />
            <rect x={x - 10} y="20" width="20" height="8" rx="0" fill="#e0f2fe" />
          </g>
        ))}

        {/* Outer field oval */}
        <ellipse
          cx="320"
          cy="152"
          rx="258"
          ry="84"
          fill="url(#kb-turf)"
          stroke="#4ade80"
          strokeWidth="1.5"
          strokeOpacity="0.35"
        />

        {/* Subtle mowing stripes */}
        {[-160, -96, -32, 32, 96, 160].map((offset) => (
          <rect
            key={offset}
            x={320 + offset - 16}
            y="72"
            width="32"
            height="160"
            fill="#ffffff"
            opacity="0.035"
            clipPath="inset(0 round 50%)"
          />
        ))}

        {/* Boundary rope */}
        <ellipse
          cx="320"
          cy="152"
          rx="236"
          ry="74"
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="1.5"
          strokeOpacity="0.65"
        />

        {/* 30-yard inner circle */}
        <ellipse
          cx="320"
          cy="150"
          rx="118"
          ry="40"
          fill="none"
          stroke="#ffffff"
          strokeWidth="1"
          strokeDasharray="4 4"
          strokeOpacity={viewMode === 'field' ? '0.8' : '0.45'}
        />

        {/* Pitch strip */}
        <polygon
          points="311,118 329,118 335,176 305,176"
          fill="#d6b483"
          stroke="#f5deb3"
          strokeWidth="0.8"
          opacity="0.92"
        />
        <line x1="309" y1="126" x2="331" y2="126" stroke="#ffffff" strokeWidth="1" opacity="0.8" />
        <line x1="306" y1="168" x2="334" y2="168" stroke="#ffffff" strokeWidth="1" opacity="0.8" />

        {/* Hawkeye pitch grid overlay when selected */}
        {viewMode === 'hawkeye' && (
          <g stroke="#38bdf8" strokeWidth="0.7" opacity="0.55">
            <line x1="320" y1="118" x2="320" y2="176" />
            <line x1="308" y1="142" x2="332" y2="142" />
            <line x1="307" y1="154" x2="333" y2="154" />
            <circle cx="320" cy="148" r="3" fill="#38bdf8" />
          </g>
        )}

        {/* Fielders & position labels */}
        {[
          { x: 320, y: 108, label: 'KEEPER', show: true },
          { x: 320, y: 186, label: 'BOWLER', show: true },
          { x: 178, y: 146, label: 'DEEP COVER', show: true },
          { x: 430, y: 142, label: 'MID-WICKET', show: true },
          { x: 468, y: 184, label: 'LONG ON', show: true },
          { x: 225, y: 115, label: 'POINT', show: viewMode === 'field' },
          { x: 410, y: 112, label: 'SQUARE LEG', show: viewMode === 'field' },
          { x: 185, y: 184, label: 'LONG OFF', show: viewMode === 'field' },
        ]
          .filter((p) => p.show)
          .map((p) => (
            <g key={p.label}>
              <circle cx={p.x} cy={p.y - 6} r="3.2" fill="#e0f2fe" stroke="#0f172a" strokeWidth="1" />
              <text
                x={p.x}
                y={p.y + 6}
                textAnchor="middle"
                fill="#e2e8f0"
                fontSize="8.5"
                fontWeight="700"
                letterSpacing="0.6"
                opacity="0.9"
              >
                {p.label}
              </text>
            </g>
          ))}

        {/* Animated ball shot trajectory arc */}
        {shot.showArc && (
          <g>
            <path
              d={`M 320 132 Q ${shot.ctrlX} ${shot.ctrlY} ${shot.endX} ${shot.endY}`}
              fill="none"
              stroke={shot.color}
              strokeWidth="3"
              strokeLinecap="round"
              filter="url(#kb-arc-glow)"
            />
            <circle
              cx={shot.endX}
              cy={shot.endY}
              r="5"
              fill="#ffffff"
              stroke={shot.color}
              strokeWidth="2.5"
              filter="url(#kb-arc-glow)"
            />
            <g transform={`translate(${labelX}, ${labelY})`}>
              <rect
                x="-58"
                y="-12"
                width="116"
                height="21"
                rx="0"
                fill="#0b1528"
                fillOpacity="0.92"
                stroke={shot.color}
                strokeWidth="1.2"
              />
              <text
                x="0"
                y="2"
                textAnchor="middle"
                fill="#f8fafc"
                fontSize="9.5"
                fontWeight="800"
              >
                {shot.label}
              </text>
            </g>
          </g>
        )}
      </svg>

      {/* Bottom-left view mode toggles matching mockup */}
      <div className="pointer-events-auto absolute bottom-2.5 left-2.5 flex items-center gap-1.5">
        {VIEW_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setViewMode(m.id)}
            aria-pressed={viewMode === m.id}
            className={`rounded-none border px-2 py-1 text-[10px] font-semibold backdrop-blur transition ${
              viewMode === m.id
                ? 'border-sky-400/70 bg-sky-500/25 text-white'
                : 'border-slate-700/80 bg-[#070d19]/75 text-slate-300 hover:border-slate-500 hover:text-white'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>
    </div>
  );
}

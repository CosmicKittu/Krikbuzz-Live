import { useState } from 'react';

const VIEW_MODES = [
  { id: 'tactical', label: 'Tactical View' },
  { id: 'field', label: 'Field Map' },
  { id: 'hawkeye', label: 'Hawkeye' },
];

const INK = 'var(--color-ink)';
const LINE = 'var(--doodle-line)';
const CRAYONS = ['#ff8374', '#ffc93c', '#3fd6b4', '#86c8fb'];

// Three rows of spectators following the curve of the stands.
const CROWD = [0, 1, 2].flatMap((row) =>
  Array.from({ length: 38 }, (_, i) => {
    const x = 62 + i * 14 + (row % 2) * 6;
    const t = (x - 320) / 286;
    return {
      id: `${row}-${i}`,
      x,
      y: 64 + row * 12 + t * t * 40 + ((i * 7 + row * 3) % 4),
      color: CRAYONS[(i * 3 + row * 5 + (i % 5)) % CRAYONS.length],
    };
  })
);

const CONFETTI = Array.from({ length: 34 }, (_, i) => {
  const x = 60 + ((i * 97) % 520);
  const y = 14 + ((i * 41) % 120);
  return {
    id: i,
    d: i % 3 === 0 ? `M${x} ${y}q4-6 8 0t8 0` : `M${x} ${y}l${(i % 5) - 2} 7`,
    color: CRAYONS[i % CRAYONS.length],
  };
});

const FIELDERS = [
  { x: 320, y: 100, label: 'KEEPER', always: true },
  { x: 320, y: 200, label: 'BOWLER', always: true },
  { x: 168, y: 146, label: 'DEEP COVER', always: true },
  { x: 446, y: 142, label: 'MID-WICKET', always: true },
  { x: 474, y: 188, label: 'LONG ON', always: true },
  { x: 232, y: 112, label: 'POINT', always: false },
  { x: 420, y: 108, label: 'SQUARE LEG', always: false },
  { x: 196, y: 192, label: 'LONG OFF', always: false },
];

/**
 * Deterministic trajectory coordinates derived from the latest live ball (seq, runs, wicket, extras)
 * so every delivery is drawn as an arc across the doodle ground.
 */
function getShotGeometry(ball) {
  if (!ball) {
    return {
      endX: 430,
      endY: 120,
      ctrlX: 380,
      ctrlY: 60,
      color: 'var(--color-sky-deep)',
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
      color: 'var(--color-coral-deep)',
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
      color: 'var(--color-sun-deep)',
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
      color: 'var(--color-sky-deep)',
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
      color: 'var(--color-sun-deep)',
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
      color: 'var(--color-leaf-deep)',
      label: `${runsBat} RUN${runsBat === 1 ? '' : 'S'}`,
      showArc: true,
    };
  }

  return {
    endX: 320 + side * 24,
    endY: 138,
    ctrlX: 320 + side * 12,
    ctrlY: 130,
    color: 'var(--color-ink-soft)',
    label: 'DOT BALL',
    showArc: true,
  };
}

export default function StadiumVisualizer({ latestBall }) {
  const [viewMode, setViewMode] = useState('tactical');
  const shot = getShotGeometry(latestBall);
  const labelX = Math.max(150, Math.min(490, shot.endX));
  const labelHalf = 12 + shot.label.length * 4;
  const labelY = Math.max(10, shot.endY - 27);

  const shotPath = `M 320 132 Q ${shot.ctrlX} ${shot.ctrlY} ${shot.endX} ${shot.endY}`;
  const isBoundary = !latestBall?.wicket && (latestBall?.runsBat ?? 0) >= 4;

  return (
    <div className="relative overflow-hidden rounded-doodle border-2 border-ink bg-sky-soft">
      <svg
        viewBox="0 -22 640 262"
        preserveAspectRatio="xMidYMid slice"
        className="doodle block h-40 w-full overflow-hidden! sm:aspect-[640/262] sm:h-auto"
        role="img"
        aria-label={latestBall ? `Stadium view: ${shot.label}` : 'Live cricket stadium view'}
        fill="none"
        stroke={LINE}
        strokeWidth="2"
      >
        {/* Sky, sun and clouds */}
        <rect x="-400" y="-60" width="1440" height="360" fill="var(--color-sky-soft)" stroke="none" />
        <g className="dark:hidden">
          <circle cx="42" cy="18" r="15" fill="#ffc93c" />
          <path d="M42-6v-6M42 48v-6M18 18h-6M72 18h-6M25 1l-4-4M59 1l4-4M25 35l-4 4M59 35l4 4" />
        </g>
        {/* Night game: moon, stars and floodlight beams */}
        <g className="hidden dark:block">
          <path d="M50 2q-22 2-20 20 4 16 24 14-14-6-14-18 0-10 10-16z" fill="#ffe9a8" />
          <path d="M250 2h.1M284 22h.1M372 6h.1M400 26h.1M88 44h.1M572 0h.1M600 34h.1" stroke="#ffe9a8" strokeWidth="4" />
          <path
            d="M90 0L200 190 380 150 118 0zM522 0L260 150 440 190 550 0z"
            fill="#fff3cd"
            opacity="0.07"
            stroke="none"
          />
        </g>
        <g className="doodle-drift" fill="var(--doodle-cloud)">
          <path d="M150 40q-9 0-8-8 1-7 9-6 3-9 13-7 8 1 9 8 10-1 10 6 0 7-8 7z" />
          <path d="M486 34q-9 0-8-8 1-7 9-6 3-9 13-7 8 1 9 8 10-1 10 6 0 7-8 7z" />
        </g>

        {/* Stands, drawn as two tiers with a crayon crowd */}
        <g transform="translate(0 -20)">
        <path d="M34 162Q28 92 60 82q260-62 520 0 32 10 26 80z" fill="var(--doodle-stand)" />
        <path d="M34 118Q320 30 606 118" />
        {CROWD.map((c) => (
          <circle key={c.id} cx={c.x} cy={c.y} r="3.4" fill={c.color} stroke="none" />
        ))}

        {/* Floodlights with pennants */}
        {[104, 536].map((x) => (
          <g key={x}>
            <path d={`M${x} 84V26`} stroke="var(--doodle-pole)" strokeWidth="3" />
            <path d={`M${x - 15} 10q15-3 30 0l-2 17q-13 2-26 0z`} fill="var(--doodle-lamp)" />
            <path d={`M${x - 7} 15h.1M${x + 7} 15h.1M${x - 7} 22h.1M${x + 7} 22h.1`} strokeWidth="4" />
          </g>
        ))}
        {[214, 320, 426].map((x, i) => (
          <g key={x}>
            <path d={`M${x} ${i === 1 ? 54 : 60}v-28`} stroke="var(--doodle-pole)" />
            <path
              d={`M${x} ${i === 1 ? 26 : 32}q9-4 19 1-3 5 0 10-10-4-19 0z`}
              fill={i === 1 ? '#ffc93c' : '#ff8374'}
            />
          </g>
        ))}

        </g>

        {/* Outfield, mowing marks, boundary rope and inner circle */}
        <path
          d="M62 152Q66 70 318 68q256 0 260 84-2 84-258 84-254-2-258-84z"
          fill="var(--doodle-grass)"
          strokeWidth="2.5"
        />
        <path
          d="M112 118q-20 30 4 66M168 98q-28 52 4 108M472 98q28 52-4 108M528 118q20 30-4 66"
          stroke="var(--doodle-grass-line)"
          strokeWidth="8"
        />
        <ellipse cx="320" cy="152" rx="238" ry="74" stroke="#fff" strokeWidth="3" />
        <ellipse
          cx="320"
          cy="150"
          rx="118"
          ry="42"
          stroke={viewMode === 'field' ? INK : '#fff'}
          strokeWidth="2"
          strokeDasharray="5 7"
        />

        {/* Pitch and stumps */}
        <path d="M309 116q11-2 22 0l6 60q-17 3-34 0z" fill="var(--doodle-pitch)" />
        <path d="M309 128h22M306 167h28" stroke="#fff" />
        <path d="M315 124v-13M320 124v-13M325 124v-13" strokeWidth="2.5" />
        <path d="M313 178v-13M320 178v-13M327 178v-13" strokeWidth="2.5" />

        {viewMode === 'hawkeye' && (
          <g stroke="var(--color-sky-deep)" strokeWidth="1.5">
            <path d="M320 116v60M307 142h26M306 154h28" />
            <circle cx="320" cy="148" r="3.5" fill="#86c8fb" />
          </g>
        )}

        {/* Fielders */}
        {FIELDERS.filter((p) => p.always || viewMode === 'field').map((p) => (
          <g key={p.label}>
            <g transform={`translate(${p.x} ${p.y - 8})`} strokeWidth="1.8">
              <path d="M-3 5l-2 7M3 5l2 7M-5-3l-5 4M5-3l5 4" />
              <path d="M-5-5q5-2 10 0v10q-5 2-10 0z" fill={p.x === 320 ? '#ffc93c' : '#ff8374'} />
              <circle cy="-10" r="4.5" fill="#f3a583" />
              <path d="M-5-11q1-6 6-5 4 0 4 5l4 1" fill="#3fd6b4" />
            </g>
            <text
              className="hidden sm:block"
              x={p.x}
              y={p.y + 15}
              textAnchor="middle"
              fill={INK}
              stroke="var(--doodle-grass)"
              strokeWidth="3"
              paintOrder="stroke"
              fontSize="9.5"
              fontWeight="800"
            >
              {p.label}
            </text>
          </g>
        ))}

        {/* Shot: remounted per ball so the drawing animation replays */}
        {shot.showArc && (
          <g key={latestBall.seq}>
            <path
              className="shot-trail"
              d={shotPath}
              pathLength="1"
              stroke={shot.color}
              strokeWidth="4"
            />
            <g className="shot-ball" style={{ offsetPath: `path("${shotPath}")` }}>
              <circle r="7" fill="#ff8374" />
              <path d="M-2-6q4 6 0 12" stroke="#fff" strokeWidth="1.5" />
            </g>
            {isBoundary && (
              <g className="shot-confetti" strokeWidth="4">
                {CONFETTI.map((c) => (
                  <path key={c.id} d={c.d} stroke={c.color} />
                ))}
              </g>
            )}
            <g transform={`translate(${labelX}, ${labelY})`}>
              <g className="shot-label">
                <path
                  d={`M${-labelHalf}-15q${labelHalf}-4 ${labelHalf * 2} 0 4 12-1 25-${labelHalf} 4-${labelHalf * 2 - 2} 0-5-12-1-25z`}
                  fill="var(--color-card)"
                  stroke={shot.color}
                  strokeWidth="2.5"
                />
                <text
                  y="2"
                  textAnchor="middle"
                  fill={INK}
                  stroke="none"
                  fontSize="13"
                  fontWeight="900"
                >
                  {shot.label}
                </text>
              </g>
            </g>
          </g>
        )}
      </svg>

      {/* Bottom-left view mode toggles matching mockup */}
      <div className="flex items-center gap-1.5 border-t-2 border-ink bg-card p-2 sm:absolute sm:bottom-2.5 sm:left-2.5 sm:border-0 sm:bg-transparent sm:p-0">
        {VIEW_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setViewMode(m.id)}
            aria-pressed={viewMode === m.id}
            className={`rounded-doodle border-2 px-2 py-1 text-[11px] font-semibold transition ${
              viewMode === m.id
                ? 'border-ink bg-sun text-pen'
                : 'border-ink bg-card text-ink hover:bg-sun-soft'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>
    </div>
  );
}

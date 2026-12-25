/**
 * Hand-drawn SVG doodles. All are decorative (aria-hidden): any meaning they
 * carry is also present as text next to them.
 */

const INK = 'var(--color-ink)';
const CREAM = 'var(--doodle-white)';
const SKIN = '#f3a583';

const ICONS = {
  ball: (
    <>
      <circle cx="24" cy="24" r="19" fill="#ff8374" />
      <path d="M16 7q9 17 0 34M23 5q9 19 0 38" stroke="#fff" />
      <circle cx="24" cy="24" r="19" />
    </>
  ),
  bat: (
    <g transform="rotate(38 24 24)">
      <path d="M21 3q3-3 6 0v14h-6z" fill="#86c8fb" />
      <path d="M17 17q7-5 14 0l1 25q-8 7-16 0z" fill="#ffc93c" />
      <path d="M24 21v18" />
    </g>
  ),
  card: (
    <>
      <path d="M9 7q15-3 30 0 2 17 0 35-15 2-30 0-2-18 0-35z" fill="var(--doodle-white)" />
      <path d="M10 8q14-3 28 0l1 8q-15-2-30 0z" fill="#86c8fb" />
      <path d="M15 24h8M15 31h8M15 37h5M31 24h3M31 31h3M31 37h3" />
    </>
  ),
  trophy: (
    <>
      <path d="M12 10q-9-1-7 7 2 7 10 6M36 10q9-1 7 7-2 7-10 6" />
      <path d="M12 6h24q1 23-12 24Q11 29 12 6z" fill="#ffc93c" />
      <path d="M24 30v7M15 43q0-7 9-7t9 7z" fill="#ff8374" />
      <path d="M18 11q0 8 3 12" stroke="#fff" />
    </>
  ),
  chat: (
    <>
      <path d="M6 9q18-5 36 0 3 12 0 23-9 3-18 2l-9 9-1-10q-5 0-8-2-3-11 0-22z" fill="#3fd6b4" />
      <path d="M15 20h.1M24 20h.1M33 20h.1" strokeWidth="5" />
    </>
  ),
  spark: (
    <>
      <path d="M21 5q3 14 16 17-13 3-16 18-3-15-15-18Q18 19 21 5z" fill="#ffc93c" />
      <path d="M38 5v9M33.5 9.500h9M39 36v7M35.5 39.500h7" />
    </>
  ),
  target: (
    <>
      <circle cx="24" cy="24" r="19" fill="var(--doodle-white)" />
      <circle cx="24" cy="24" r="12" fill="#3fd6b4" />
      <circle cx="24" cy="24" r="4.5" fill="var(--doodle-white)" />
      <path d="M26 22L42 6M36 5l1 6 6 1" />
    </>
  ),
  flame: (
    <>
      <path d="M25 4q1 9 8 15 7 7 5 15-3 10-14 10T10 33q-1-7 5-13 1 5 5 6-2-13 5-22z" fill="#ff8374" />
      <path d="M25 27q6 5 4 10-2 4-6 4-5-1-5-6 1-4 7-8z" fill="#ffc93c" />
    </>
  ),
  podium: (
    <>
      <path d="M17 18q7-2 14 0v25H17z" fill="#ffc93c" />
      <path d="M4 28q7-2 13 0v15H4zM31 24q7-1 13 0v19H31z" fill="#86c8fb" />
      <path d="M24 3l2 4 5 1-4 3 1 4-4-2-4 2 1-4-4-3 5-1z" fill="#ff8374" />
      <path d="M22 26l2-2v10" />
    </>
  ),
  sun: (
    <>
      <circle cx="24" cy="24" r="10" fill="#ffc93c" />
      <path d="M24 3v5M24 40v5M3 24h5M40 24h5M9 9l4 4M35 35l4 4M39 9l-4 4M13 35l-4 4" />
    </>
  ),
  moon: (
    <>
      <path d="M28 5Q8 8 8 26q3 18 21 17 10-2 13-11-13 4-19-5-5-12 5-22z" fill="#ffc93c" />
      <path d="M36 8v8M32 12h8M41 21h.1" />
    </>
  ),
  globe: (
    <>
      <circle cx="24" cy="24" r="19" fill="#86c8fb" />
      <path d="M12 14q8-6 13 0 0 7-8 8-6-1-5-8zM27 27q9-3 11 2-2 8-9 9-5-4-2-11z" fill="#3fd6b4" />
    </>
  ),
  chart: (
    <>
      <path d="M12 28h7v13h-7zM22 17h7v24h-7zM32 23h7v18h-7z" fill="#86c8fb" />
      <path d="M6 5v37q18-1 37 0" />
    </>
  ),
  lock: (
    <>
      <path d="M15 22v-7q1-10 9-10t9 10v7" />
      <path d="M9 22q15-3 30 0 1 10 0 20-15 3-30 0-1-10 0-20z" fill="#ffc93c" />
      <path d="M24 30v6" strokeWidth="4" />
    </>
  ),
  mic: (
    <>
      <path d="M16 12q0-8 8-8t8 8v12q0 8-8 8t-8-8z" fill="#ff8374" />
      <path d="M16 14h7M16 20h7M9 22q0 17 15 17t15-17M24 39v6M16 45h16" />
    </>
  ),
  stumps: (
    <>
      <path d="M11 13q3-2 5 0v30h-5zM21.5 13q3-2 5 0v30h-5zM32 13q3-2 5 0v30h-5z" fill="#ffc93c" />
      <path d="M11 9q6-3 12 0M25 9q6-3 12 0M5 44q19-3 38 0" />
    </>
  ),
};

export function Doodle({ name, className = 'h-6 w-6' }) {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      className={`doodle doodle-wiggle inline-block shrink-0 ${className}`}
      fill="none"
      stroke={INK}
      strokeWidth="2.8"
    >
      {ICONS[name]}
    </svg>
  );
}

export function Cloud({ className = '' }) {
  return (
    <svg
      viewBox="0 0 120 64"
      aria-hidden="true"
      className={`doodle ${className}`}
      fill="var(--doodle-white)"
      stroke={INK}
      strokeWidth="2.5"
    >
      <path d="M22 56Q5 56 6 42q2-13 17-11Q27 8 50 8q18 1 23 17 9-5 17 1 7 5 5 13 18-1 18 10-1 8-13 8z" />
      <path d="M36 26q4-8 12-8M80 36q4-2 7 1" fill="none" />
    </svg>
  );
}

/** Stumps, a bouncing ball and a line of text, for loading and empty states. */
export function DoodleNote({ children, loading = false, name = 'stumps' }) {
  return (
    <div className="flex flex-col items-center gap-3 py-2 text-center">
      <div className="flex items-end gap-2 pt-7">
        <Doodle name={name} className="h-14 w-14" />
        {loading && (
          <span className="doodle-bounce">
            <Doodle name="ball" className="h-6 w-6" />
          </span>
        )}
      </div>
      <div>{children}</div>
    </div>
  );
}

/** A limb: a thick ink line with a slightly thinner coloured line on top. */
function Limb({ d, width, color }) {
  return (
    <>
      <path d={d} fill="none" stroke={INK} strokeWidth={width + 7} />
      <path d={d} fill="none" stroke={color} strokeWidth={width} />
    </>
  );
}

/** Pad drawn upright around the origin (knee at top), then placed over a shin. */
function Pad({ transform }) {
  return (
    <g transform={transform} fill={CREAM}>
      <path d="M-25-20Q-24-46 0-47 25-46 25-20L20 86Q0 95-19 86z" />
      <path d="M-9-43q-3 60 0 132M9-43q3 60 0 132" fill="none" />
      <path d="M-29-8q29-9 58 0 5 9 0 17-29 8-58 0-5-9 0-17z" />
      <path d="M-27 12q27 8 54 0 5 8-1 16-26 7-52 0-6-8-1-16z" />
    </g>
  );
}

function Shoe({ transform }) {
  return (
    <g transform={transform}>
      <path d="M-26-22Q-10-30 6-23 14-8 36-7 50-4 48 12h-76Q-32-6-26-22z" fill="#ff8374" />
      <path d="M-29 11h78q2 6-1 11h-76q-4-5-1-11z" fill={CREAM} />
      <path d="M-18 12v9M-6 12v9M6 12v9M18 12v9M30 12v9M41 12v9M6-13l10-6M13-6l10-5" fill="none" />
    </g>
  );
}

/** The hero: a batter launching one over the ropes, on a loop. */
export function BatterDoodle({ className = '' }) {
  return (
    <svg
      viewBox="0 -76 560 566"
      aria-hidden="true"
      className={`doodle ${className}`}
      fill="none"
      stroke={INK}
      strokeWidth="3.5"
    >
      {/* Sky blob and ground */}
      <path
        d="M54 270Q38 120 160 62q110-52 232-14 126 40 140 176 8 90-26 176H76q-18-60-22-130z"
        fill="var(--doodle-blob)"
        stroke="none"
      />
      <path d="M22 402q120-26 250-20 150-4 266 22 14 30-20 52-110 30-246 28-150 0-238-30-32-22-12-52z" fill="var(--doodle-grass)" />
      <path d="M150 428q120-12 262 0l18 26q-150 14-300 0z" fill="var(--doodle-pitch)" />
      <path d="M52 424l5-12 5 12M76 446l5-12 5 12M478 432l5-12 5 12M500 452l5-12 5 12" />

      {/* Stands and bunting behind the batter */}
      <path d="M66 330q36-10 62-8l-2 68q-34 2-54 8-5-34-6-68z" fill="var(--doodle-white)" />
      <path d="M68 350q30-7 60-7M70 372q28-7 57-7" />
      <path d="M84 341h.1M104 338h.1M118 354h.1M92 361h.1M108 380h.1M86 384h.1" strokeWidth="9" stroke="#ff8374" />
      <path d="M94 338h.1M116 335h.1M80 360h.1M106 357h.1M96 382h.1M120 377h.1" strokeWidth="9" stroke="#ffc93c" />

      {/* Stumps */}
      <g fill="#ffc93c">
        <path d="M112 330q5-3 9 0v106h-9zM132 330q5-3 9 0v108h-9zM152 330q5-3 9 0v106h-9z" />
        <path d="M112 324q11-5 23 0M138 324q11-5 23 0" />
      </g>

      {/* Back leg */}
      <Limb d="M234 292Q214 330 196 352L176 420" width={40} color="#3fd6b4" />
      <Shoe transform="translate(172 432) scale(.92)" />
      <Pad transform="translate(192 352) rotate(16) scale(.88)" />

      {/* Front leg */}
      <Limb d="M262 292Q300 312 332 330L352 416" width={42} color="#3fd6b4" />
      <Shoe transform="translate(360 434)" />
      <Pad transform="translate(332 334) rotate(-13) scale(.95)" />

      {/* Shirt */}
      <path
        d="M212 176q34-20 74 0 10 26 6 62l2 62q-42 16-88 2 2-32 0-62-6-36 6-64z"
        fill="#ffc93c"
      />
      <path d="M208 291q42 10 86 0" />
      <path d="M214 226q8 5 12 14" />
      <text
        x="238"
        y="281"
        textAnchor="middle"
        fontSize="40"
        fontWeight="900"
        fontFamily="Londrina Solid, sans-serif"
        fill="#2a2b45"
        stroke="none"
      >
        7
      </text>

      {/* Head */}
      <g className="batter-head">
        <Limb d="M250 168v-22" width={22} color={SKIN} />
        <path d="M218 112q0 46 36 48 34-2 34-48z" fill={SKIN} />
        <path d="M262 122h.1M280 122h.1" strokeWidth="7" />
        <path d="M272 126q7 5 0 9M258 145q10 7 20-1" />
        <path d="M208 116Q202 62 250 60q42 0 44 46 22 0 26 10-48 8-100 1-1 20 8 28-16-2-20-29z" fill="#3fd6b4" />
        <path d="M232 70q18 14 18 44M222 78q-8 12-6 26" />
        <path d="M300 118q4 26-14 42-22 8-42-6M300 134q-30 6-56 2M294 150q-24 6-48 0M268 119q-4 22 0 42" strokeWidth="2.6" />
      </g>

      {/* Swoosh, arms and bat */}
      <g stroke="#fff" strokeWidth="9">
        <path className="batter-swoosh" pathLength="1" d="M196 34Q330-36 420 26" />
        <path className="batter-swoosh" pathLength="1" d="M238 50Q330 4 392 40" strokeWidth="6" />
      </g>
      <g className="batter-swing">
        <Limb d="M228 196Q276 238 316 218L350 164" width={24} color={SKIN} />
        <g transform="translate(356 152) rotate(42)">
          <path d="M-7-62q7-5 14 0v92q-7 5-14 0z" fill="#86c8fb" />
          <path d="M-20-58Q0-72 20-58l4 112Q0 70-24 54z" transform="translate(0 -122)" fill="#ffb52e" />
          <path d="M0-166v78" />
          <path d="M-18-13q18-8 36 0 5 9 0 17-18 7-36 0-5-8 0-17zM-17 8q17 7 34 0 5 8 0 16-17 7-34 0-5-8 0-16z" fill={CREAM} />
          <path d="M-6-15v20M6-15v20M-6 12v14M6 12v14" />
        </g>
        <Limb d="M272 192Q306 206 326 192L346 160" width={24} color={SKIN} />
        <path d="M262 170q34-2 48 22 2 20-14 32-26 2-42-20z" fill="#ffc93c" />
        <path d="M332 158q14-6 28 6 2 12-8 18-16-2-24-12-2-8 4-12z" fill={CREAM} />
      </g>

      {/* Ball */}
      <g className="batter-ball">
        <path d="M452 58l-20 14M458 74l-16 14" stroke="#fff" strokeWidth="5" />
        <circle cx="482" cy="46" r="17" fill="#ff8374" />
        <path d="M475 31q8 15 0 30M484 30q8 16 0 32" stroke="#fff" strokeWidth="2.6" />
        <circle cx="482" cy="46" r="17" />
      </g>

      {/* Dust and confetti */}
      <path d="M392 452q8-16 20-10 4-16 18-8 14-6 14 8 14 0 12 12z" fill="var(--doodle-white)" />
      <g strokeWidth="4">
        <path d="M92 150q8-12 16 0t16 0" stroke="#ff8374" />
        <path d="M458 156q7-10 14 0t14 0" stroke="#08a58a" />
        <path d="M128 112l8 8m0-8l-8 8M436 118l8 8m0-8l-8 8" stroke="#fff" />
        <path d="M168 88l3 8 9 1-7 6 2 9-7-5-8 5 2-9-6-6 8-1z" fill="#ffc93c" stroke={INK} strokeWidth="2.6" />
      </g>
    </svg>
  );
}

/** Page footer: the outfield, with a ball that never quite reaches the rope. */
export function GroundStrip() {
  return (
    <svg
      viewBox="0 0 1360 120"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      className="doodle block h-24 w-full sm:h-28"
      fill="none"
      stroke={INK}
      strokeWidth="2.8"
    >
      <path d="M-20 66Q200 34 420 58t460-4 500 8v80H-20z" fill="var(--doodle-grass)" />
      <path d="M-20 98q340-24 700-6t700-6" stroke="#fff" strokeWidth="4" strokeDasharray="2 14" />
      <g fill="#ffc93c">
        <path d="M604 24q4-2 8 0v64h-8zM622 24q4-2 8 0v65h-8zM640 24q4-2 8 0v64h-8z" />
        <path d="M604 18q10-4 20 0M628 18q10-4 20 0" />
      </g>
      <g className="doodle-roll">
        <circle cx="690" cy="80" r="11" fill="#ff8374" />
        <path d="M686 70q5 10 0 20M692 69q5 11 0 22" stroke="#fff" strokeWidth="2" />
      </g>
      <path d="M520 84l4-10 4 10M548 96l4-10 4 10M930 80l4-10 4 10M250 84l4-10 4 10M1130 88l4-10 4 10" />
      <g transform="translate(470 46)">
        <path d="M0 40V-14" />
        <path d="M1-14q16-8 32 0-4 9 0 18-16-7-32 0z" fill="#ff8374" />
      </g>
      <g transform="translate(880 40)">
        <path d="M0 40V-14" />
        <path d="M1-14q16-8 32 0-4 9 0 18-16-7-32 0z" fill="#86c8fb" />
      </g>
    </svg>
  );
}

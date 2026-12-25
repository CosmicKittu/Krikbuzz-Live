/**
 * Hand-drawn SVG doodles. All are decorative (aria-hidden): any meaning they
 * carry is also present as text next to them.
 */

const LINE = 'var(--doodle-line)';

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
      <path d="M9 7q15-3 30 0 2 17 0 35-15 2-30 0-2-18 0-35z" fill="var(--doodle-icon-paper)" />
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
      <circle cx="24" cy="24" r="19" fill="var(--doodle-icon-paper)" />
      <circle cx="24" cy="24" r="12" fill="#3fd6b4" />
      <circle cx="24" cy="24" r="4.5" fill="var(--doodle-icon-paper)" />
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
      stroke="var(--doodle-icon-line)"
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
      fill="var(--doodle-cloud)"
      stroke={LINE}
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

/** Page footer: the outfield, with a ball that never quite reaches the rope. */
export function GroundStrip() {
  return (
    <svg
      viewBox="0 0 1360 120"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      className="doodle block h-24 w-full sm:h-28"
      fill="none"
      stroke={LINE}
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
        <path d="M0 40V-14" stroke="var(--doodle-pole)" />
        <path d="M1-14q16-8 32 0-4 9 0 18-16-7-32 0z" fill="#ff8374" />
      </g>
      <g transform="translate(880 40)">
        <path d="M0 40V-14" stroke="var(--doodle-pole)" />
        <path d="M1-14q16-8 32 0-4 9 0 18-16-7-32 0z" fill="#86c8fb" />
      </g>
    </svg>
  );
}

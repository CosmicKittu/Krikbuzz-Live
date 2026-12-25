import { useEffect, useRef } from 'react';

/*
 * A batter hitting a six, on a loop. The figure is a small jointed skeleton:
 * KEYS places the hips, shoulders, hands, bat and feet at key moments, frameAt()
 * blends between them, and elbows and knees are solved so limbs always connect.
 */

const LINE = 'var(--doodle-line)';
const WHITE = 'var(--doodle-white)';
const SKIN = '#f3a583';

const LOOP = 5.4;
const CONTACT = 1.5;
/** Follow-through with the ball in the air: shown when motion is reduced. */
const STILL_FRAME = 1.98;

const linear = (u) => u;
const easeIn = (u) => u * u;
const easeOut = (u) => 1 - (1 - u) ** 3;
const easeInOut = (u) => (u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2);

// Bat angle: 0 points the blade up; it swings back -> down -> forward -> up.
const KEYS = [
  { t: 0, hip: [236, 294], neck: [244, 188], hands: [194, 200], bat: -28, front: [316, 420], back: [178, 420], heel: 0, head: 0 },
  { t: 0.8, ease: easeInOut, hip: [235, 296], neck: [243, 191], hands: [192, 204], bat: -24, front: [316, 420], back: [178, 420], heel: 0, head: 1 },
  { t: 1.08, ease: easeInOut, hip: [230, 293], neck: [240, 187], hands: [182, 186], bat: -12, front: [334, 402], back: [178, 420], heel: 0, head: 2 },
  { t: 1.3, ease: easeInOut, hip: [246, 298], neck: [252, 192], hands: [186, 192], bat: -36, front: [360, 420], back: [178, 420], heel: 0, head: 5 },
  { t: 1.42, ease: easeIn, hip: [256, 298], neck: [258, 192], hands: [238, 262], bat: -140, front: [360, 420], back: [180, 419], heel: 6, head: 7 },
  { t: CONTACT, ease: linear, hip: [262, 296], neck: [262, 190], hands: [318, 240], bat: -235, front: [360, 420], back: [184, 417], heel: 14, head: 6 },
  { t: 1.6, ease: linear, hip: [266, 294], neck: [264, 186], hands: [340, 164], bat: -302, front: [360, 420], back: [190, 414], heel: 22, head: -2 },
  { t: 1.86, ease: easeOut, hip: [268, 292], neck: [262, 182], hands: [318, 116], bat: -350, front: [360, 420], back: [194, 412], heel: 28, head: -13 },
  { t: 2.2, ease: easeInOut, hip: [268, 293], neck: [262, 183], hands: [322, 120], bat: -338, front: [360, 420], back: [194, 412], heel: 28, head: -13 },
  { t: 3.9, ease: easeInOut, hip: [267, 294], neck: [261, 184], hands: [321, 123], bat: -335, front: [360, 420], back: [193, 413], heel: 26, head: -10 },
  { t: 4.4, ease: easeInOut, hip: [252, 292], neck: [252, 184], hands: [250, 98], bat: -368, front: [340, 408], back: [182, 420], heel: 4, head: -3 },
  { t: 4.9, ease: easeInOut, hip: [236, 294], neck: [244, 188], hands: [194, 200], bat: -388, front: [316, 420], back: [178, 420], heel: 0, head: 0 },
  { t: LOOP, ease: linear, hip: [236, 294], neck: [244, 188], hands: [194, 200], bat: -388, front: [316, 420], back: [178, 420], heel: 0, head: 0 },
];

const mix = (a, b, u) => a + (b - a) * u;
const mixPoint = (a, b, u) => [mix(a[0], b[0], u), mix(a[1], b[1], u)];
/** 0 before `from`, 1 after `to`, a ramp between. */
const ramp = (t, from, to) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const n = (v) => v.toFixed(1);
const pt = (p) => `${n(p[0])} ${n(p[1])}`;

function frameAt(t) {
  const i = Math.max(1, KEYS.findIndex((k) => k.t >= t));
  const a = KEYS[i - 1];
  const b = KEYS[i];
  const u = b.ease((t - a.t) / (b.t - a.t));
  return {
    hip: mixPoint(a.hip, b.hip, u),
    neck: mixPoint(a.neck, b.neck, u),
    hands: mixPoint(a.hands, b.hands, u),
    front: mixPoint(a.front, b.front, u),
    back: mixPoint(a.back, b.back, u),
    bat: mix(a.bat, b.bat, u),
    heel: mix(a.heel, b.heel, u),
    head: mix(a.head, b.head, u),
  };
}

/** Middle joint of a two-part limb. `side` picks which way it bends. */
function joint(from, to, upper, lower, side) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const reach = Math.hypot(dx, dy) || 1;
  const d = Math.min(reach, upper + lower - 0.5);
  const along = (upper ** 2 - lower ** 2 + d ** 2) / (2 * d);
  const off = Math.sqrt(Math.max(0, upper ** 2 - along ** 2)) * side;
  return [
    from[0] + (dx * along - dy * off) / reach,
    from[1] + (dy * along + dx * off) / reach,
  ];
}

/** A point `distance` along the bat from the hands. */
function alongBat(frame, distance) {
  const r = (frame.bat * Math.PI) / 180;
  return [
    frame.hands[0] + Math.sin(r) * distance,
    frame.hands[1] - Math.cos(r) * distance,
  ];
}

const HIT_FROM = [428, 306];
const HIT_VIA = [482, 30];
const HIT_TO = [690, -150];
const HIT_PATH = `M${HIT_FROM.join(' ')}Q${HIT_VIA.join(' ')} ${HIT_TO.join(' ')}`;

function ballAt(t) {
  if (t < 0.7) return null;
  if (t < 1.2) {
    // Delivery, dropping on to the pitch
    const u = (t - 0.7) / 0.5;
    return { p: [mix(700, 482, u), mix(196, 418, u ** 1.7)], scale: 1 };
  }
  if (t < CONTACT) {
    const u = (t - 1.2) / (CONTACT - 1.2);
    return { p: [mix(482, HIT_FROM[0], u), mix(418, HIT_FROM[1], easeOut(u))], scale: 1 };
  }
  const u = flightAt(t);
  if (u >= 1) return null;
  const q = mixPoint(mixPoint(HIT_FROM, HIT_VIA, u), mixPoint(HIT_VIA, HIT_TO, u), u);
  return { p: q, scale: mix(1.1, 0.7, u) };
}

const flightAt = (t) => ramp(t, CONTACT, 2.5) ** 0.85;

const CROWD = Array.from({ length: 21 }, (_, i) => ({
  x: 418 + (i % 7) * 17 + (Math.floor(i / 7) % 2) * 6,
  y: 344 + Math.floor(i / 7) * 19,
  color: ['#ff8374', '#ffc93c', '#3fd6b4', '#86c8fb'][(i * 3 + Math.floor(i / 7)) % 4],
}));

const CONFETTI = Array.from({ length: 26 }, (_, i) => ({
  x: 24 + ((i * 139) % 510),
  y: -60 + ((i * 53) % 130),
  fall: 150 + ((i * 37) % 120),
  spin: (i % 2 ? 1 : -1) * (120 + ((i * 29) % 160)),
  color: ['#ff8374', '#ffc93c', '#3fd6b4', '#86c8fb'][i % 4],
  curl: i % 3 === 0,
}));

/** Outlined tube: an ink line with a coloured line on top. Both share `d`. */
function Tube({ refs, name, width, color }) {
  return (
    <>
      <path ref={refs(`${name}Line`)} stroke={LINE} strokeWidth={width + 7} />
      <path ref={refs(name)} stroke={color} strokeWidth={width} />
    </>
  );
}

function Leg({ refs, name, scale }) {
  return (
    <>
      <Tube refs={refs} name={`${name}Leg`} width={38} color="#3fd6b4" />
      <g ref={refs(`${name}Shoe`)}>
        <path d="M-24-22Q-8-30 8-22 16-7 38-6 50-3 48 12h-74Q-30-6-24-22z" fill="#ff8374" />
        <path d="M-27 11h76q2 6-1 11h-74q-4-5-1-11z" fill={WHITE} />
        <path d="M8-13l10-6M15-6l10-5" />
      </g>
      <g ref={refs(`${name}Pad`)}>
        <g transform={`scale(${scale})`} fill={WHITE}>
          <path d="M-24-20Q-23-45 0-46 24-45 24-20L20 82Q0 91-19 82z" />
          <path d="M-8-42q-3 60 0 127M9-42q3 60 0 127" fill="none" strokeWidth="2.6" />
          <path d="M-28-4q28-9 56 0 5 9 0 17-28 8-56 0-5-9 0-17z" />
        </g>
      </g>
    </>
  );
}

function paint(el, t) {
  const f = frameAt(t);
  const set = (name, attrs) => {
    for (const [key, value] of Object.entries(attrs)) el[name].setAttribute(key, value);
  };
  const tube = (name, d) => {
    set(name, { d });
    set(`${name}Line`, { d });
  };

  // Legs
  for (const [name, hipOffset, foot, upper, lower] of [
    ['back', -15, f.back, 74, 76],
    ['front', 16, f.front, 82, 80],
  ]) {
    const top = [f.hip[0] + hipOffset, f.hip[1]];
    const knee = joint(top, foot, upper, lower, -1);
    const shin = (Math.atan2(foot[1] - knee[1], foot[0] - knee[0]) * 180) / Math.PI - 90;
    tube(`${name}Leg`, `M${pt(top)}L${pt(knee)} ${pt(foot)}`);
    set(`${name}Pad`, { transform: `translate(${pt(knee)}) rotate(${n(shin)})` });
    set(`${name}Shoe`, {
      transform: `translate(${pt([foot[0] - 2, foot[1] + 12])}) rotate(${name === 'back' ? n(f.heel) : 0} 30 20)`,
    });
  }

  // Body
  const [hx, hy] = f.hip;
  const [sx, sy] = f.neck;
  set('shirt', {
    d: `M${n(sx - 34)} ${n(sy)}Q${n(sx - 26)} ${n(sy - 16)} ${n(sx)} ${n(sy - 17)} ${n(sx + 28)} ${n(sy - 16)} ${n(sx + 36)} ${n(sy)}Q${n(mix(sx, hx, 0.5) + 44)} ${n(mix(sy, hy, 0.5))} ${n(hx + 38)} ${n(hy + 4)}Q${n(hx)} ${n(hy + 17)} ${n(hx - 37)} ${n(hy + 4)}Q${n(mix(sx, hx, 0.5) - 36)} ${n(mix(sy, hy, 0.5))} ${n(sx - 34)} ${n(sy)}z`,
  });
  set('hem', { d: `M${n(hx - 37)} ${n(hy - 8)}q37 13 75 0` });
  const lean = (Math.atan2(sx - hx, hy - sy) * 180) / Math.PI;
  set('number', { transform: `translate(${pt([mix(sx, hx, 0.62), mix(sy, hy, 0.62)])}) rotate(${n(lean)})` });
  set('head', { transform: `translate(${n(sx)} ${n(sy - 14)}) rotate(${n(f.head)})` });

  // Arms: the back hand sits lower on the handle, nearer the blade
  const backShoulder = [sx - 20, sy + 6];
  const frontShoulder = [sx + 18, sy + 7];
  const backHand = alongBat(f, 13);
  const frontHand = alongBat(f, -11);
  const backElbow = joint(backShoulder, backHand, 54, 54, 1);
  const frontElbow = joint(frontShoulder, frontHand, 54, 54, f.hands[0] < sx ? -1 : 1);
  tube('backArm', `M${pt(backShoulder)}L${pt(backElbow)} ${pt(backHand)}`);
  tube('frontArm', `M${pt(frontShoulder)}L${pt(frontElbow)} ${pt(frontHand)}`);
  tube('backSleeve', `M${pt(backShoulder)}L${pt(mixPoint(backShoulder, backElbow, 0.52))}`);
  tube('frontSleeve', `M${pt(frontShoulder)}L${pt(mixPoint(frontShoulder, frontElbow, 0.52))}`);
  const batTransform = `translate(${pt(f.hands)}) rotate(${n(f.bat)})`;
  set('bat', { transform: batTransform });
  set('gloves', { transform: batTransform });

  // Swing smear: the area the blade swept in the last few hundredths of a second
  if (t > 1.34 && t < 1.95) {
    const trail = Array.from({ length: 12 }, (_, i) => frameAt(Math.max(1.3, t - i * 0.011)));
    const outer = trail.map((x) => pt(alongBat(x, 168)));
    const inner = trail.map((x, i) => pt(alongBat(x, 70 + i * 7))).reverse();
    set('smear', { d: `M${outer.join('L')}L${inner.join('L')}z`, opacity: 0.75 });
  } else {
    set('smear', { opacity: 0 });
  }

  // Ball and its trail
  const ball = ballAt(t);
  set('ball', ball
    ? { opacity: 1, transform: `translate(${pt(ball.p)}) scale(${n(ball.scale)}) rotate(${n(t * 700)})` }
    : { opacity: 0 });
  const flown = flightAt(t);
  set('trail', {
    'stroke-dashoffset': (1 - Math.max(0, flown - 0.03)).toFixed(3),
    opacity: t < CONTACT ? 0 : n(1 - ramp(t, 2.6, 3.3)),
  });

  // Impact star, dust from the front foot, crowd, sign and confetti
  const hit = ramp(t, CONTACT, 1.76);
  set('impact', {
    transform: `translate(${HIT_FROM.join(' ')}) scale(${n(0.5 + easeOut(hit) * 0.8)})`,
    opacity: t >= CONTACT && hit < 1 ? n(1 - hit ** 3) : 0,
  });
  const dust = ramp(t, 1.28, 1.95);
  set('dust', {
    transform: `translate(${n(404 + dust * 18)} 440) scale(${n(0.4 + easeOut(dust) * 0.8)})`,
    opacity: dust > 0 && dust < 1 ? n(1 - dust ** 2) : 0,
  });
  const cheering = ramp(t, 1.75, 1.95) * (1 - ramp(t, 3.7, 4.1));
  el.crowd.forEach((node, i) => {
    node.setAttribute('cy', n(CROWD[i].y - Math.abs(Math.sin(t * 8 + i * 1.3)) * 9 * cheering));
  });
  const pop = ramp(t, 1.72, 2);
  const signScale = t < 1.72 ? 0 : (1 + Math.sin(pop * Math.PI) * 0.25) * easeOut(pop) * (1 - easeIn(ramp(t, 3.8, 4.05)));
  set('sign', {
    transform: `translate(112 62) rotate(${n(-9 + Math.sin(t * 5) * 2.5)}) scale(${signScale.toFixed(3)})`,
  });
  const fall = ramp(t, 1.75, 4.1);
  el.confetti.forEach((node, i) => {
    const c = CONFETTI[i];
    node.setAttribute(
      'transform',
      `translate(${n(c.x + Math.sin(fall * 7 + i) * 9)} ${n(c.y + fall * c.fall)}) rotate(${n(fall * c.spin)})`
    );
    node.setAttribute('opacity', fall > 0 && fall < 1 ? n(Math.min(1, fall * 12, (1 - fall) * 4)) : 0);
  });
}

export default function BatterDoodle({ className = '' }) {
  const svgRef = useRef(null);
  const elements = useRef({ crowd: [], confetti: [] });
  const refs = (name) => (node) => {
    elements.current[name] = node;
  };

  useEffect(() => {
    const el = elements.current;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let raf = 0;
    let visible = true;
    let clock = 0;
    let last = null;

    function tick(now) {
      if (last !== null) clock = (clock + Math.min(0.1, (now - last) / 1000)) % LOOP;
      last = now;
      paint(el, clock);
      raf = requestAnimationFrame(tick);
    }

    // Run only while on screen, and not at all when the fan prefers less motion.
    function sync() {
      cancelAnimationFrame(raf);
      last = null;
      if (reduced.matches) paint(el, STILL_FRAME);
      else if (visible) raf = requestAnimationFrame(tick);
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(svgRef.current);
    reduced.addEventListener('change', sync);
    paint(el, reduced.matches ? STILL_FRAME : 0);
    sync();

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      reduced.removeEventListener('change', sync);
    };
  }, []);

  return (
    <svg
      ref={svgRef}
      viewBox="0 -76 560 566"
      aria-hidden="true"
      className={`doodle ${className}`}
      fill="none"
      stroke={LINE}
      strokeWidth="3.5"
    >
      {/* Sky */}
      <path
        d="M54 270Q38 120 160 62q110-52 232-14 126 40 140 176 8 90-26 176H76q-18-60-22-130z"
        fill="var(--doodle-blob)"
        stroke="none"
      />
      <g className="hidden dark:block" stroke="none" fill="#ffe9a8">
        <path d="M452 92q-30 4-28 32 5 24 34 22-19-9-19-27 1-17 13-27z" />
        <path d="M96 196l3 8 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1zM498 214l2 6 7 1-5 4 1 7-5-4-6 4 1-7-5-4 7-1z" />
      </g>

      {/* Stand and crowd at long-on */}
      <path d="M404 412l4-88q62-14 126 0l5 88z" fill="var(--doodle-stand)" />
      <path d="M407 352q64-11 129 0M406 372q65-10 131 0" strokeWidth="2.4" opacity="0.5" />
      {CROWD.map((c, i) => (
        <circle
          key={i}
          ref={(node) => {
            if (node) elements.current.crowd[i] = node;
          }}
          cx={c.x}
          cy={c.y}
          r="6"
          fill={c.color}
          strokeWidth="2.2"
        />
      ))}

      {/* Ground and pitch */}
      <path
        d="M22 402q120-26 250-20 150-4 266 22 14 30-20 52-110 30-246 28-150 0-238-30-32-22-12-52z"
        fill="var(--doodle-grass)"
      />
      <path d="M96 432q170-14 390 0l22 24q-210 14-434 0z" fill="var(--doodle-pitch)" strokeWidth="2.6" />
      <path d="M138 434l-8 26M404 434l10 26" stroke="#fff" />

      {/* Stumps */}
      <g fill="#ffc93c">
        <path d="M44 336q5-3 9 0v104h-9zM63 336q5-3 9 0v106h-9zM82 336q5-3 9 0v104h-9z" />
        <path d="M44 330q11-5 22 0M69 330q11-5 22 0" />
      </g>

      <path
        ref={refs('trail')}
        d={HIT_PATH}
        pathLength="1"
        strokeDasharray="1"
        stroke="#ffb52e"
        strokeWidth="8"
      />

      <path ref={refs('smear')} fill="#fff" stroke="none" opacity="0" />

      {/* Batter, back to front */}
      <Tube refs={refs} name="backArm" width={21} color={SKIN} />
      <Tube refs={refs} name="backSleeve" width={33} color="#ffc93c" />
      <Leg refs={refs} name="back" scale={0.86} />
      <Leg refs={refs} name="front" scale={0.94} />
      <path ref={refs('shirt')} fill="#ffc93c" />
      <path ref={refs('hem')} strokeWidth="2.8" />
      <g ref={refs('number')}>
        <text
          y="16"
          textAnchor="middle"
          fontSize="44"
          fontWeight="900"
          fontFamily="Londrina Solid, sans-serif"
          fill="#2a2b45"
          stroke="none"
        >
          7
        </text>
      </g>

      {/* Head: origin at the base of the neck */}
      <g ref={refs('head')}>
        <path d="M-11 8v-26h24v26q-12 8-24 0z" fill={SKIN} />
        <path d="M-32-62q-2 46 30 50 36 0 37-32v-20z" fill={SKIN} />
        <path d="M13-49v5M28-49v5" strokeWidth="5.5" />
        <path d="M22-40q8 5 0 9M6-25q9 8 20 1" strokeWidth="3" />
        <path
          d="M-44-56Q-52-112-2-114 42-114 46-68q18 0 24 9-34 7-88 2-1 20 6 31-26-4-32-30z"
          fill="#3fd6b4"
        />
        <path d="M-18-105q17 13 17 44" strokeWidth="2.8" />
        <path d="M56-57q4 34-18 47-20 6-42-2M52-37q-14 5-30 4M46-20q-16 5-34 1" strokeWidth="2.8" />
      </g>

      <g ref={refs('bat')}>
        <path d="M-6-56h12v72q-6 5-12 0z" fill="#86c8fb" />
        <path d="M-7-62Q-18-58-20-46l-2 106Q0 74 22 60L20-46Q18-58 7-62z" transform="translate(0 -110)" fill="#ffb52e" />
        <path d="M0-152v84" strokeWidth="2.8" />
      </g>
      <Tube refs={refs} name="frontArm" width={22} color={SKIN} />
      <Tube refs={refs} name="frontSleeve" width={35} color="#ffc93c" />
      <g ref={refs('gloves')} fill={WHITE}>
        <path d="M-17-24q17-7 34 0 5 9 0 18-17 7-34 0-5-9 0-18z" />
        <path d="M-17 1q17-7 34 0 5 9 0 18-17 7-34 0-5-9 0-18z" />
        <path d="M-6-25v18M6-25v18M-6 0v18M6 0v18" strokeWidth="2.6" />
      </g>

      {/* Effects */}
      <path
        ref={refs('dust')}
        d="M-34 12Q-32-6-16-4-10-20 6-12 22-18 24-2q14 0 12 14z"
        fill={WHITE}
        strokeWidth="2.8"
        opacity="0"
      />
      <path
        ref={refs('impact')}
        d="M0-52L11-19 42-32 25-3 54 14 21 18 22 50 0 27-22 50-20 18-54 14-26-3-42-32-11-19z"
        fill="#fff3a8"
        opacity="0"
      />
      <g ref={refs('ball')} opacity="0">
        <circle r="15" fill="#ff8374" />
        <path d="M-5-13q8 13 0 26M4-14q8 14 0 28" stroke="#fff" strokeWidth="2.4" />
        <circle r="15" />
      </g>
      {CONFETTI.map((c, i) => (
        <path
          key={i}
          ref={(node) => {
            if (node) elements.current.confetti[i] = node;
          }}
          d={c.curl ? 'M-9 0q4-7 9 0t9 0' : 'M0-6v12'}
          stroke={c.color}
          strokeWidth="6"
          opacity="0"
        />
      ))}
      <g ref={refs('sign')} transform="scale(0)">
        <path
          d="M0-76L17-49 48-66 47-36 82-36 64-9 92 10 60 21 68 50 36 43 24 72 0 50-24 72-36 43-68 50-60 21-92 10-64-9-82-36-47-36-48-66-17-49z"
          fill="#ff8374"
        />
        <text
          y="19"
          textAnchor="middle"
          fontSize="58"
          fontWeight="900"
          fontFamily="Londrina Solid, sans-serif"
          fill="#fff"
          stroke="#2a2b45"
          strokeWidth="6"
          paintOrder="stroke"
        >
          SIX!
        </text>
      </g>
    </svg>
  );
}

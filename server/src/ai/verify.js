/**
 * Deterministic verification guards so the AI never invents numbers or player names.
 */

export function extractNumbers(text) {
  if (!text || typeof text !== 'string') return [];
  const matches = text.match(/\d+(?:\.\d+)?/g);
  return matches ?? [];
}

function normalizeNumberVariants(raw) {
  const variants = new Set();
  const str = String(raw).trim();
  if (!str) return variants;
  variants.add(str);

  const num = Number(str);
  if (Number.isFinite(num)) {
    variants.add(String(num));
    variants.add(num.toFixed(1));
    variants.add(num.toFixed(2));
    if (Number.isInteger(num)) {
      variants.add(String(Math.trunc(num)));
    }
  }
  return variants;
}

/**
 * Build a normalized set of allowed numeric strings from structured ground-truth data.
 */
export function buildAllowedNumberSet(values) {
  const allowed = new Set();
  for (const val of values) {
    if (val === null || val === undefined) continue;
    if (typeof val === 'number' && Number.isFinite(val)) {
      for (const v of normalizeNumberVariants(val)) allowed.add(v);
    } else if (typeof val === 'string') {
      for (const token of extractNumbers(val)) {
        for (const v of normalizeNumberVariants(token)) allowed.add(v);
      }
      // If cricket overs like "4.3", also allow the integer components 4 and 3
      if (/^\d+\.\d+$/.test(val.trim())) {
        const [whole, part] = val.trim().split('.');
        allowed.add(whole);
        allowed.add(part);
      }
    }
  }
  return allowed;
}

/**
 * Returns true iff EVERY number present in `text` exists in `allowedValues`.
 */
export function verifyNumbersAgainstAllowed(text, allowedValues) {
  const found = extractNumbers(text);
  if (found.length === 0) return true;
  const allowedSet = allowedValues instanceof Set ? allowedValues : buildAllowedNumberSet(allowedValues);

  for (const token of found) {
    const num = Number(token);
    const ok =
      allowedSet.has(token) ||
      (Number.isFinite(num) &&
        (allowedSet.has(String(num)) ||
          allowedSet.has(num.toFixed(2)) ||
          allowedSet.has(num.toFixed(1))));
    if (!ok) {
      return false;
    }
  }
  return true;
}

/**
 * Collect every numeric value inside a plain JSON-like object recursively.
 */
export function collectValuesForNumberCheck(obj, out = []) {
  if (obj === null || obj === undefined) return out;
  if (typeof obj === 'number' || typeof obj === 'string') {
    out.push(obj);
    return out;
  }
  if (Array.isArray(obj)) {
    for (const item of obj) collectValuesForNumberCheck(item, out);
    return out;
  }
  if (typeof obj === 'object') {
    for (const val of Object.values(obj)) collectValuesForNumberCheck(val, out);
  }
  return out;
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Ensure commentary does not mention any player name that is NOT involved in this ball.
 */
export function verifyBallPlayerNames(text, ball, allPlayers = []) {
  if (!text || typeof text !== 'string') return false;
  const allowedNames = new Set(
    [
      ball.striker,
      ball.nonStriker,
      ball.bowler,
      ball.wicket?.playerOut,
      ball.wicket?.fielder,
    ]
      .filter(Boolean)
      .map((n) => n.toLowerCase())
  );

  // Also collect surnames of allowed players so e.g. "Sharma" isn't falsely flagged when R. Sharma is striker
  const allowedLastNames = new Set();
  for (const name of allowedNames) {
    const parts = name.split(/\s+/);
    const last = parts[parts.length - 1];
    if (last && last.length >= 3) allowedLastNames.add(last);
  }

  const lowerText = text.toLowerCase();
  for (const player of allPlayers) {
    if (!player) continue;
    const lowerPlayer = player.toLowerCase();
    if (allowedNames.has(lowerPlayer)) continue;

    // Full name check
    if (new RegExp(`\\b${escapeRegex(lowerPlayer)}\\b`, 'i').test(lowerText)) {
      return false;
    }

    // Distinct surname check (only if not shared with an active player on this ball)
    const parts = lowerPlayer.split(/\s+/);
    const surname = parts[parts.length - 1];
    if (
      surname &&
      surname.length >= 4 &&
      !allowedLastNames.has(surname) &&
      new RegExp(`\\b${escapeRegex(surname)}\\b`, 'i').test(lowerText)
    ) {
      return false;
    }
  }

  return true;
}

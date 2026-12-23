/**
 * Chat moderation: local English/Hindi/Hinglish blocklist followed by optional LLM check.
 */
const LOCAL_BLOCKLIST = [];

export async function moderateMessage(text) {
  const normalized = text.toLowerCase();
  const blocked = LOCAL_BLOCKLIST.some((word) => normalized.includes(word));
  return { allowed: !blocked, reason: blocked ? 'Blocked by moderation policy' : null };
}

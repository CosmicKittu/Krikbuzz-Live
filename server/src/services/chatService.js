import mongoose from 'mongoose';
import { ChatMessage } from '../models/ChatMessage.js';
import { moderateMessage } from '../ai/moderation.js';
import { AppError } from '../errors.js';
import { getMatchOrThrow } from './matchService.js';

const CHAT_WINDOW_MS = 10_000;
const CHAT_MAX_PER_WINDOW = 5;
const LATEST_CHAT_LIMIT = 50;

/** @type {Map<string, number[]>} */
const userTimestamps = new Map();

export function resetChatRateLimits() {
  userTimestamps.clear();
}

function checkAndRecordChatRateLimit(userId, now = Date.now()) {
  const key = String(userId);
  const cutoff = now - CHAT_WINDOW_MS;
  const recent = (userTimestamps.get(key) ?? []).filter((ts) => ts > cutoff);

  if (recent.length >= CHAT_MAX_PER_WINDOW) {
    userTimestamps.set(key, recent);
    throw new AppError(
      429,
      'CHAT_RATE_LIMITED',
      'You are sending messages too fast. Limit is 5 messages per 10 seconds.'
    );
  }

  // Record before moderation so blocked messages also count toward the sliding window
  recent.push(now);
  userTimestamps.set(key, recent);
}

export async function getRecentChat(matchId) {
  await getMatchOrThrow(matchId);
  const docs = await ChatMessage.find({ matchId })
    .sort({ createdAt: -1 })
    .limit(LATEST_CHAT_LIMIT)
    .lean();

  const messages = docs.reverse().map((doc) => ({
    id: String(doc._id),
    name: doc.name,
    text: doc.text,
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : doc.createdAt,
  }));

  return { messages };
}

/**
 * Order of checks (agent.md §9):
 * auth (route) -> validation (1..300 after trim) -> rate limit (429) -> moderation (422) -> save -> broadcast.
 */
export async function postChatMessage({ matchId, user, text, bus }) {
  await getMatchOrThrow(matchId);

  const trimmed = text.trim();
  if (trimmed.length < 1 || trimmed.length > 300) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Message must be 1 to 300 characters');
  }

  checkAndRecordChatRateLimit(user.id);

  const modResult = await moderateMessage(trimmed);
  if (!modResult.allowed) {
    throw new AppError(
      422,
      'CHAT_MODERATED',
      modResult.reason || 'Message was blocked by moderation'
    );
  }

  const saved = await ChatMessage.create({
    matchId,
    userId: new mongoose.Types.ObjectId(user.id),
    name: user.name,
    text: trimmed,
  });

  const payload = {
    id: String(saved._id),
    name: saved.name,
    text: saved.text,
    createdAt: saved.createdAt.toISOString(),
  };

  if (bus) {
    bus.publish(matchId, { type: 'chat', ...payload });
  }

  return { message: payload };
}

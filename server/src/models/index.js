import { User } from './User.js';
import { Match } from './Match.js';
import { Ball } from './Ball.js';
import { Prediction } from './Prediction.js';
import { ChatMessage } from './ChatMessage.js';

export const MODELS = [User, Match, Ball, Prediction, ChatMessage];

export async function ensureIndexes() {
  await Promise.all(MODELS.map((Model) => Model.createIndexes()));
}

export { User, Match, Ball, Prediction, ChatMessage };

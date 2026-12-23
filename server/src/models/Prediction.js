import mongoose from 'mongoose';
import { BUCKETS } from '@krikbuzz/shared/buckets.js';

const predictionSchema = new mongoose.Schema({
  matchId: { type: String, required: true },
  cycle: { type: Number, required: true },
  innings: { type: Number, required: true, min: 1, max: 2 },
  over: { type: Number, required: true, min: 1 },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  bucket: { type: String, enum: BUCKETS, required: true },
  points: { type: Number, default: null },
  createdAt: { type: Date, default: Date.now },
});

predictionSchema.index(
  { matchId: 1, cycle: 1, innings: 1, over: 1, userId: 1 },
  { unique: true }
);

export const Prediction = mongoose.model('Prediction', predictionSchema);

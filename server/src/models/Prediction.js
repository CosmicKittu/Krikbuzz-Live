import mongoose from 'mongoose';
import { BUCKETS } from '@krikbuzz/shared/buckets.js';

export const VALID_PREDICTION_POINTS = [0, 3, 10];

const positiveIntValidator = {
  validator: (v) => Number.isInteger(v) && v >= 1,
  message: '{PATH} must be a positive integer',
};

const predictionSchema = new mongoose.Schema({
  matchId: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
  },
  cycle: {
    type: Number,
    required: true,
    min: 1,
    validate: positiveIntValidator,
  },
  innings: {
    type: Number,
    required: true,
    min: 1,
    max: 2,
    validate: positiveIntValidator,
  },
  over: {
    type: Number,
    required: true,
    min: 1,
    validate: positiveIntValidator,
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  bucket: {
    type: String,
    enum: BUCKETS,
    required: true,
  },
  points: {
    type: Number,
    default: null,
    validate: {
      validator: (v) => v === null || VALID_PREDICTION_POINTS.includes(v),
      message: 'points must be null, 0, 3, or 10',
    },
  },
  createdAt: {
    type: Date,
    required: true,
    default: Date.now,
    immutable: true,
  },
});

// Required unique index: one prediction per fan per over per cycle; prefix also serves over scoring
predictionSchema.index(
  { matchId: 1, cycle: 1, innings: 1, over: 1, userId: 1 },
  { unique: true }
);
// Covered index for current-cycle leaderboard aggregation and per-user match predictions
predictionSchema.index({ matchId: 1, cycle: 1, userId: 1, points: 1 });

export const Prediction =
  mongoose.models.Prediction || mongoose.model('Prediction', predictionSchema);

import mongoose from 'mongoose';

export const MATCH_STATUSES = ['scheduled', 'live', 'completed'];

const positiveIntValidator = {
  validator: (v) => Number.isInteger(v) && v >= 1,
  message: '{PATH} must be a positive integer',
};

const nonNegativeIntValidator = {
  validator: (v) => Number.isInteger(v) && v >= 0,
  message: '{PATH} must be a non-negative integer',
};

const teamSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },
    shortName: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 10,
    },
    players: {
      type: [
        {
          type: String,
          required: true,
          trim: true,
          minlength: 1,
        },
      ],
      required: true,
      validate: [
        {
          validator: (v) => Array.isArray(v) && v.length >= 2,
          message: 'A team must have at least 2 players',
        },
        {
          validator: (v) => {
            if (!Array.isArray(v)) return false;
            const normalized = v.map((p) => p.trim());
            return normalized.every((p) => p.length > 0) && new Set(normalized).size === normalized.length;
          },
          message: 'Team players must be non-empty and unique',
        },
      ],
    },
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 64,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 200,
    },
    teams: {
      type: [teamSchema],
      required: true,
      validate: [(v) => Array.isArray(v) && v.length === 2, 'A match must have exactly 2 teams'],
    },
    status: {
      type: String,
      enum: MATCH_STATUSES,
      default: 'live',
      required: true,
    },
    oversPerInnings: {
      type: Number,
      required: true,
      default: 20,
      min: 1,
      validate: positiveIntValidator,
    },
    cycle: {
      type: Number,
      required: true,
      default: 1,
      min: 1,
      validate: positiveIntValidator,
    },
    lastSeq: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: nonNegativeIntValidator,
    },
    /** Balls a scorer has undone, newest last, so fans who were offline can be told. */
    removedSeqs: { type: [Number], default: [] },
  },
  { timestamps: true }
);

matchSchema.index({ matchId: 1 }, { unique: true });
matchSchema.index({ status: 1, updatedAt: -1 });

export const Match = mongoose.models.Match || mongoose.model('Match', matchSchema);

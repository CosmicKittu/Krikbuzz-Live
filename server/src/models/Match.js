import mongoose from 'mongoose';

const teamSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    shortName: { type: String, required: true },
    players: { type: [String], required: true },
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
    },
    teams: {
      type: [teamSchema],
      required: true,
      validate: [(v) => v.length === 2, 'A match must have exactly 2 teams'],
    },
    status: {
      type: String,
      enum: ['scheduled', 'live', 'completed'],
      default: 'live',
      required: true,
    },
    oversPerInnings: {
      type: Number,
      required: true,
      default: 20,
    },
    cycle: {
      type: Number,
      required: true,
      default: 1,
    },
    lastSeq: {
      type: Number,
      required: true,
      default: 0,
    },
  },
  { timestamps: true }
);

export const Match = mongoose.model('Match', matchSchema);

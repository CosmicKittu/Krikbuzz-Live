import mongoose from 'mongoose';

const extrasSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['none', 'wide', 'noball', 'bye', 'legbye'],
      default: 'none',
    },
    runs: { type: Number, default: 0 },
  },
  { _id: false }
);

const wicketSchema = new mongoose.Schema(
  {
    kind: { type: String, required: true },
    playerOut: { type: String, required: true },
    fielder: { type: String, default: null },
  },
  { _id: false }
);

const ballSchema = new mongoose.Schema({
  matchId: { type: String, required: true, index: true },
  seq: { type: Number, required: true },
  cycle: { type: Number, required: true },
  innings: { type: Number, required: true, min: 1, max: 2 },
  over: { type: Number, required: true, min: 1 },
  ballInOver: { type: Number, required: true, min: 0 },
  legal: { type: Boolean, required: true },
  striker: { type: String, required: true },
  nonStriker: { type: String, required: true },
  bowler: { type: String, required: true },
  runsBat: { type: Number, required: true, default: 0 },
  extras: { type: extrasSchema, default: () => ({ type: 'none', runs: 0 }) },
  wicket: { type: wicketSchema, default: null },
  score: { type: mongoose.Schema.Types.Mixed, required: true },
  commentary: { type: String, default: '' },
  ts: { type: Date, default: Date.now },
});

ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, cycle: 1, seq: 1 });

export const Ball = mongoose.model('Ball', ballSchema);

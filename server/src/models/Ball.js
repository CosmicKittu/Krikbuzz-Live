import mongoose from 'mongoose';

export const EXTRAS_TYPES = ['none', 'wide', 'noball', 'bye', 'legbye'];
export const WICKET_KINDS = ['bowled', 'caught', 'lbw', 'runout', 'stumped', 'hitwicket'];

const positiveIntValidator = {
  validator: (v) => Number.isInteger(v) && v >= 1,
  message: '{PATH} must be a positive integer',
};

const nonNegativeIntValidator = {
  validator: (v) => Number.isInteger(v) && v >= 0,
  message: '{PATH} must be a non-negative integer',
};

const extrasSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: EXTRAS_TYPES,
      default: 'none',
      required: true,
    },
    runs: {
      type: Number,
      default: 0,
      required: true,
      min: 0,
      validate: nonNegativeIntValidator,
    },
  },
  { _id: false }
);

const wicketSchema = new mongoose.Schema(
  {
    kind: {
      type: String,
      enum: WICKET_KINDS,
      required: true,
    },
    playerOut: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
    },
    fielder: {
      type: String,
      default: null,
      trim: true,
    },
  },
  { _id: false }
);

const scoreSnapshotSchema = new mongoose.Schema(
  {
    runs: {
      type: Number,
      required: true,
      min: 0,
      validate: nonNegativeIntValidator,
    },
    wickets: {
      type: Number,
      required: true,
      min: 0,
      max: 10,
      validate: nonNegativeIntValidator,
    },
    legalBalls: {
      type: Number,
      min: 0,
      validate: {
        validator: (v) => v === undefined || (Number.isInteger(v) && v >= 0),
        message: 'legalBalls must be a non-negative integer',
      },
    },
    overs: {
      type: String,
      trim: true,
    },
    runRate: {
      type: String,
      trim: true,
    },
    target: {
      type: Number,
      default: null,
      validate: {
        validator: (v) => v === null || (Number.isInteger(v) && v >= 1),
        message: 'target must be null or a positive integer',
      },
    },
  },
  { _id: false, strict: false }
);

const ballSchema = new mongoose.Schema({
  matchId: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
  },
  seq: {
    type: Number,
    required: true,
    min: 1,
    validate: positiveIntValidator,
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
  ballInOver: {
    type: Number,
    required: true,
    min: 0,
    validate: nonNegativeIntValidator,
  },
  legal: {
    type: Boolean,
    required: true,
  },
  striker: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
  },
  nonStriker: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
  },
  bowler: {
    type: String,
    required: true,
    trim: true,
    minlength: 1,
  },
  runsBat: {
    type: Number,
    required: true,
    default: 0,
    min: 0,
    validate: nonNegativeIntValidator,
  },
  extras: {
    type: extrasSchema,
    required: true,
    default: () => ({ type: 'none', runs: 0 }),
  },
  wicket: {
    type: wicketSchema,
    default: null,
  },
  score: {
    type: scoreSnapshotSchema,
    required: true,
  },
  commentary: {
    type: String,
    default: '',
  },
  ts: {
    type: Date,
    required: true,
    default: Date.now,
  },
});

ballSchema.pre('validate', function validateBallInvariants() {
  const extraType = this.extras?.type ?? 'none';
  const extraRuns = this.extras?.runs ?? 0;

  if (extraType === 'wide' || extraType === 'noball') {
    if (this.legal !== false) {
      this.invalidate('legal', `${extraType} deliveries cannot be legal balls`);
    }
    if (extraRuns < 1) {
      this.invalidate('extras.runs', `${extraType} deliveries must award at least 1 extra run`);
    }
  } else {
    if (this.legal !== true) {
      this.invalidate('legal', `${extraType} deliveries must be legal balls`);
    }
    if (extraType === 'none' && extraRuns !== 0) {
      this.invalidate('extras.runs', 'extras.runs must be 0 when extras.type is none');
    }
    if ((extraType === 'bye' || extraType === 'legbye') && extraRuns < 1) {
      this.invalidate('extras.runs', `${extraType} deliveries must award at least 1 extra run`);
    }
  }
});

// Required unique index: reconnect replay (/balls?since=), oldestSeq/latestSeq, commentary updates
ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
// Current-cycle state rebuild, Ask the match queries, and completed-cycle retention pruning
ballSchema.index({ matchId: 1, cycle: 1, seq: 1 });
// Over lock checks (first ball of over), over scoring/summary, and innings summaries
ballSchema.index({ matchId: 1, cycle: 1, innings: 1, over: 1, seq: 1 });

export const Ball = mongoose.models.Ball || mongoose.model('Ball', ballSchema);

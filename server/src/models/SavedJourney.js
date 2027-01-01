import mongoose from 'mongoose';

const legSchema = new mongoose.Schema(
  {
    mode: {
      type: String,
      enum: ['TRAIN', 'BUS', 'FLIGHT', 'TRANSFER'],
      required: true
    },
    operatorOrTrainName: {
      type: String,
      required: true,
      trim: true
    },
    identifier: {
      type: String,
      default: '',
      trim: true
    },
    fromCode: {
      type: String,
      required: true,
      trim: true
    },
    fromName: {
      type: String,
      required: true,
      trim: true
    },
    toCode: {
      type: String,
      required: true,
      trim: true
    },
    toName: {
      type: String,
      required: true,
      trim: true
    },
    departureTime: {
      type: String,
      required: true
    },
    arrivalTime: {
      type: String,
      required: true
    },
    durationMinutes: {
      type: Number,
      required: true
    },
    fareInr: {
      type: Number,
      default: 0
    },
    availabilityStatus: {
      type: String,
      default: ''
    }
  },
  { _id: false }
);

const savedJourneySchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: true,
      index: true
    },
    tier: {
      type: String,
      enum: [
        'DIRECT_RAIL',
        'DIRECT_BUS',
        'STITCHED_RESCUE',
        'FLIGHT_BUS_RESCUE',
        'DIRECT_FLIGHT'
      ],
      required: true
    },
    originCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true
    },
    originName: {
      type: String,
      required: true,
      trim: true
    },
    destinationCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true
    },
    destinationName: {
      type: String,
      required: true,
      trim: true
    },
    travelDate: {
      type: String,
      required: true,
      trim: true
    },
    totalDurationMinutes: {
      type: Number,
      required: true
    },
    totalFareInr: {
      type: Number,
      required: true
    },
    topsisScore: {
      type: Number
    },
    transferHub: {
      stationCode: { type: String, trim: true },
      stationName: { type: String, trim: true },
      busStandName: { type: String, trim: true },
      layoverMinutes: { type: Number }
    },
    rescueBadge: {
      type: String,
      default: ''
    },
    legs: {
      type: [legSchema],
      required: true
    }
  },
  {
    timestamps: true
  }
);

savedJourneySchema.index({ userId: 1, createdAt: -1 });

export const SavedJourney = mongoose.model('SavedJourney', savedJourneySchema);
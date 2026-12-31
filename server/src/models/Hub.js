import mongoose from 'mongoose';

const hubSchema = new mongoose.Schema(
  {
    stationCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true
    },
    stationName: {
      type: String,
      required: true,
      trim: true
    },
    city: {
      type: String,
      required: true,
      trim: true,
      index: true
    },
    state: {
      type: String,
      required: true,
      trim: true
    },
    busStandName: {
      type: String,
      required: true,
      trim: true
    },
    busCitySlug: {
      type: String,
      required: true,
      lowercase: true,
      trim: true
    },
    transferTimeMinutes: {
      type: Number,
      required: true,
      min: 5,
      default: 20
    },
    minSafeBufferMinutes: {
      type: Number,
      required: true,
      min: 30,
      default: 60
    },
    maxSafeBufferMinutes: {
      type: Number,
      required: true,
      default: 240
    },
    isMajorJunction: {
      type: Boolean,
      default: true
    },
    corridors: {
      type: [String],
      default: [],
      index: true
    },
    coordinates: {
      lat: { type: Number, default: 0 },
      lng: { type: Number, default: 0 }
    }
  },
  {
    timestamps: true
  }
);

hubSchema.index({ city: 'text', stationName: 'text', stationCode: 'text', busStandName: 'text' });

export const Hub = mongoose.model('Hub', hubSchema);
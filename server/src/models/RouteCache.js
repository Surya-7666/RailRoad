import mongoose from 'mongoose';

const routeCacheSchema = new mongoose.Schema(
  {
    cacheKey: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    origin: {
      type: String,
      required: true,
      uppercase: true,
      trim: true
    },
    destination: {
      type: String,
      required: true,
      uppercase: true,
      trim: true
    },
    travelDate: {
      type: String,
      required: true,
      trim: true
    },
    payload: {
      type: mongoose.Schema.Types.Mixed,
      required: true
    },
    staleAt: {
      type: Date,
      required: true
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 }
    }
  },
  {
    timestamps: true
  }
);

export const RouteCache = mongoose.model('RouteCache', routeCacheSchema);
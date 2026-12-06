import mongoose from 'mongoose';

const serviceSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      enum: [
        'Home Maintenance',
        'Cleaning & Sanitization',
        'Health & Nursing',
        'Appliance & AC',
        'Tutoring & Education',
        'Errands & Utility',
      ],
    },
    description: {
      type: String,
      required: true,
    },
    basePrice: {
      type: Number,
      required: true,
      min: 100,
    },
    durationMinutes: {
      type: Number,
      default: 60,
    },
    areas: {
      type: [String],
      default: ['DHA Phase 5', 'Gulberg III', 'Clifton Block 4', 'F-7 Markaz'],
    },
    imageUrl: {
      type: String,
      default: '',
    },
    highlights: {
      type: [String],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.model('Service', serviceSchema);

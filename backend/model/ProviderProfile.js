import mongoose from 'mongoose';

const documentSchema = new mongoose.Schema(
  {
    filename: { type: String, required: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    url: { type: String, required: true },
    publicId: { type: String, default: '' },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const availabilitySlotSchema = new mongoose.Schema(
  {
    date: { type: String, required: true }, // YYYY-MM-DD
    slot: { type: String, required: true }, // e.g. "09:00 - 11:00"
    isBooked: { type: Boolean, default: false },
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
  },
  { _id: true }
);

const providerProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    businessName: {
      type: String,
      required: true,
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
    city: {
      type: String,
      required: true,
      default: 'Lahore',
    },
    area: {
      type: String,
      required: true,
      default: 'DHA Phase 5',
    },
    bio: {
      type: String,
      default: '',
      maxlength: 600,
    },
    experienceYears: {
      type: Number,
      default: 2,
      min: 0,
    },
    hourlyRate: {
      type: Number,
      default: 1500,
      min: 200,
    },
    verificationStatus: {
      type: String,
      enum: ['Pending', 'Verified', 'Rejected'],
      default: 'Pending',
    },
    adminNotes: {
      type: String,
      default: '',
    },
    documents: [documentSchema],
    availabilitySlots: [availabilitySlotSchema],
    ratingAvg: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    ratingCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    completedJobsCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.model('ProviderProfile', providerProfileSchema);

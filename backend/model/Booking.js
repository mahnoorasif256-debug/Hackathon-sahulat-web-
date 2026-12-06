import mongoose from 'mongoose';

export const BOOKING_STATUSES = [
  'Requested',
  'Accepted',
  'On the way',
  'In Progress',
  'Completed',
  'Cancelled',
];

const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      required: true,
      immutable: true,
    },
    note: {
      type: String,
      default: '',
      immutable: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true,
    },
    updatedByName: {
      type: String,
      required: true,
      immutable: true,
    },
    updatedByRole: {
      type: String,
      enum: ['Customer', 'Provider', 'Admin'],
      required: true,
      immutable: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      required: true,
      immutable: true,
    },
  },
  { _id: true }
);

const bookingSchema = new mongoose.Schema(
  {
    trackingNumber: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    provider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProviderProfile',
      default: null,
      index: true,
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
    },
    serviceTitle: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      required: true,
    },
    city: {
      type: String,
      default: 'Lahore',
    },
    area: {
      type: String,
      required: true,
    },
    address: {
      type: String,
      required: true,
      trim: true,
    },
    scheduledDate: {
      type: String,
      required: true,
    },
    scheduledSlot: {
      type: String,
      required: true,
    },
    notes: {
      type: String,
      default: '',
      maxlength: 600,
    },
    amount: {
      type: Number,
      required: true,
      min: 100,
    },
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      default: 'Requested',
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ['Unpaid', 'Paid'],
      default: 'Unpaid',
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
    ratingSubmitted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Guard: prevent statusHistory truncation or mutation of existing entries
bookingSchema.pre('save', function () {
  if (!this.isNew && this.isModified('statusHistory')) {
    const original = this.$__.priorStatusHistoryLength || 0;
    if (this.statusHistory.length < original) {
      throw new Error('Booking status history is immutable and cannot be deleted.');
    }
  }
});

bookingSchema.post('init', function (doc) {
  doc.$__.priorStatusHistoryLength = doc.statusHistory ? doc.statusHistory.length : 0;
});

export default mongoose.model('Booking', bookingSchema);

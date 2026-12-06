import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      enum: ['Customer', 'Provider', 'Admin'],
      default: 'Customer',
      required: true,
    },
    phone: {
      type: String,
      default: '+92 300 0000000',
      trim: true,
    },
    city: {
      type: String,
      default: 'Lahore',
      trim: true,
    },
    area: {
      type: String,
      default: 'DHA Phase 5',
      trim: true,
    },
    walletBalance: {
      type: Number,
      default: 15000,
      min: 0,
    },
    avatarInitials: {
      type: String,
      default: 'SH',
    },
  },
  {
    timestamps: true,
  }
);

userSchema.methods.toSafeJSON = function () {
  return {
    id: this._id,
    _id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    phone: this.phone,
    city: this.city,
    area: this.area,
    walletBalance: this.walletBalance,
    avatarInitials: this.avatarInitials,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('User', userSchema);

import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ['commander', 'operator', 'observer'],
      default: 'operator',
    },
    badgeId: { type: String, default: () => `OP-${Math.floor(1000 + Math.random() * 9000)}` },
  },
  { timestamps: true }
);

export const User = mongoose.model('User', userSchema);

import mongoose from 'mongoose';
import { cleanText } from '../utils/sanitize.js';

const addressSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    label: { type: String, default: 'Home', trim: true, maxlength: 30, set: cleanText },
    line1: { type: String, required: true, trim: true, maxlength: 120, set: cleanText },
    line2: { type: String, default: '', trim: true, maxlength: 120, set: cleanText },
    city: { type: String, required: true, trim: true, maxlength: 60, set: cleanText },
    pincode: { type: String, required: true, match: /^[1-9][0-9]{5}$/ }, // Indian 6-digit pincode
    phone: { type: String, required: true, match: /^[6-9][0-9]{9}$/ }, // Indian 10-digit mobile
  },
  { timestamps: true }
);

export default mongoose.model('Address', addressSchema);

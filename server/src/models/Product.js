import mongoose from 'mongoose';
import { cleanText } from '../utils/sanitize.js';

// ALL money is stored in paise (integers): ₹49.50 = 4950. Avoids 0.1+0.2 float bugs.
const paise = { type: Number, required: true, min: 0, validate: Number.isInteger };

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100, set: cleanText },
    slug: { type: String, required: true, unique: true, lowercase: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    weight: { type: String, required: true, trim: true, maxlength: 30, set: cleanText }, // "500 ml"
    mrp: paise, // printed price
    price: paise, // selling price
    stock: { type: Number, required: true, min: 0, default: 0, validate: Number.isInteger },
    image: { type: String, default: '' },
    description: { type: String, default: '', maxlength: 500, set: cleanText },
    isActive: { type: Boolean, default: true },
    isBestseller: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Selling price can never exceed MRP.
// (Mongoose 9 hooks are plain functions: no `next` callback.)
productSchema.pre('validate', function () {
  if (this.price > this.mrp) this.invalidate('price', 'price cannot be higher than mrp');
});

// Discount % is DERIVED, never stored (so it can't get out of sync).
productSchema.virtual('discountPercent').get(function () {
  return this.mrp > 0 ? Math.round(((this.mrp - this.price) / this.mrp) * 100) : 0;
});
productSchema.set('toJSON', { virtuals: true, transform: (_d, r) => ((delete r.__v, delete r.id), r) });

productSchema.index({ name: 'text' }); // for search

export default mongoose.model('Product', productSchema);

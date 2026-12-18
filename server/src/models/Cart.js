import mongoose from 'mongoose';
import { MAX_QTY_PER_ITEM } from '../config/constants.js';

// The cart stores ONLY product ids + quantities. Prices are never stored here:
// they are always read fresh from Product, so a tampered price can't exist.
const cartSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    items: [
      {
        _id: false,
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
        qty: { type: Number, required: true, min: 1, max: MAX_QTY_PER_ITEM, validate: Number.isInteger },
      },
    ],
  },
  { timestamps: true }
);

export default mongoose.model('Cart', cartSchema);

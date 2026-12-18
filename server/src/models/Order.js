import mongoose from 'mongoose';

export const ORDER_STATUSES = ['placed', 'packing', 'out_for_delivery', 'delivered', 'cancelled'];

const paise = { type: Number, required: true, min: 0, validate: Number.isInteger };

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // SNAPSHOT of what was bought and at what price. Later price edits must not change old orders.
    items: [
      {
        _id: false,
        product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
        name: { type: String, required: true },
        weight: { type: String, required: true },
        qty: { type: Number, required: true, min: 1, validate: Number.isInteger },
        unitPrice: paise,
      },
    ],
    addressSnapshot: {
      label: String,
      line1: String,
      line2: String,
      city: String,
      pincode: String,
      phone: String,
    },
    slot: { type: String, required: true, maxlength: 40 }, // e.g. "Express (10 min)"
    itemTotal: paise,
    deliveryFee: paise,
    handlingFee: paise,
    grandTotal: paise,
    status: { type: String, enum: ORDER_STATUSES, default: 'placed' },
    // true once an admin sets the status by hand; then we stop deriving it from the clock
    statusLocked: { type: Boolean, default: false },
    paymentStatus: { type: String, enum: ['demo_paid'], default: 'demo_paid' }, // fake, no real payment
    placedAt: { type: Date, default: Date.now },
    etaAt: { type: Date, required: true },
  },
  { timestamps: true }
);

orderSchema.index({ user: 1, placedAt: -1 });

export default mongoose.model('Order', orderSchema);

// Business rules in ONE place. All money is in paise (100 paise = ₹1).
export const MAX_QTY_PER_ITEM = 10;
export const MAX_CART_LINES = 30;
export const FREE_DELIVERY_THRESHOLD = 19900; // free delivery from ₹199 and up
export const DELIVERY_FEE = 2500; // ₹25 when below the threshold
export const HANDLING_FEE = 500; // ₹5 always (when cart is not empty)

export const MAX_ADDRESSES_PER_USER = 10;
// Delivery slots (demo). "express" uses the minutes from the pincode check.
export const SLOTS = {
  express: { label: 'Express delivery', minutes: null },
  evening: { label: 'Today, 6 PM - 8 PM', minutes: 120 },
  tomorrow: { label: 'Tomorrow, 8 AM - 10 AM', minutes: 720 },
};

// Orders a user may have "on the way" at once. With a FAKE payment, nothing else stops one account
// from buying the whole shelf, so we cap it (a real payment would be the natural limit).
export const MAX_OPEN_ORDERS = 5;

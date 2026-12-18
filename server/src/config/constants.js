// Business rules in ONE place. All money is in paise (100 paise = ₹1).
export const MAX_QTY_PER_ITEM = 10;
export const MAX_CART_LINES = 30;
export const FREE_DELIVERY_THRESHOLD = 19900; // free delivery from ₹199 and up
export const DELIVERY_FEE = 2500; // ₹25 when below the threshold
export const HANDLING_FEE = 500; // ₹5 always (when cart is not empty)

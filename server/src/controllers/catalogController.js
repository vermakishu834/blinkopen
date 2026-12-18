import Category from '../models/Category.js';
import Product from '../models/Product.js';
import { AppError } from '../utils/AppError.js';
import { checkPincode } from '../services/delivery.js';

// Turn user text into a SAFE regex: "a.*b" or "(" must be searched literally.
// Without this, a user could inject regex (slow "ReDoS" patterns or match-everything).
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const productView = (query) => query.populate('category', 'name slug');

export async function listCategories(_req, res) {
  const items = await Category.find().sort({ sortOrder: 1 });
  res.json({ items });
}

export async function listProducts(req, res) {
  const { category, q, page, limit } = req.query; // validated + typed by zod
  const filter = { isActive: true };

  if (category) {
    const cat = await Category.findOne({ slug: category }).select('_id');
    if (!cat) return res.json({ items: [], page, limit, total: 0, pages: 0 });
    filter.category = cat._id;
  }
  if (q) filter.name = new RegExp(escapeRegex(q), 'i');

  const [items, total] = await Promise.all([
    productView(Product.find(filter).sort({ name: 1 }).skip((page - 1) * limit).limit(limit)),
    Product.countDocuments(filter),
  ]);
  res.json({ items, page, limit, total, pages: Math.ceil(total / limit) });
}

export async function bestsellers(req, res) {
  const items = await productView(
    Product.find({ isActive: true, isBestseller: true }).sort({ category: 1, name: 1 }).limit(req.query.limit)
  );
  res.json({ items });
}

export async function getProduct(req, res) {
  const product = await productView(Product.findOne({ _id: req.params.id, isActive: true }));
  if (!product) throw new AppError(404, 'Product not found');
  res.json({ product });
}

export function deliveryCheck(req, res) {
  const { pincode } = req.query;
  res.json({ pincode, ...checkPincode(pincode) });
}

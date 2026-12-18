import Address from '../models/Address.js';
import { AppError } from '../utils/AppError.js';
import { MAX_ADDRESSES_PER_USER } from '../config/constants.js';

// Every query includes { user: req.user.id }. Someone else's address id simply
// "doesn't exist" for you (404, not 403, so we don't even confirm it exists).
export async function listAddresses(req, res) {
  const items = await Address.find({ user: req.user.id }).sort({ createdAt: -1 });
  res.json({ items });
}

export async function createAddress(req, res) {
  if ((await Address.countDocuments({ user: req.user.id })) >= MAX_ADDRESSES_PER_USER) {
    throw new AppError(400, `You can save at most ${MAX_ADDRESSES_PER_USER} addresses`);
  }
  const address = await Address.create({ ...req.body, user: req.user.id });
  res.status(201).json({ address });
}

export async function updateAddress(req, res) {
  const address = await Address.findOneAndUpdate(
    { _id: req.params.id, user: req.user.id },
    req.body, // zod-cleaned; contains no "user" field, so ownership can't be changed
    { new: true, runValidators: true }
  );
  if (!address) throw new AppError(404, 'Address not found');
  res.json({ address });
}

export async function deleteAddress(req, res) {
  const result = await Address.deleteOne({ _id: req.params.id, user: req.user.id });
  if (result.deletedCount === 0) throw new AppError(404, 'Address not found');
  res.json({ ok: true });
}

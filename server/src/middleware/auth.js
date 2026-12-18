import { verifyAccessToken } from '../utils/tokens.js';
import { AppError } from '../utils/AppError.js';
import User from '../models/User.js';

// Who is calling? Reads the httpOnly cookie, verifies the JWT, loads the user.
// After this, controllers use req.user.id (NEVER an id from body/URL) to filter data.
export const requireAuth = async (req, _res, next) => {
  try {
    const token = req.cookies?.access_token;
    if (!token) throw new AppError(401, 'Please log in');
    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw new AppError(401, 'Session expired. Please log in again');
    }
    const user = await User.findById(payload.sub).select('role');
    if (!user) throw new AppError(401, 'Please log in');
    req.user = { id: user._id, role: user.role }; // role comes from the DB, not the token
    next();
  } catch (err) {
    next(err);
  }
};

// Must run AFTER requireAuth. Enforced on the server for every admin route.
export const requireAdmin = (req, _res, next) => {
  if (req.user?.role !== 'admin') return next(new AppError(403, 'Admins only'));
  next();
};

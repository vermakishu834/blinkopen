import mongoose from 'mongoose';

// We store only a SHA-256 HASH of the refresh token, like a password.
// If the database leaks, the attacker still can't use the tokens.
const refreshTokenSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    // set only when the token was replaced by a newer one (NOT on logout/theft revoke)
    rotatedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// MongoDB deletes the document automatically once expiresAt has passed.
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('RefreshToken', refreshTokenSchema);

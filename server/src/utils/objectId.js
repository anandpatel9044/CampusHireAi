import mongoose from 'mongoose';

/**
 * Validates a MongoDB ObjectId string and sends HTTP 400 if invalid.
 * Returns true when valid, false when an error response has been sent.
 */
export const ensureValidObjectId = (id, label, res) => {
  if (mongoose.isValidObjectId(id)) {
    return true;
  }

  res.status(400).json({
    success: false,
    message: `Invalid ${label} ID`,
  });
  return false;
};

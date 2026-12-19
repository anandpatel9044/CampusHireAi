import jwt from 'jsonwebtoken';
import User from '../models/User.js';

/**
 * Verifies the HS256 JWT strictly from the HTTP-only `token` cookie
 * and attaches the authoritative user record (without passwordHash) to `req.user`.
 */
export const verifyToken = async (req, res, next) => {
  const token = req.cookies?.token;

  if (!token) {
    res.status(401).json({
      success: false,
      message: 'Authentication required',
    });
    return;
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    next(new Error('JWT_SECRET is not configured on the server.'));
    return;
  }

  try {
    const decoded = jwt.verify(token, secret, {
      algorithms: ['HS256'],
      issuer: 'campushire-ai',
    });
    const user = await User.findById(decoded.sub).select('-passwordHash').lean();

    if (!user) {
      res.status(401).json({
        success: false,
        message: 'Invalid or expired authentication token',
      });
      return;
    }

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      avatar: user.avatar || '',
      authProvider: user.authProvider || 'local',
    };

    next();
  } catch {
    res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token',
    });
  }
};

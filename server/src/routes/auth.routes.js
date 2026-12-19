import { Router } from 'express';
import {
  deleteMe,
  getAuthProviders,
  getMe,
  googleAuthCallback,
  googleAuthRedirect,
  login,
  logout,
  register,
  updateMe,
} from '../controllers/auth.controller.js';
import { verifyToken } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '../validators/auth.validator.js';

const router = Router();

router.get('/providers', getAuthProviders);
router.get('/google', googleAuthRedirect);
router.get('/google/callback', googleAuthCallback);
router.post('/register', validate(registerSchema, 'body'), register);
router.post('/login', validate(loginSchema, 'body'), login);
router.post('/logout', logout);
router.get('/me', verifyToken, getMe);
router.patch('/me', verifyToken, validate(updateProfileSchema, 'body'), updateMe);
router.delete('/me', verifyToken, deleteMe);

export default router;

import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import InterviewSession from '../models/InterviewSession.js';
import ResumeScan from '../models/ResumeScan.js';
import User from '../models/User.js';

const SALT_ROUNDS = 10;
const TOKEN_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const OAUTH_STATE_MAX_AGE_MS = 10 * 60 * 1000;
const JWT_ISSUER = 'campushire-ai';

const getCookieOptions = (maxAge = TOKEN_MAX_AGE_MS) => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge,
});

const sanitizeUser = (user) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  role: user.role,
  avatar: user.avatar || '',
  authProvider: user.authProvider || 'local',
});

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured on the server.');
  }
  return secret;
};

const signAuthToken = (user) =>
  jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      email: user.email,
    },
    getJwtSecret(),
    {
      algorithm: 'HS256',
      issuer: JWT_ISSUER,
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    },
  );

const getClientUrl = () =>
  (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');

const getGoogleConfig = () => {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim() || '';
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() || '';
  const callbackUrl =
    process.env.GOOGLE_CALLBACK_URL?.trim() ||
    'http://localhost:5000/api/auth/google/callback';

  const hasInvalidClientId = clientId.startsWith('GOCSPX-');

  return {
    enabled: Boolean(clientId && clientSecret && !hasInvalidClientId),
    clientId,
    clientSecret,
    callbackUrl,
  };
};

const isAdminEmail = (email) => {
  const allowlist = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  return allowlist.includes(email.toLowerCase());
};

const timingSafeEqualString = (a, b) => {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
};

const isValidAdminInviteCode = (providedCode) => {
  const expectedCode = process.env.ADMIN_INVITE_CODE?.trim();
  if (!expectedCode || !providedCode) {
    return false;
  }
  return timingSafeEqualString(providedCode.trim(), expectedCode);
};

export const getAuthProviders = (_req, res) => {
  const google = getGoogleConfig();
  res.status(200).json({
    success: true,
    data: {
      google: google.enabled,
    },
  });
};

export const register = async (req, res, next) => {
  try {
    const { name, email, password, role, adminInviteCode } = req.body;

    let assignedRole = 'student';
    if (role === 'admin') {
      if (!isAdminEmail(email) && !isValidAdminInviteCode(adminInviteCode)) {
        res.status(403).json({
          success: false,
          message:
            'Invalid or missing Admin Invite Code for Placement Admin registration.',
        });
        return;
      }
      assignedRole = 'admin';
    } else if (isAdminEmail(email)) {
      assignedRole = 'admin';
    }

    const existingUser = await User.findOne({ email }).lean();
    if (existingUser) {
      res.status(409).json({
        success: false,
        message: 'An account with this email already exists',
      });
      return;
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const user = await User.create({
      name,
      email,
      passwordHash,
      authProvider: 'local',
      role: assignedRole,
    });

    const token = signAuthToken(user);
    res.cookie('token', token, getCookieOptions());

    res.status(201).json({
      success: true,
      user: sanitizeUser(user),
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
      return;
    }

    if (!user.passwordHash) {
      res.status(400).json({
        success: false,
        message:
          'This account was created with Google Sign-In. Please continue with Google.',
      });
      return;
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
      return;
    }

    const token = signAuthToken(user);
    res.cookie('token', token, getCookieOptions());

    res.status(200).json({
      success: true,
      user: sanitizeUser(user),
    });
  } catch (error) {
    next(error);
  }
};

export const googleAuthRedirect = (req, res) => {
  const clientUrl = getClientUrl();
  const google = getGoogleConfig();

  if (!google.enabled) {
    res.redirect(`${clientUrl}/login?oauthError=google_not_configured`);
    return;
  }

  const state = crypto.randomBytes(32).toString('hex');
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto
    .createHash('sha256')
    .update(codeVerifier)
    .digest('base64url');

  const requestedRole = req.query.role === 'admin' ? 'admin' : 'student';
  const requestedInvite =
    typeof req.query.adminInviteCode === 'string'
      ? req.query.adminInviteCode
      : '';

  const oauthStateToken = jwt.sign(
    {
      state,
      codeVerifier,
      requestedRole,
      requestedInvite,
    },
    getJwtSecret(),
    {
      algorithm: 'HS256',
      issuer: JWT_ISSUER,
      expiresIn: '10m',
    },
  );

  res.cookie(
    'oauth_state',
    oauthStateToken,
    getCookieOptions(OAUTH_STATE_MAX_AGE_MS),
  );

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', google.clientId);
  authUrl.searchParams.set('redirect_uri', google.callbackUrl);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('code_challenge', codeChallenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');
  authUrl.searchParams.set('prompt', 'select_account');

  res.redirect(authUrl.toString());
};

export const googleAuthCallback = async (req, res) => {
  const clientUrl = getClientUrl();
  const google = getGoogleConfig();
  const rawStateCookie = req.cookies?.oauth_state;

  res.clearCookie('oauth_state', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });

  if (!google.enabled) {
    res.redirect(`${clientUrl}/login?oauthError=google_not_configured`);
    return;
  }

  if (req.query.error) {
    res.redirect(`${clientUrl}/login?oauthError=google_access_denied`);
    return;
  }

  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const returnedState =
    typeof req.query.state === 'string' ? req.query.state : '';

  if (!code || !returnedState || !rawStateCookie) {
    res.redirect(`${clientUrl}/login?oauthError=invalid_oauth_state`);
    return;
  }

  let parsedState;
  try {
    parsedState = jwt.verify(rawStateCookie, getJwtSecret(), {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
    });
  } catch {
    res.redirect(`${clientUrl}/login?oauthError=invalid_oauth_state`);
    return;
  }

  if (!timingSafeEqualString(returnedState, parsedState.state)) {
    res.redirect(`${clientUrl}/login?oauthError=invalid_oauth_state`);
    return;
  }

  try {
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: google.clientId,
        client_secret: google.clientSecret,
        redirect_uri: google.callbackUrl,
        grant_type: 'authorization_code',
        code_verifier: parsedState.codeVerifier,
      }),
    });

    if (!tokenResponse.ok) {
      res.redirect(`${clientUrl}/login?oauthError=google_token_exchange_failed`);
      return;
    }

    const tokenPayload = await tokenResponse.json();
    const userInfoResponse = await fetch(
      'https://openidconnect.googleapis.com/v1/userinfo',
      {
        headers: { Authorization: `Bearer ${tokenPayload.access_token}` },
      },
    );

    if (!userInfoResponse.ok) {
      res.redirect(`${clientUrl}/login?oauthError=google_profile_failed`);
      return;
    }

    const profile = await userInfoResponse.json();
    if (!profile.email || profile.email_verified !== true) {
      res.redirect(`${clientUrl}/login?oauthError=google_email_unverified`);
      return;
    }

    const normalizedEmail = profile.email.trim().toLowerCase();
    const elevateToAdmin =
      isAdminEmail(normalizedEmail) ||
      (parsedState.requestedRole === 'admin' &&
        isValidAdminInviteCode(parsedState.requestedInvite));

    let user = await User.findOne({
      $or: [{ googleId: profile.sub }, { email: normalizedEmail }],
    });

    if (user) {
      let dirty = false;
      if (!user.googleId && profile.sub) {
        user.googleId = profile.sub;
        dirty = true;
      }
      if (profile.picture && user.avatar !== profile.picture) {
        user.avatar = profile.picture;
        dirty = true;
      }
      if (elevateToAdmin && user.role !== 'admin') {
        user.role = 'admin';
        dirty = true;
      }
      if (dirty) {
        await user.save();
      }
    } else {
      user = await User.create({
        name: profile.name?.trim() || normalizedEmail.split('@')[0],
        email: normalizedEmail,
        authProvider: 'google',
        googleId: profile.sub,
        avatar: profile.picture || '',
        role: elevateToAdmin ? 'admin' : 'student',
      });
    }

    const jwtToken = signAuthToken(user);
    res.cookie('token', jwtToken, getCookieOptions());
    res.redirect(`${clientUrl}/auth/callback`);
  } catch (error) {
    console.error('Google OAuth callback error:', error);
    res.redirect(`${clientUrl}/login?oauthError=google_callback_error`);
  }
};

export const logout = (_req, res) => {
  res.clearCookie('token', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });

  res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
};

export const getMe = (req, res) => {
  res.status(200).json({
    success: true,
    user: req.user,
  });
};

export const updateMe = async (req, res, next) => {
  try {
    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      { name: req.body.name },
      { new: true, runValidators: true },
    );

    if (!updatedUser) {
      res.status(404).json({
        success: false,
        message: 'User account not found',
      });
      return;
    }

    res.status(200).json({
      success: true,
      user: sanitizeUser(updatedUser),
    });
  } catch (error) {
    next(error);
  }
};

export const deleteMe = async (req, res, next) => {
  try {
    const userId = req.user.id;
    await Promise.all([
      ResumeScan.deleteMany({ userId }),
      InterviewSession.deleteMany({ userId }),
      User.findByIdAndDelete(userId),
    ]);

    res.clearCookie('token', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    });

    res.status(200).json({
      success: true,
      message: 'Account deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

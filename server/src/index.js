import cookieParser from 'cookie-parser';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { fileURLToPath } from 'node:url';
import { connectDB } from './config/db.js';
import { seedDefaultJobRolesIfEmpty } from './config/seedJobs.js';
import adminRoutes from './routes/admin.routes.js';
import authRoutes from './routes/auth.routes.js';
import interviewRoutes from './routes/interview.routes.js';
import jobRoutes from './routes/job.routes.js';
import scanRoutes from './routes/scan.routes.js';
import './models/User.js';
import './models/JobRole.js';
import './models/ResumeScan.js';
import './models/InterviewSession.js';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });

const normalizeOrigin = (origin) => origin.trim().replace(/\/+$/, '');

const getAllowedOrigins = () => {
  const raw = process.env.CLIENT_URL || '';
  return raw
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);
};

const app = express();
app.set('trust proxy', 1);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }

      const allowedOrigins = getAllowedOrigins();
      const requestOrigin = normalizeOrigin(origin);

      if (allowedOrigins.length === 0 || allowedOrigins.includes(requestOrigin)) {
        callback(null, true);
        return;
      }

      const corsError = new Error(`CORS blocked for origin: ${origin}`);
      corsError.statusCode = 403;
      callback(corsError);
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

let seedPromise = null;

const ensureDatabaseReady = async (_req, _res, next) => {
  try {
    await connectDB();
    if (!seedPromise) {
      seedPromise = seedDefaultJobRolesIfEmpty().catch((err) => {
        seedPromise = null;
        console.error('Job role seeding failed:', err.message);
      });
    }
    await seedPromise;
    next();
  } catch (error) {
    next(error);
  }
};

const getDbStateLabel = () => {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return states[mongoose.connection.readyState] || 'unknown';
};

app.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'CampusHire AI API is running',
    health: '/api/health',
  });
});

app.get('/api/health', async (_req, res) => {
  let dbStatus = getDbStateLabel();

  if (dbStatus !== 'connected' && process.env.MONGO_URI?.trim()) {
    try {
      await connectDB();
      dbStatus = getDbStateLabel();
    } catch {
      dbStatus = getDbStateLabel();
    }
  }

  res.status(200).json({
    success: true,
    message: 'CampusHire AI API is running',
    db: dbStatus,
  });
});

app.use('/api/auth', ensureDatabaseReady, authRoutes);
app.use('/api/jobs', ensureDatabaseReady, jobRoutes);
app.use('/api/scans', ensureDatabaseReady, scanRoutes);
app.use('/api/interviews', ensureDatabaseReady, interviewRoutes);
app.use('/api/admin', ensureDatabaseReady, adminRoutes);

app.use((req, res, next) => {
  const error = new Error(`Not found: ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
});

app.use((err, req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Uploaded PDF exceeds the 5MB size limit.'
        : err.message;
    res.status(400).json({
      success: false,
      message,
    });
    return;
  }

  const statusCode = err.statusCode || 500;
  if (statusCode >= 500) {
    console.error(`[API Error ${statusCode}] ${req.method} ${req.originalUrl}:`, err.message);
  }
  const message = statusCode === 500 ? 'Internal Server Error' : err.message;

  res.status(statusCode).json({
    success: false,
    message,
  });
});

const port = process.env.PORT || 5000;

if (!process.env.VERCEL) {
  await connectDB();
  await seedDefaultJobRolesIfEmpty();

  app.listen(port, () => {
    console.log(`Server listening on port ${port}`);
  });
}

export default app;

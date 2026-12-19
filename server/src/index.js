import cookieParser from 'cookie-parser';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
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

const app = express();
app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  }),
);
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'CampusHire AI API is running',
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/scans', scanRoutes);
app.use('/api/interviews', interviewRoutes);
app.use('/api/admin', adminRoutes);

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

await connectDB();
await seedDefaultJobRolesIfEmpty();

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});

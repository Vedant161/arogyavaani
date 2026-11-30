import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { attachRequestId, errorHandler } from './middleware/index.js';
import { apiRouter } from './routes/index.js';
import { sendError, sendSuccess } from './utils/response.js';

export const app = express();

app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false
  })
);
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow localhost dev and any deployed frontends
      const allowed = [env.CLIENT_URL, 'http://localhost:5173', 'http://127.0.0.1:5173', 'https://arogyavaani-eta.vercel.app'];
      if (!origin || allowed.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(attachRequestId);

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false
});
app.use('/api', apiLimiter);

app.get('/api/health', (_req, res) => {
  return sendSuccess(res, 'ArogyaVaani API is operational', {
    environment: env.NODE_ENV,
    adapters: {
      supabase: env.hasSupabase ? 'LIVE_SUPABASE' : 'LOCAL_STORE',
      s3: env.hasS3 ? 'LIVE_AWS_S3' : 'LOCAL_S3',
      razorpay: env.hasRazorpay ? 'LIVE_RAZORPAY_TEST' : 'LOCAL_RAZORPAY'
    }
  });
});

app.use('/api', apiRouter);

app.use('/api/*', (_req, res) => {
  return sendError(res, 'API endpoint not found', 404, 'ROUTE_NOT_FOUND');
});

// Serve built React frontend in production/single-service deployment if client/dist exists
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDistDir = path.resolve(__dirname, '../../client/dist');
const clientIndexHtml = path.join(clientDistDir, 'index.html');

if (fs.existsSync(clientIndexHtml)) {
  app.use(express.static(clientDistDir));
  app.get('*', (_req, res) => {
    res.sendFile(clientIndexHtml);
  });
} else {
  app.use((_req, res) => {
    return sendError(res, 'API endpoint not found', 404, 'ROUTE_NOT_FOUND');
  });
}

app.use(errorHandler);

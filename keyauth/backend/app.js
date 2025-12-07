const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const admin = require('firebase-admin');
const path = require('path');
const fs = require('fs');

require('dotenv').config();

const PORT = process.env.PORT || 3000;

const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT || '';
if (!serviceAccountPath || !fs.existsSync(serviceAccountPath)) {
  console.warn('⚠️ FIREBASE_SERVICE_ACCOUNT is not set or file does not exist. App will still run but Firebase Admin will not be initialized.');
} else {
  const serviceAccount = require(path.resolve(serviceAccountPath));
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });
}

const app = express();

// CORS ayarları - Netlify ve localhost için
app.use(cors({
  origin: [
    'https://yusufii.netlify.app',
    'http://localhost:3000',
    'http://localhost:8080',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:8080'
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-api-key', 'x-api-token']
}));

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

const apiKeyAuth = require('./middleware/apiKeyAuth');

// Simple middleware to verify Firebase ID token (if admin initialized)
async function verifyTokenMiddleware(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.replace(/^Bearer\s+/i, '');

  if (!token) return next(); // Allow anonymous for now

  if (!admin.apps.length) {
    console.warn('Firebase Admin not initialized: skipping token verification');
    return next();
  }

  try {
    const decoded = await admin.auth().verifyIdToken(token);
    req.user = decoded;
    next();
  } catch (err) {
    console.error('Token verification failed', err.message);
    return res.status(401).json({ success: false, message: 'Invalid token' });
  }
}

app.use(verifyTokenMiddleware);
app.use(apiKeyAuth);

// Routers
const usersRouter = require('./routes/users');
const licensesRouter = require('./routes/licenses');
const apiKeysRouter = require('./routes/apikeys');
const logsRouter = require('./routes/logs');
const statsRouter = require('./routes/stats');

app.use('/api/users', usersRouter);
app.use('/api/licenses', licensesRouter);
app.use('/api/apikeys', apiKeysRouter);
app.use('/api/logs', logsRouter);
app.use('/api/stats', statsRouter);

// Basic test route
app.get('/api/ping', (req, res) => {
  res.json({ ok: true, message: 'pong', baseUrl: 'https://yusufii.netlify.app' });
});

app.listen(PORT, () => {
  console.log(`Backend server listening at http://localhost:${PORT}`);
  console.log(`API Base URL: https://yusufii.netlify.app`);
});
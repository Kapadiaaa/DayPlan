import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';

import authRoutes from './routes/auth.js';
import taskRoutes from './routes/tasks.js';

const { PORT = 5000, MONGO_URI, JWT_SECRET, CLIENT_URL = 'http://localhost:5173' } = process.env;

if (!MONGO_URI || !JWT_SECRET) {
  console.error('MONGO_URI and JWT_SECRET must be set. Copy .env.example to .env and fill in the values.');
  process.exit(1);
}

const app = express();

// CLIENT_URL can hold several origins separated by commas,
// e.g. the Vercel production URL and localhost.
const allowedOrigins = CLIENT_URL.split(',').map((url) => url.trim().replace(/\/$/, ''));

app.use(
  cors({
    origin(origin, callback) {
      // No origin means a server-to-server call or a tool like curl.
      callback(null, !origin || allowedOrigins.includes(origin));
    },
  })
);
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'API is running' });
});

app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found.' });
});

// Central error handler. Express 5 forwards rejected promises from async
// route handlers here, so the routes don't need their own try/catch.
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'The request body is not valid JSON.' });
  }
  if (err.name === 'ValidationError') {
    const first = Object.values(err.errors)[0];
    return res.status(400).json({ message: first?.message || 'Some of the data is invalid.' });
  }
  if (err.name === 'CastError') {
    return res.status(404).json({ message: 'Task not found.' });
  }
  if (err.code === 11000) {
    return res.status(409).json({ message: 'An account with this email already exists.' });
  }

  console.error(err);
  res.status(500).json({ message: 'Something went wrong on the server. Please try again.' });
});

try {
  await mongoose.connect(MONGO_URI);
  console.log('MongoDB connected');
  app.listen(PORT, () => console.log(`API listening on http://localhost:${PORT}`));
} catch (err) {
  console.error('Could not connect to MongoDB:', err.message);
  process.exit(1);
}

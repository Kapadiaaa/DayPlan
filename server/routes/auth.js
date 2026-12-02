import { Router } from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const router = Router();

function signToken(user) {
  return jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

function readCredentials(body = {}) {
  return {
    name: String(body.name ?? '').trim(),
    email: String(body.email ?? '').trim().toLowerCase(),
    password: String(body.password ?? ''),
  };
}

router.post('/register', async (req, res) => {
  const { name, email, password } = readCredentials(req.body);

  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Please fill in your name, email and password.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters.' });
  }
  if (await User.exists({ email })) {
    return res.status(409).json({ message: 'An account with this email already exists.' });
  }

  const user = await User.create({ name, email, password });
  res.status(201).json({ token: signToken(user), user: user.toPublic() });
});

router.post('/login', async (req, res) => {
  const { email, password } = readCredentials(req.body);

  if (!email || !password) {
    return res.status(400).json({ message: 'Please enter your email and password.' });
  }

  const user = await User.findOne({ email }).select('+password');

  // Same message for both cases so the response doesn't reveal
  // which emails have accounts.
  if (!user || !(await user.checkPassword(password))) {
    return res.status(401).json({ message: 'Incorrect email or password.' });
  }

  res.json({ token: signToken(user), user: user.toPublic() });
});

export default router;

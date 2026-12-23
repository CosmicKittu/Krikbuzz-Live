import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { config } from '../config.js';
import { AppError } from '../errors.js';

const BCRYPT_ROUNDS = 10;
const TOKEN_TTL = '7d';

export function sanitizeUser(user) {
  return {
    id: String(user._id),
    email: user.email,
    name: user.name,
    role: user.role,
  };
}

export function signToken(user) {
  return jwt.sign(
    {
      email: user.email,
      name: user.name,
      role: user.role,
    },
    config.jwtSecret,
    {
      subject: String(user._id),
      expiresIn: TOKEN_TTL,
    }
  );
}

export async function signup({ email, password, name }) {
  const normalizedEmail = email.toLowerCase().trim();
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  try {
    const user = await User.create({
      email: normalizedEmail,
      passwordHash,
      name: name.trim(),
      role: 'fan',
    });

    return {
      token: signToken(user),
      user: sanitizeUser(user),
    };
  } catch (err) {
    if (err?.code === 11000) {
      throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists');
    }
    throw err;
  }
}

export async function login({ email, password }) {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail });

  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  return {
    token: signToken(user),
    user: sanitizeUser(user),
  };
}

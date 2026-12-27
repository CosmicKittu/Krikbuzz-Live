import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnvPath = path.resolve(__dirname, '../../.env');
dotenv.config({ path: rootEnvPath });
dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/krikbuzz'),
  JWT_SECRET: z
    .string()
    .min(16, 'JWT_SECRET must be at least 16 characters')
    .default('dev-only-jwt-secret-change-me'),
  CLIENT_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  ADMIN_EMAIL: z.string().email().default('admin@krikbuzz.live'),
  ADMIN_PASSWORD: z.string().min(8).default('changeme123'),
  LLM_API_KEY: z.string().optional().default(''),
  LLM_MODEL: z.string().min(1).default('nvidia/nemotron-3.5-lightning-30b-a3b'),
  LLM_BASE_URL: z.string().url().default('https://integrate.api.nvidia.com/v1'),
  BALL_INTERVAL_MS: z.coerce.number().int().min(100).max(60_000).default(2500),
  DEMO_OVERS: z.coerce.number().int().min(1).max(50).default(20),
  SPORTSDB_API_KEY: z.string().min(1).default('123'),
  REDIS_URL: z.string().optional().default(''),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(0),
});

export function loadConfig(env = process.env) {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  const data = parsed.data;
  if (data.NODE_ENV === 'production' && data.JWT_SECRET === 'dev-only-jwt-secret-change-me') {
    throw new Error('JWT_SECRET must be explicitly set in production');
  }

  return Object.freeze({
    nodeEnv: data.NODE_ENV,
    port: data.PORT,
    mongodbUri: data.MONGODB_URI,
    jwtSecret: data.JWT_SECRET,
    clientOrigin: data.CLIENT_ORIGIN,
    adminEmail: data.ADMIN_EMAIL.toLowerCase(),
    adminPassword: data.ADMIN_PASSWORD,
    llmApiKey: data.LLM_API_KEY,
    llmModel: data.LLM_MODEL,
    llmBaseUrl: data.LLM_BASE_URL.replace(/\/+$/, ''),
    ballIntervalMs: data.BALL_INTERVAL_MS,
    demoOvers: data.DEMO_OVERS,
    sportsDbApiKey: data.SPORTSDB_API_KEY,
    redisUrl: data.REDIS_URL,
    trustProxyHops: data.TRUST_PROXY_HOPS,
  });
}

export const config = loadConfig();

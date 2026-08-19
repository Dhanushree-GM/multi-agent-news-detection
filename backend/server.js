import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import axios from 'axios';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

import db from './db.js';
import { runMultiAgentVerification, checkOllamaStatus, MAX_INPUT_CHARS } from './agents.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });

/**
 * Required environment variables. Server refuses to boot if any are missing in
 * production. In development, sensible defaults are applied for non-secret values.
 */
const REQUIRED_ENV = ['JWT_SECRET'];
const DEV_DEFAULTS = {
  PORT: '3000',
  HOST: '0.0.0.0',
  OLLAMA_HOST: 'http://localhost:11434',
  OLLAMA_MODEL: 'llama3.2',
};

for (const key of REQUIRED_ENV) {
  if (!process.env[key] || process.env[key].length < 16) {
    console.error(`FATAL: environment variable ${key} is missing or too short (min 16 chars).`);
    console.error(`Set it in backend/.env before starting the server.`);
    process.exit(1);
  }
}

const app = express();
const port = process.env.PORT || DEV_DEFAULTS.PORT;
const host = process.env.HOST || DEV_DEFAULTS.HOST;
const OLLAMA_HOST = process.env.OLLAMA_HOST || DEV_DEFAULTS.OLLAMA_HOST;
const PUBLIC_URL = process.env.PUBLIC_URL || null;
const JWT_SECRET = process.env.JWT_SECRET;

const ALLOWED_ORIGINS = [
  'https://multi-agent-news-detection.vercel.app',
  'http://localhost:5173',
  'http://localhost:3000',
];

const corsOptions = {
  origin(origin, callback) {
    // Allow requests with no origin (curl, mobile apps, Postman).
    if (!origin) return callback(null, true);
    if (origin.endsWith('.vercel.app')) return callback(null, true);
    if (origin.includes('ngrok-free.app') || origin.includes('ngrok.io') || origin.includes('ngrok.app')) {
      return callback(null, true);
    }
    if (ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
    callback(new Error(`CORS policy: origin '${origin}' not allowed`));
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'ngrok-skip-browser-warning'],
  credentials: true,
};

app.use(cors(corsOptions));
app.use(express.json());

/**
 * Express middleware: validates the Bearer JWT and attaches `req.user`.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ error: 'Access denied. Please log in.' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Session expired. Please log in again.' });
    req.user = user;
    next();
  });
};

/**
 * Strips HTML tags, scripts, and styles to produce plain text for LLM input.
 * @param {string} html
 * @returns {string}
 */
function htmlToPlainText(html) {
  return String(html || '')
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Two-stage article extraction: Jina Reader (markdown-optimised) then direct
 * HTTP fetch + HTML-to-text. Throws when both fail or yield too little content.
 * @param {string} url
 * @returns {Promise<string>}
 */
async function extractArticleText(url) {
  try {
    const jinaResponse = await axios.get(`https://r.jina.ai/${url}`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) NewsVerifier/1.0' },
      timeout: 10000,
    });
    const text = jinaResponse.data || '';
    if (text.length >= 100) return text;
  } catch (err) {
    // Fall through to direct fetch.
  }

  const directResponse = await axios.get(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
    },
    timeout: 10000,
  });
  const extracted = htmlToPlainText(directResponse.data);
  if (!extracted || extracted.length < 100) {
    throw new Error('Extracted text too short or empty.');
  }
  return extracted;
}

/**
 * Persists a verification record for the authenticated user. Logs but does not
 * throw on DB error — caller already has a response to send.
 * @param {{userId:number, type:string, content:string, result:object}} payload
 */
function persistVerification({ userId, type, content, result }) {
  db.run(
    `INSERT INTO verifications (user_id, type, content, verdict, score, summary, agents_json)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      userId,
      type,
      content,
      result.verdict,
      result.confidenceScore,
      result.summary,
      JSON.stringify(result.agents),
    ],
    (err) => {
      if (err) console.error('Failed to save to history:', err.message);
    },
  );
}

// --- Health Check Routes (Public, No Auth) ---

app.get('/api/health', async (_req, res) => {
  const ollamaStatus = await checkOllamaStatus();
  res.json({
    status: 'ok',
    provider: ollamaStatus.connected ? 'ollama' : 'mock_fallback',
    ollamaConnected: ollamaStatus.connected,
    model: ollamaStatus.targetModel,
    publicUrl: PUBLIC_URL,
    message: ollamaStatus.connected
      ? `Connected to Ollama (${ollamaStatus.targetModel})`
      : 'Ollama offline. Agent pipeline using Mock Fallback engine.',
  });
});

app.get('/api/health/ollama', async (_req, res) => {
  res.json(await checkOllamaStatus());
});

// --- Auth Routes ---

app.post('/api/signup', async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required.' });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    db.run(
      'INSERT INTO users (username, password) VALUES (?, ?)',
      [username, hashedPassword],
      function (err) {
        if (err) {
          if (err.message.includes('UNIQUE constraint failed')) {
            return res.status(400).json({ error: 'Username already exists.' });
          }
          console.error('Signup DB error:', err.message);
          return res.status(500).json({ error: 'Database error.' });
        }
        res.json({ success: true, message: 'User created successfully.' });
      },
    );
  } catch (err) {
    console.error('Signup bcrypt failure:', err.message);
    res.status(500).json({ error: 'Failed to create user.' });
  }
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};

  db.get('SELECT * FROM users WHERE username = ?', [username], async (err, user) => {
    if (err) return res.status(500).json({ error: 'Database error.' });
    if (!user) return res.status(400).json({ error: 'User not found.' });

    try {
      const validPassword = await bcrypt.compare(password, user.password);
      if (!validPassword) return res.status(400).json({ error: 'Invalid password.' });

      const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '24h' });
      res.json({ token, username: user.username });
    } catch (compareErr) {
      console.error('Password compare error:', compareErr.message);
      res.status(500).json({ error: 'Authentication failure.' });
    }
  });
});

// --- Verification Route (Secured) ---

app.post('/api/verify', authenticateToken, async (req, res) => {
  const { text, url } = req.body || {};
  if (!text && !url) {
    return res.status(400).json({ error: 'Text or URL is required for verification.' });
  }

  let textToVerify = text;

  if (url && !text) {
    try {
      textToVerify = await extractArticleText(url);
    } catch (error) {
      console.error('--- SCRAPING CRITICAL FAILURE ---');
      console.error('Target URL:', url);
      console.error('Error:', error.message);
      return res.status(400).json({
        error: "Scraping Failed: This news site is blocking automated tools. Please copy the article text and click 'Paste Text' to verify it manually.",
      });
    }
  }

  if (textToVerify && textToVerify.length > MAX_INPUT_CHARS) {
    console.warn(`Text truncated from ${textToVerify.length} to ${MAX_INPUT_CHARS} characters to prevent API rate limits.`);
    textToVerify = textToVerify.substring(0, MAX_INPUT_CHARS);
  }

  try {
    const result = await runMultiAgentVerification(textToVerify);
    persistVerification({
      userId: req.user.id,
      type: url ? 'URL' : 'Text',
      content: url || text,
      result,
    });
    res.json(result);
  } catch (error) {
    console.error('Error during verification:', error.message);
    res.status(500).json({ error: error.message || 'An error occurred during verification.' });
  }
});

// --- History Routes ---

app.get('/api/history', authenticateToken, (req, res) => {
  db.all(
    'SELECT * FROM verifications WHERE user_id = ? ORDER BY timestamp DESC',
    [req.user.id],
    (err, rows) => {
      if (err) return res.status(500).json({ error: 'Failed to fetch history.' });
      res.json(rows);
    },
  );
});

app.delete('/api/history/:id', authenticateToken, (req, res) => {
  const { id } = req.params;
  db.run(
    'DELETE FROM verifications WHERE id = ? AND user_id = ?',
    [id, req.user.id],
    function (err) {
      if (err) return res.status(500).json({ error: 'Failed to delete record.' });
      if (this.changes === 0) return res.status(404).json({ error: 'Record not found.' });
      res.json({ success: true, message: 'Record deleted successfully.' });
    },
  );
});

app.delete('/api/history', authenticateToken, (req, res) => {
  db.run(
    'DELETE FROM verifications WHERE user_id = ?',
    [req.user.id],
    function (err) {
      if (err) return res.status(500).json({ error: 'Failed to clear history.' });
      res.json({ success: true, message: 'History cleared successfully.', count: this.changes });
    },
  );
});

app.listen(port, host, () => {
  console.log(`Verification backend listening on http://${host}:${port}`);
  console.log(`Health check endpoint: http://localhost:${port}/api/health`);
  console.log(`Ollama host: ${OLLAMA_HOST}`);
  if (PUBLIC_URL) console.log(`Public ngrok URL: ${PUBLIC_URL}`);
});

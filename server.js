import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import sqlite3 from 'sqlite3';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data.db');
const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_me_at_least_32_chars';
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
const ADMIN_ACTION_TOKEN = process.env.ADMIN_ACTION_TOKEN || JWT_SECRET;
const PUBLIC_BASE_URL = process.env.PUBLIC_BASE_URL || `http://localhost:${PORT}`;

// ===== API KEYS =====
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';
const OPENAI_TEMPERATURE = 0.25;

const PERPLEXITY_API_KEY = process.env.PERPLEXITY_API_KEY || '';
const PERPLEXITY_MODEL = process.env.PERPLEXITY_MODEL || 'llama-3.1-sonar-small-128k-online';

// Use Perplexity if available, else OpenAI, else fallback
function getAiProvider() {
  if (PERPLEXITY_API_KEY) return 'perplexity';
  if (OPENAI_API_KEY) return 'openai';
  return 'fallback';
}

const NODE_ENV = process.env.NODE_ENV || 'development';
const IS_PRODUCTION = NODE_ENV === 'production';
const JSON_BODY_LIMIT = '128kb';
const AUTH_RATE_WINDOW_MS = 10 * 60 * 1000;
const AUTH_RATE_MAX = 80;
const AI_RATE_WINDOW_MS = 60 * 1000;
const AI_RATE_MAX = 60;

// ===== CORS & ORIGINS =====
const DEFAULT_ALLOWED_ORIGINS = [
  `http://localhost:${PORT}`,
  `http://127.0.0.1:${PORT}`,
  'http://localhost:5500',
  'http://127.0.0.1:5500',
  'http://localhost:5501',
  'http://127.0.0.1:5501',
  'https://smartquiz.uz',
  'https://www.smartquiz.uz'
];
const ALLOWED_ORIGINS = new Set(
  (process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',')
    : DEFAULT_ALLOWED_ORIGINS
  ).map(s => s.trim()).filter(Boolean)
);

function getClientIp(req) {
  return String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()
    || req.socket?.remoteAddress || req.ip || 'unknown';
}

function isOriginAllowed(origin) {
  if (!origin) return true;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  if (!IS_PRODUCTION) {
    try {
      const h = new URL(origin).hostname.toLowerCase();
      if (h === 'localhost' || h === '127.0.0.1' || h === '::1') return true;
    } catch { return false; }
  }
  return false;
}

// ===== SECURITY HEADERS =====
function setSecurityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy', [
    "default-src 'self' https: data: blob:",
    "script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com https://cdn.jsdelivr.net",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com",
    "font-src 'self' data: https://fonts.gstatic.com https://cdnjs.cloudflare.com",
    "img-src 'self' data: https:",
    "connect-src 'self' http://localhost:3000 http://127.0.0.1:3000 https://api.openai.com https://api.perplexity.ai https://api.duckduckgo.com https://en.wikipedia.org https://*.wikipedia.org https://opentdb.com",
    "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com",
    "object-src 'none'",
    "base-uri 'self'"
  ].join('; '));
  next();
}

// ===== RATE LIMITER =====
function createRateLimiter({ windowMs, max, keyPrefix }) {
  const store = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [k, v] of store) if (v.expiresAt <= now) store.delete(k);
  }, 60000).unref?.();

  return (req, res, next) => {
    const now = Date.now();
    const key = `${keyPrefix}:${getClientIp(req)}`;
    const cur = store.get(key);
    if (!cur || cur.expiresAt <= now) {
      store.set(key, { count: 1, expiresAt: now + windowMs });
      return next();
    }
    cur.count += 1;
    if (cur.count > max) {
      const retry = Math.max(1, Math.ceil((cur.expiresAt - now) / 1000));
      res.setHeader('Retry-After', String(retry));
      return res.status(429).json({ error: 'Too many requests.' });
    }
    return next();
  };
}

// ===== MIDDLEWARE =====
app.disable('x-powered-by');
app.use(express.json({ limit: JSON_BODY_LIMIT }));
app.use(express.urlencoded({ extended: false, limit: JSON_BODY_LIMIT }));
app.use(setSecurityHeaders);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && isOriginAllowed(origin)) {
    res.header('Access-Control-Allow-Origin', origin);
    res.header('Vary', 'Origin');
  }
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') {
    if (origin && !isOriginAllowed(origin)) return res.status(403).json({ error: 'Origin not allowed' });
    return res.sendStatus(204);
  }
  if (origin && !isOriginAllowed(origin)) return res.status(403).json({ error: 'Origin not allowed' });
  return next();
});

app.use('/api/auth', createRateLimiter({ windowMs: AUTH_RATE_WINDOW_MS, max: AUTH_RATE_MAX, keyPrefix: 'auth' }));
app.use('/api/ai', createRateLimiter({ windowMs: AI_RATE_WINDOW_MS, max: AI_RATE_MAX, keyPrefix: 'ai' }));

app.use(express.static(__dirname, {
  etag: true,
  setHeaders: (res, filePath) => {
    const lower = filePath.toLowerCase();
    if (lower.endsWith('.html')) res.setHeader('Cache-Control', 'no-store');
    else if (lower.endsWith('.js') || lower.endsWith('.css')) res.setHeader('Cache-Control', 'public, max-age=60');
    else res.setHeader('Cache-Control', 'public, max-age=300');
  }
}));

// ===== DATABASE =====
const db = new sqlite3.Database(DB_PATH);
const run = (sql, p = []) => new Promise((res, rej) => db.run(sql, p, function(err) { err ? rej(err) : res(this); }));
const get = (sql, p = []) => new Promise((res, rej) => db.get(sql, p, (err, row) => err ? rej(err) : res(row)));
const all = (sql, p = []) => new Promise((res, rej) => db.all(sql, p, (err, rows) => err ? rej(err) : res(rows)));

async function initDb() {
  await run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, phone TEXT,
    password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user',
    plan TEXT NOT NULL DEFAULT 'free',
    ai_used_date TEXT, ai_used_count INTEGER DEFAULT 0, created_at TEXT NOT NULL
  )`);
  
  await run(`CREATE TABLE IF NOT EXISTS quiz_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL,
    score INTEGER, total INTEGER, percent INTEGER, time TEXT, category TEXT,
    created_at TEXT NOT NULL, FOREIGN KEY(user_id) REFERENCES users(id)
  )`);
  
  await run(`CREATE TABLE IF NOT EXISTS premium_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL,
    plan TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL, approved_at TEXT,
    FOREIGN KEY(user_id) REFERENCES users(id)
  )`);

  // ===== YANGI JADVALLAR =====
  
  // Foydalanuvchi yaratgan testlar
  await run(`CREATE TABLE IF NOT EXISTS user_tests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    creator_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    category TEXT NOT NULL DEFAULT 'General',
    difficulty TEXT DEFAULT 'medium',
    total_questions INTEGER DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    is_active INTEGER DEFAULT 1,
    FOREIGN KEY(creator_id) REFERENCES users(id)
  )`);

  // Test savollari
  await run(`CREATE TABLE IF NOT EXISTS test_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    test_id INTEGER NOT NULL,
    question_number INTEGER,
    question TEXT NOT NULL,
    option_a TEXT NOT NULL,
    option_b TEXT NOT NULL,
    option_c TEXT NOT NULL,
    option_d TEXT NOT NULL,
    correct_answer TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY(test_id) REFERENCES user_tests(id)
  )`);

  // Test natijalar
  await run(`CREATE TABLE IF NOT EXISTS test_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    test_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    score INTEGER,
    total INTEGER,
    percent INTEGER,
    xp_earned INTEGER DEFAULT 0,
    completed_at TEXT NOT NULL,
    FOREIGN KEY(test_id) REFERENCES user_tests(id),
    FOREIGN KEY(user_id) REFERENCES users(id)
  )`);

  // Foydalanuvchi XP/Coin
  await run(`CREATE TABLE IF NOT EXISTS user_coins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE,
    total_xp INTEGER DEFAULT 0,
    coins INTEGER DEFAULT 0,
    updated_at TEXT NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id)
  )`);
}

// ===== JWT AUTH =====
function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, plan: user.plan, name: user.name },
    JWT_SECRET, { expiresIn: '7d' }
  );
}

function authRequired(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try { req.user = jwt.verify(token, JWT_SECRET); return next(); }
  catch { return res.status(401).json({ error: 'Invalid token' }); }
}

function adminOnly(req, res, next) {
  if (!req.user || req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  return next();
}

function todayKey() { return new Date().toISOString().slice(0, 10); }
function normalizeText(v) { return String(v || '').replace(/\s+/g, ' ').trim(); }
function shortText(v, max = 900) {
  const s = normalizeText(v);
  return s.length <= max ? s : s.slice(0, max - 1).trimEnd() + '...';
}

// ===== SUBJECT FILTER =====
const SUBJECT_KEYWORDS = [
  'fan','fanlar','subject','dars','lesson','mavzu','test','quiz','imtihon','exam','dtm','sat','ielts','cefr',
  'matem','math','algebra','geometry','geometri','trigon','calculus','integral','derivative',
  'fizik','physics','kimyo','chemistry','biolog','biology','science','astronomy','geograf','geography',
  'tarix','history','adabiyot','literature','gramm','grammar','english','ingliz','til','language',
  'it','kompyuter','computer','coding','code','kod','dastur','programming','algorithm','algoritm',
  'sql','database','python','javascript','java','html','css','react','node','api',
  'machine learning','suniy intellekt',"sun'iy intellekt",'ai','capital','poytaxt','universitet','university','otm',
  'kimyoviy','fizikaviy','biologik','geografik','tarixiy','matematik',
  'formula','qonun','nazariya','teorema','lemma','aksioma'
];

function isSubjectQuestion(message) {
  const p = normalizeText(message).toLowerCase();
  if (!p) return false;
  if (/\d+\s*[\+\-*/^=]\s*\d+/.test(p)) return true;
  return SUBJECT_KEYWORDS.some(kw => p.includes(kw));
}

function subjectOnlyReply(lang = 'uz') {
  const map = {
    uz: "Men faqat fanlar bo'yicha yordam beraman: matematika, fizika, kimyo, biologiya, tarix, tillar, IT. Savolingizni aniqroq yozing.",
    en: 'I help with academic subjects only: math, physics, chemistry, biology, history, languages, IT.',
    ru: 'Я отвечаю только по учебным предметам: математика, физика, химия, биология, история, языки, IT.',
    es: 'Solo respondo sobre materias: matemáticas, física, química, biología, historia, idiomas, IT.'
  };
  return map[lang] || map.uz;
}

function normalizeLang(v) {
  const l = String(v||'').toLowerCase();
  return ['uz','en','ru','es'].includes(l) ? l : 'uz';
}

// ===== PERPLEXITY AI =====
async function askPerplexity({ message, history = [], lang = 'uz' }) {
  if (!PERPLEXITY_API_KEY) return null;

  const systemPrompt = `You are SmartQuiz AI assistant for students in Uzbekistan. 
Answer only educational/academic questions (math, science, history, languages, IT, exam prep).
Be concise, accurate, step-by-step when needed.
Respond in ${lang === 'uz' ? 'Uzbek' : lang === 'ru' ? 'Russian' : lang === 'es' ? 'Spanish' : 'English'}.
Use web search results to give accurate, up-to-date answers.
If question is not educational, politely decline in one sentence.`;

  const messages = [
    { role: 'system', content: systemPrompt },
    ...history.slice(-8).map(h => ({ role: h.role, content: h.content })),
    { role: 'user', content: message }
  ];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);

  try {
    const res = await fetch('https://api.perplexity.ai/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${PERPLEXITY_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: PERPLEXITY_MODEL,
        messages,
        max_tokens: 1024,
        temperature: 0.2,
        search_domain_filter: ['wikipedia.org', 'khanacademy.org', '.edu', '.gov'],
        return_images: false,
        return_related_questions: false,
        search_recency_filter: 'month'
      }),
      signal: controller.signal
    });

    if (!res.ok) {
      console.error('Perplexity error:', res.status);
      return null;
    }

    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content;
    if (!text) return null;

    const citations = Array.isArray(data?.citations) ? data.citations : [];
    const sources = citations.slice(0, 3).map(url => ({
      title: new URL(url).hostname,
      url,
      domain: new URL(url).hostname
    }));

    return { reply: normalizeText(text), sources, provider: 'perplexity' };
  } catch (err) {
    console.error('Perplexity fetch failed:', err.message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// ===== OPENAI GPT =====
async function askOpenAI({ message, history = [], lang = 'uz' }) {
  if (!OPENAI_API_KEY) return null;

  const systemPrompt = `You are SmartQuiz AI tutor for students.
Answer only educational questions (math, physics, chemistry, biology, history, languages, IT, exam prep).
Be accurate, concise, and use step-by-step explanations.
Respond in ${lang === 'uz' ? 'Uzbek' : lang === 'ru' ? 'Russian' : lang === 'es' ? 'Spanish' : 'English'}.`;

  const messages = [
    { role: 'system', content: systemPrompt },
    ...history.slice(-8),
    { role: 'user', content: message }
  ];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: OPENAI_MODEL,
        messages,
        max_tokens: 1024,
        temperature: OPENAI_TEMPERATURE
      }),
      signal: controller.signal
    });

    if (!res.ok) {
      console.error('OpenAI error:', res.status);
      return null;
    }

    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content;
    if (!text) return null;

    return { reply: normalizeText(text), sources: [], provider: 'openai' };
  } catch (err) {
    console.error('OpenAI fetch failed:', err.message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// ===== WIKIPEDIA FALLBACK =====
async function fetchWikipediaAnswer(query) {
  try {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=2&namespace=0&format=json&origin=*`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);

    const searchRes = await fetch(searchUrl, { signal: controller.signal });
    clearTimeout(timer);
    if (!searchRes.ok) return null;

    const searchData = await searchRes.json();
    const title = searchData?.[1]?.[0];
    if (!title) return null;

    const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
    const sumRes = await fetch(summaryUrl);
    if (!sumRes.ok) return null;

    const sumData = await sumRes.json();
    if (!sumData?.extract) return null;

    return {
      reply: shortText(sumData.extract, 600),
      sources: [{ title, url: sumData?.content_urls?.desktop?.page || '', domain: 'wikipedia.org' }],
      provider: 'wikipedia'
    };
  } catch {
    return null;
  }
}

// ===== SMART AI ROUTER =====
async function getAiReply({ message, history = [], lang = 'uz' }) {
  const perplexityResult = await askPerplexity({ message, history, lang });
  if (perplexityResult?.reply) {
    console.log('✓ Perplexity AI replied');
    return perplexityResult;
  }

  const openaiResult = await askOpenAI({ message, history, lang });
  if (openaiResult?.reply) {
    console.log('✓ OpenAI replied');
    return openaiResult;
  }

  const wikiResult = await fetchWikipediaAnswer(message);
  if (wikiResult?.reply) {
    console.log('✓ Wikipedia fallback');
    return wikiResult;
  }

  console.log('⚠ Local fallback used');
  return { reply: buildLocalReply(message, lang), sources: [], provider: 'local' };
}

function buildLocalReply(message, lang = 'uz') {
  const m = message.toLowerCase();
  if (m.includes('salom') || m.includes('hello') || m.includes('привет')) {
    return lang === 'uz' ? "Salom! Savol bering, yordam beraman." : "Hello! Ask me anything.";
  }
  if (m.includes('matem') || m.includes('algebra')) {
    return "Matematika uchun: 1) Nazariya o'qing 2) Misollar ishlang 3) Xatolarni tahlil qiling. Qaysi mavzuda yordam kerak?";
  }
  if (m.includes('ingliz') || m.includes('english') || m.includes('ielts')) {
    return "IELTS tayyorgarligi: Reading 20 min + Listening 20 min + Writing mashqi + 10 ta vocab. Har kuni takrorlang.";
  }
  if (m.includes('fizik') || m.includes('physics')) {
    return "Fizika: formulalarni tushunib yodlang, masalalar yeching, har mavzudan test ishlang.";
  }
  if (m.includes('kimyo') || m.includes('chem')) {
    return "Kimyo: elementlar jadvali, reaksiyalar, mollar hisoblash. Qaysi mavzu?";
  }
  if (m.includes('reja') || m.includes('plan')) {
    return "7 kunlik reja: 1)Mavzu o'rganish 2)Misollar 3)Test 4)Xatolar tahlili 5)Takrorlash 6)Aralash test 7)Yakun";
  }
  return lang === 'uz'
    ? "Savolingizni aniqroq yozing (masalan: 'kvadrat tenglama yechish', 'IELTS reading strategiyasi')."
    : "Please be more specific about your question.";
}

// ===== QUIZ QUESTIONS PROXY =====
app.get('/api/quiz/questions', async (req, res) => {
  const { category, difficulty, amount = 10 } = req.query;
  try {
    let url = `https://opentdb.com/api.php?amount=${amount}&type=multiple`;
    if (category) url += `&category=${category}`;
    if (difficulty) url += `&difficulty=${difficulty}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);

    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    if (!response.ok) throw new Error('opentdb error');
    const data = await response.json();

    if (data.response_code !== 0 || !data.results?.length) {
      const url2 = `https://opentdb.com/api.php?amount=${amount}&type=multiple${category ? `&category=${category}` : ''}`;
      const r2 = await fetch(url2);
      const d2 = await r2.json();
      if (d2.response_code === 0 && d2.results?.length) {
        return res.json({ ok: true, questions: d2.results });
      }
      throw new Error('No questions');
    }

    return res.json({ ok: true, questions: data.results });
  } catch (err) {
    console.error('Quiz API error:', err.message);
    return res.json({ ok: true, questions: getBuiltinQuestions(category, difficulty, Number(amount)), fallback: true });
  }
});

function getBuiltinQuestions(category, difficulty, amount) {
  const questions = [
    {
      question: "What is 2 + 2?",
      correct_answer: "4",
      incorrect_answers: ["3", "5", "6"],
      category: "Mathematics",
      difficulty: "easy",
      type: "multiple"
    },
    {
      question: "What is the chemical symbol for water?",
      correct_answer: "H₂O",
      incorrect_answers: ["CO₂", "NaCl", "H₂SO₄"],
      category: "Science",
      difficulty: "easy",
      type: "multiple"
    },
    {
      question: "What is the speed of light?",
      correct_answer: "299,792,458 m/s",
      incorrect_answers: ["300,000,000 m/s", "150,000,000 m/s", "3,000,000 m/s"],
      category: "Science",
      difficulty: "medium",
      type: "multiple"
    },
    {
      question: "Who wrote Romeo and Juliet?",
      correct_answer: "William Shakespeare",
      incorrect_answers: ["Charles Dickens", "Jane Austen", "Mark Twain"],
      category: "Literature",
      difficulty: "easy",
      type: "multiple"
    },
    {
      question: "What is the capital of France?",
      correct_answer: "Paris",
      incorrect_answers: ["London", "Berlin", "Madrid"],
      category: "Geography",
      difficulty: "easy",
      type: "multiple"
    },
    {
      question: "What is Python?",
      correct_answer: "A programming language",
      incorrect_answers: ["A snake species only", "A database", "An operating system"],
      category: "IT",
      difficulty: "easy",
      type: "multiple"
    },
    {
      question: "What does HTML stand for?",
      correct_answer: "HyperText Markup Language",
      incorrect_answers: ["High Tech Modern Language", "Home Tool Markup Language", "HyperText Machine Language"],
      category: "IT",
      difficulty: "easy",
      type: "multiple"
    },
    {
      question: "What is the quadratic formula?",
      correct_answer: "x = (-b ± √(b²-4ac)) / 2a",
      incorrect_answers: ["x = b² - 4ac", "x = -b/2a", "x = (b ± √(b²+4ac)) / 2a"],
      category: "Mathematics",
      difficulty: "medium",
      type: "multiple"
    },
    {
      question: "Which planet is largest in our solar system?",
      correct_answer: "Jupiter",
      incorrect_answers: ["Saturn", "Neptune", "Earth"],
      category: "Science",
      difficulty: "easy",
      type: "multiple"
    },
    {
      question: "What is photosynthesis?",
      correct_answer: "Process by which plants make food using sunlight",
      incorrect_answers: ["Process of animal digestion", "Process of water evaporation", "Process of cell division"],
      category: "Biology",
      difficulty: "easy",
      type: "multiple"
    }
  ];
  return questions.slice(0, Math.min(amount, questions.length));
}

// ===== AI CHAT ENDPOINT =====
app.post('/api/ai/chat', async (req, res) => {
  try {
    const message = normalizeText(req.body?.message);
    if (!message) return res.status(400).json({ error: 'Message required' });
    if (message.length > 2000) return res.status(400).json({ error: 'Message too long' });

    const lang = normalizeLang(req.body?.lang);
    const history = (Array.isArray(req.body?.history) ? req.body.history : [])
      .filter(h => h?.role && h?.content)
      .slice(-10)
      .map(h => ({
        role: h.role === 'assistant' ? 'assistant' : 'user',
        content: shortText(h.content, 500)
      }));

    if (!isSubjectQuestion(message)) {
      return res.json({
        reply: subjectOnlyReply(lang),
        sources: [],
        provider: 'subject-guard',
        subjectOnly: true
      });
    }

    const result = await getAiReply({ message, history, lang });

    console.log(`[AI] Provider: ${result.provider} | Message: "${message.slice(0, 50)}"`);

    return res.json({
      reply: result.reply,
      sources: result.sources || [],
      provider: result.provider,
      model: result.provider === 'perplexity' ? PERPLEXITY_MODEL
            : result.provider === 'openai' ? OPENAI_MODEL
            : result.provider
    });
  } catch (err) {
    console.error('AI chat error:', err);
    return res.status(500).json({ error: 'AI service failed', reply: 'Xatolik yuz berdi, qayta urinib koʻring.' });
  }
});

// ===== AI HEALTH CHECK =====
app.get('/api/ai/health', (_req, res) => {
  return res.json({
    ok: true,
    provider: getAiProvider(),
    perplexityConfigured: Boolean(PERPLEXITY_API_KEY),
    openaiConfigured: Boolean(OPENAI_API_KEY),
    perplexityModel: PERPLEXITY_MODEL,
    openaiModel: OPENAI_MODEL
  });
});

// ===== TRUSTED ASK =====
app.post('/api/ai/trusted-ask', async (req, res) => {
  try {
    const message = normalizeText(req.body?.message);
    if (!message) return res.status(400).json({ error: 'Message required' });

    const lang = normalizeLang(req.body?.lang);
    if (!isSubjectQuestion(message)) {
      return res.json({ reply: subjectOnlyReply(lang), sources: [], subjectOnly: true });
    }

    const result = await getAiReply({ message, history: [], lang });
    return res.json({ reply: result.reply, sources: result.sources || [], provider: result.provider });
  } catch {
    return res.status(500).json({ error: 'Trusted AI failed' });
  }
});

// ===== AUTH ENDPOINTS =====
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, phone, password } = req.body || {};
    if (!name || !email || !password) return res.status(400).json({ error: 'Invalid data' });
    const emailNorm = String(email).toLowerCase().trim();
    const exists = await get('SELECT id FROM users WHERE email = ?', [emailNorm]);
    if (exists) return res.status(409).json({ error: "Bu email allaqachon ro'yxatdan o'tgan" });
    const role = ADMIN_EMAIL && emailNorm === ADMIN_EMAIL ? 'admin' : 'user';
    const password_hash = await bcrypt.hash(String(password), 10);
    const result = await run(
      'INSERT INTO users (name, email, phone, password_hash, role, plan, created_at) VALUES (?,?,?,?,?,?,?)',
      [name, emailNorm, phone || '', password_hash, role, 'free', new Date().toISOString()]
    );
    const user = { id: result.lastID, name, email: emailNorm, phone: phone || '', role, plan: 'free' };
    
    // XP account yaratish
    await run(
      'INSERT INTO user_coins (user_id, total_xp, coins, updated_at) VALUES (?,?,?,?)',
      [result.lastID, 0, 0, new Date().toISOString()]
    );
    
    return res.json({ token: signToken(user), user });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { emailOrPhone, password } = req.body || {};
    if (!emailOrPhone || !password) return res.status(400).json({ error: 'Invalid data' });
    const key = String(emailOrPhone).toLowerCase().trim();
    const user = await get('SELECT * FROM users WHERE email = ? OR phone = ?', [key, emailOrPhone]);
    if (!user) return res.status(401).json({ error: "Email/telefon yoki parol noto'g'ri" });
    const ok = await bcrypt.compare(String(password), user.password_hash);
    if (!ok) return res.status(401).json({ error: "Email/telefon yoki parol noto'g'ri" });
    if (ADMIN_EMAIL) {
      const desiredRole = user.email === ADMIN_EMAIL ? 'admin' : 'user';
      if (user.role !== desiredRole) {
        await run('UPDATE users SET role = ? WHERE id = ?', [desiredRole, user.id]);
        user.role = desiredRole;
      }
    }
    return res.json({
      token: signToken(user),
      user: { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role, plan: user.plan }
    });
  } catch {
    return res.status(500).json({ error: 'Server error' });
  }
});

app.get('/api/auth/me', authRequired, async (req, res) => {
  const user = await get('SELECT id, name, email, phone, role, plan FROM users WHERE id = ?', [req.user.id]);
  return res.json({ user });
});

// ===== YANGI TEST ENDPOINTS =====

// 1. TEST YARATISH - Foydalanuvchi o'zi test yaratadi
app.post('/api/tests/create', authRequired, async (req, res) => {
  try {
    const { title, description, category, difficulty, questions } = req.body || {};
    
    if (!title || !Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ error: 'Title va questions required' });
    }

    // Test jadvalga qo'shish
    const testResult = await run(
      'INSERT INTO user_tests (creator_id, title, description, category, difficulty, total_questions, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)',
      [
        req.user.id,
        title.slice(0, 200),
        description ? description.slice(0, 500) : '',
        category || 'General',
        difficulty || 'medium',
        questions.length,
        new Date().toISOString(),
        new Date().toISOString()
      ]
    );

    const testId = testResult.lastID;

    // Savollari qo'shish
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.question || !q.option_a || !q.option_b || !q.option_c || !q.option_d || !q.correct_answer) {
        continue;
      }
      await run(
        'INSERT INTO test_questions (test_id, question_number, question, option_a, option_b, option_c, option_d, correct_answer, created_at) VALUES (?,?,?,?,?,?,?,?,?)',
        [
          testId,
          i + 1,
          q.question.slice(0, 1000),
          q.option_a.slice(0, 500),
          q.option_b.slice(0, 500),
          q.option_c.slice(0, 500),
          q.option_d.slice(0, 500),
          q.correct_answer.toUpperCase(),
          new Date().toISOString()
        ]
      );
    }

    return res.json({
      ok: true,
      testId,
      message: 'Test muvaffaqiyatli yaratildi',
      title
    });
  } catch (err) {
    console.error('Test create error:', err);
    return res.status(500).json({ error: 'Test yaratishda xatolik' });
  }
});

// 2. TESTLAR RO'YXATI - Ishlash uchun testlar
app.get('/api/tests/list', authRequired, async (req, res) => {
  try {
    const { category, page = 1, limit = 10 } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    let query = 'SELECT id, creator_id, title, description, category, difficulty, total_questions, created_at FROM user_tests WHERE is_active = 1';
    let params = [];

    if (category) {
      query += ' AND category = ?';
      params.push(category);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(Number(limit), offset);

    const tests = await all(query, params);

    // Har test uchun creator nomi olish
    for (let test of tests) {
      const creator = await get('SELECT name FROM users WHERE id = ?', [test.creator_id]);
      test.creatorName = creator?.name || 'Unknown';
    }

    return res.json({ ok: true, tests });
  } catch (err) {
    console.error('Test list error:', err);
    return res.status(500).json({ error: 'Testlarni olishda xatolik' });
  }
});

// 3. SINGLE TEST - Bitta test ma'lumotlari va savollari
app.get('/api/tests/:testId', authRequired, async (req, res) => {
  try {
    const { testId } = req.params;

    const test = await get('SELECT * FROM user_tests WHERE id = ?', [testId]);
    if (!test) return res.status(404).json({ error: 'Test topilmadi' });

    const questions = await all('SELECT * FROM test_questions WHERE test_id = ? ORDER BY question_number', [testId]);

    const creator = await get('SELECT name FROM users WHERE id = ?', [test.creator_id]);

    return res.json({
      ok: true,
      test: {
        ...test,
        creatorName: creator?.name || 'Unknown',
        questions: questions.map(q => ({
          id: q.id,
          question_number: q.question_number,
          question: q.question,
          option_a: q.option_a,
          option_b: q.option_b,
          option_c: q.option_c,
          option_d: q.option_d,
          // correct_answer ni ko'rsatmayamiz (xavfsizlik uchun)
        }))
      }
    });
  } catch (err) {
    console.error('Test get error:', err);
    return res.status(500).json({ error: 'Testni olishda xatolik' });
  }
});

// 4. TEST NATIJASI - Foydalanuvchi test javoblarini yuboradi
app.post('/api/tests/:testId/submit', authRequired, async (req, res) => {
  try {
    const { testId } = req.params;
    const { answers } = req.body || {}; // answers = { 1: 'A', 2: 'B', ... }

    if (!answers || typeof answers !== 'object') {
      return res.status(400).json({ error: 'Answers required (object format)' });
    }

    // Test mavjudligini tekshirish
    const test = await get('SELECT * FROM user_tests WHERE id = ?', [testId]);
    if (!test) return res.status(404).json({ error: 'Test topilmadi' });

    // Savollari olish
    const questions = await all('SELECT id, question_number, correct_answer FROM test_questions WHERE test_id = ?', [testId]);
    if (questions.length === 0) return res.status(400).json({ error: 'Test savollari topilmadi' });

    // Ballarni hisoblash
    let score = 0;
    for (let q of questions) {
      const userAnswer = String(answers[q.question_number] || '').toUpperCase();
      if (userAnswer === q.correct_answer.toUpperCase()) {
        score++;
      }
    }

    const total = questions.length;
    const percent = Math.round((score / total) * 100);

    // XP hisoblash - to'g'ri javob = +10 XP
    let xpEarned = 0;
    if (percent >= 70) {
      xpEarned = Math.floor(10 + (percent / 100) * 10); // 70% = 10 XP, 100% = 20 XP
    } else if (percent >= 50) {
      xpEarned = 5; // 50-69% = 5 XP
    }

    // Test natijasini saqlash
    await run(
      'INSERT INTO test_results (test_id, user_id, score, total, percent, xp_earned, completed_at) VALUES (?,?,?,?,?,?,?)',
      [testId, req.user.id, score, total, percent, xpEarned, new Date().toISOString()]
    );

    // User coins chasini yangilash
    const userCoins = await get('SELECT * FROM user_coins WHERE user_id = ?', [req.user.id]);
    if (userCoins) {
      await run(
        'UPDATE user_coins SET total_xp = total_xp + ?, coins = coins + ?, updated_at = ? WHERE user_id = ?',
        [xpEarned, xpEarned, new Date().toISOString(), req.user.id]
      );
    }

    return res.json({
      ok: true,
      score,
      total,
      percent,
      xpEarned,
      message: percent >= 70 ? 'Ajoyib! Test muvaffaqiyatli!' : 'Qayta urinib ko\'ring!'
    });
  } catch (err) {
    console.error('Test submit error:', err);
    return res.status(500).json({ error: 'Test natijasini yuborishda xatolik' });
  }
});

// 5. FOYDALANUVCHI COINS/XP BALANS
app.get('/api/user/coins', authRequired, async (req, res) => {
  try {
    const coins = await get('SELECT total_xp, coins FROM user_coins WHERE user_id = ?', [req.user.id]);
    if (!coins) {
      // Agar hali account bo'lmasa
      return res.json({ total_xp: 0, coins: 0 });
    }
    return res.json(coins);
  } catch (err) {
    console.error('Coins error:', err);
    return res.status(500).json({ error: 'Coins olishda xatolik' });
  }
});

// 6. FOYDALANUVCHI TESTLAR STATISTIKASI
app.get('/api/user/test-stats', authRequired, async (req, res) => {
  try {
    // Yaratilgan testlar
    const createdTests = await get(
      'SELECT COUNT(*) as count, SUM(total_questions) as total_questions FROM user_tests WHERE creator_id = ?',
      [req.user.id]
    );

    // Ishlagan testlar
    const completedTests = await get(
      'SELECT COUNT(*) as count, AVG(percent) as avg_percent FROM test_results WHERE user_id = ?',
      [req.user.id]
    );

    return res.json({
      ok: true,
      created: {
        count: createdTests?.count || 0,
        questions: createdTests?.total_questions || 0
      },
      completed: {
        count: completedTests?.count || 0,
        avgPercent: Math.round(completedTests?.avg_percent || 0)
      }
    });
  } catch (err) {
    console.error('Stats error:', err);
    return res.status(500).json({ error: 'Statistika olishda xatolik' });
  }
});

// 7. LEADERBOARD - Eng ko'p XP toplaganlar
app.get('/api/leaderboard', async (_req, res) => {
  try {
    const rows = await all(
      `SELECT u.id, u.name, uc.total_xp, uc.coins FROM user_coins uc
       JOIN users u ON u.id = uc.user_id
       ORDER BY uc.total_xp DESC LIMIT 20`
    );

    const leaderboard = rows.map((r, i) => ({
      rank: i + 1,
      userId: r.id,
      name: r.name,
      xp: r.total_xp,
      coins: r.coins
    }));

    return res.json({ ok: true, leaderboard });
  } catch (err) {
    console.error('Leaderboard error:', err);
    return res.status(500).json({ error: 'Leaderboard olishda xatolik' });
  }
});

// ===== STATS =====
app.get('/api/stats', async (_req, res) => {
  const users = await get('SELECT COUNT(*) as count FROM users');
  const tests = await get('SELECT COUNT(*) as count FROM user_tests');
  const completed = await get('SELECT COUNT(*) as count FROM test_results');
  const avg = await get('SELECT AVG(percent) as avg FROM test_results');
  return res.json({
    userCount: users?.count || 0,
    testCount: tests?.count || 0,
    completedCount: completed?.count || 0,
    successRate: Math.round(avg?.avg || 0)
  });
});

// ===== SPA FALLBACK =====
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// ===== START =====
initDb().then(() => {
  app.listen(PORT, () => {
    console.log(`
╔══════════════════════════════════════════╗
║      MBSI Onlayn Akademiyasi Server v2.0            ║
║       O'zaro Test Sistema                 ║
╠══════════════════════════════════════════╣
║  URL: http://localhost:${PORT}             ║
║  AI Provider: ${getAiProvider().toUpperCase().padEnd(26)}║
║  Perplexity: ${PERPLEXITY_API_KEY ? '✓ READY' : '✗ Not configured'}              ║
║  OpenAI:     ${OPENAI_API_KEY ? '✓ READY' : '✗ Not configured'}              ║
╚══════════════════════════════════════════╝
    `);
  });
}).catch(err => {
  console.error('DB init failed:', err);
  process.exit(1);
});
// =====================================================
// SmartQuiz AI PATCH - script.js ga QO'SHING
// Bu funksiyalar mavjud funksiyalarni override qiladi
// =====================================================

// ===== QUIZ API - Server orqali (retry bilan) =====
async function fetchQuestionsFromServer(categoryId, difficulty, amount) {
  try {
    // Avval o'z serverimizdan so'raymiz (proxy + fallback bilan)
    const serverUrl = `${getServerBase()}/api/quiz/questions?category=${categoryId}&difficulty=${difficulty}&amount=${amount}`;
    const res = await fetch(serverUrl, { signal: AbortSignal.timeout(12000) });
    if (res.ok) {
      const data = await res.json();
      if (data.ok && data.questions?.length) {
        return data.questions;
      }
    }
  } catch {
    // Server yo'q, to'g'ridan opentdb ga murojaat qilamiz
  }

  // To'g'ridan opentdb
  const url = `https://opentdb.com/api.php?amount=${amount}&category=${categoryId}&difficulty=${difficulty}&type=multiple`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    const data = await res.json();
    if (data.response_code === 0 && data.results?.length) return data.results;
  } catch {}

  // Difficulty'siz retry
  try {
    const url2 = `https://opentdb.com/api.php?amount=${amount}&category=${categoryId}&type=multiple`;
    const res2 = await fetch(url2, { signal: AbortSignal.timeout(8000) });
    const data2 = await res2.json();
    if (data2.response_code === 0 && data2.results?.length) return data2.results;
  } catch {}

  throw new Error('Savollar yuklab bo\'lmadi');
}

// Server base URL aniqlash
function getServerBase() {
  // Agar server port 3000 da ishlasa
  const protocol = window.location.protocol;
  const host = window.location.hostname;
  // Go Live 5500/5501, lekin server 3000 da
  if (window.location.port === '5500' || window.location.port === '5501' || window.location.port?.startsWith('55')) {
    return `${protocol}//${host}:3000`;
  }
  return window.location.origin;
}

// ===== AI ENDPOINT ANIQLASH =====
function getAiEndpoints() {
  const base = getServerBase();
  return [
    `${base}/api/ai/chat`,
    'http://localhost:3000/api/ai/chat',
    'http://127.0.0.1:3000/api/ai/chat'
  ];
}

// ===== KUCHLI AI REPLY - Perplexity/OpenAI/Wikipedia zanjiri =====
async function getSmartAiReplyV2(prompt) {
  if (!isSubjectScopedPrompt(prompt)) {
    return t('ai_subject_only');
  }

  const lang = getLang();
  const history = getAiContextHistory(8);

  // Server orqali so'rov (Perplexity → OpenAI → Wikipedia zanjiri)
  const endpoints = getAiEndpoints();
  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: prompt, lang, history }),
        signal: AbortSignal.timeout(25000)
      });

      if (!res.ok) continue;
      const data = await res.json();

      if (data.reply) {
        // Manbalar bor bo'lsa qo'shamiz
        const sources = Array.isArray(data.sources) && data.sources.length
          ? '\n\n📚 Manba: ' + data.sources.slice(0,2).map(s => s.title || s.domain || s.url).join(', ')
          : '';

        const providerTag = data.provider === 'perplexity' ? ' 🔍' : data.provider === 'openai' ? ' 🤖' : '';
        return data.reply + sources + providerTag;
      }
    } catch {
      // Keyingi endpoint
    }
  }

  // Server ishlamasa, to'g'ridan Wikipedia
  try {
    const wikiAnswer = await fetchWikipediaAnswer(prompt);
    if (wikiAnswer) return wikiAnswer;
  } catch {}

  // Lokal fallback
  const localReply = generateAiReply(prompt, { strict: false });
  if (localReply) return localReply;

  return lang === 'uz'
    ? "Serverni ishga tushiring: `node server.js` yoki `npm start`"
    : "Please start the server: `node server.js`";
}

// Wikipedia to'g'ridan (server yo'q bo'lsa)
async function fetchWikipediaAnswer(prompt) {
  try {
    const q = encodeURIComponent(prompt.slice(0, 100));
    const searchRes = await fetch(
      `https://en.wikipedia.org/w/api.php?action=opensearch&search=${q}&limit=1&format=json&origin=*`,
      { signal: AbortSignal.timeout(8000) }
    );
    const searchData = await searchRes.json();
    const title = searchData?.[1]?.[0];
    if (!title) return null;

    const sumRes = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
      { signal: AbortSignal.timeout(8000) }
    );
    const sumData = await sumRes.json();
    if (!sumData?.extract) return null;

    const text = sumData.extract.length > 500
      ? sumData.extract.slice(0, 500) + '...'
      : sumData.extract;

    return `${text}\n\n📚 Manba: Wikipedia - ${title}`;
  } catch {
    return null;
  }
}

// ===== OVERRIDE: getSmartAiReply =====
// Bu funksiya script.js dagi eski versiyani almashtiradi
// Faylning pastiga qo'shing:
// window.getSmartAiReply = getSmartAiReplyV2;

// ===== AI SAVOL TEKSHIRISH - kengaytirilgan =====
const EXTRA_SUBJECT_KEYWORDS = [
  'nima', 'what is', 'qanday', 'how to', 'explain', 'tushuntir',
  'formula', 'qoida', 'rule', 'teorema', 'theorem', 'ta\'rif', 'definition',
  'misol', 'example', 'yech', 'solve', 'hisob', 'calculate', 'compute',
  'tarix', 'history', 'yil', 'year', 'kim', 'who', 'qachon', 'when',
  'necha', 'how many', 'qancha', 'how much'
];

// ===== AI CHAT SERVER HEALTH CHECK =====
async function checkAiServerHealth() {
  const statusEl = document.querySelector('.ai-status span:last-child');
  const dotEl = document.querySelector('.ai-dot');

  try {
    const base = getServerBase();
    const res = await fetch(`${base}/api/ai/health`, { signal: AbortSignal.timeout(5000) });
    if (res.ok) {
      const data = await res.json();
      if (statusEl) {
        if (data.perplexityConfigured) {
          statusEl.textContent = 'Perplexity AI ✓';
          if (dotEl) dotEl.style.background = '#10b981';
        } else if (data.openaiConfigured) {
          statusEl.textContent = 'OpenAI ✓';
          if (dotEl) dotEl.style.background = '#6366f1';
        } else {
          statusEl.textContent = 'Fallback Mode';
          if (dotEl) dotEl.style.background = '#f59e0b';
        }
      }
      return data;
    }
  } catch {
    if (statusEl) statusEl.textContent = 'Server offline (Go Live mode)';
    if (dotEl) dotEl.style.background = '#ef4444';
  }
  return null;
}

// ===== INITIALIZATION =====
// script.js dagi initApp() funksiyasidan keyin chaqiring
function initAiPatch() {
  // AI funksiyasini yangi versiya bilan almashtir
  window.getSmartAiReply = getSmartAiReplyV2;

  // Server health tekshiruv
  checkAiServerHealth();
  // Har 2 daqiqada tekshir
  setInterval(checkAiServerHealth, 120000);

  console.log('✓ SmartQuiz AI Patch loaded');
  console.log('Server base:', getServerBase());
}

// DOM tayyor bo'lganda ishga tushir
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAiPatch);
} else {
  initAiPatch();
}
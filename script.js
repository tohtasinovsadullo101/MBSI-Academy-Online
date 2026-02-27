// ===== SmartQuiz.uz — Main Script =====

function ensureGoLiveMode() {
    const hostOk = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const portOk = /^55\d+$/.test(window.location.port || '');
    if (hostOk && portOk) return true;

    document.body.innerHTML = `
        <div style="min-height:100vh;display:grid;place-items:center;background:#0f172a;color:#e2e8f0;font-family:Inter,Arial,sans-serif;padding:24px;text-align:center;">
            <div style="max-width:560px;border:1px solid rgba(148,163,184,.25);border-radius:16px;padding:24px;background:rgba(15,23,42,.75);">
                <h2 style="margin:0 0 10px;font-size:28px;">Bu loyiha faqat Go Live orqali ochiladi</h2>
                <p style="margin:0;opacity:.9;line-height:1.6;">VS Code ichida <strong>Go Live</strong> tugmasini bosing va saytni o'sha havola orqali oching.</p>
            </div>
        </div>
    `;
    return false;
}

// ===== PRELOADER =====
window.addEventListener('load', () => {
    if (!ensureGoLiveMode()) return;
    setTimeout(() => {
        document.getElementById('preloader').classList.add('hidden');
    }, 800);
    initApp().catch(() => {});
});

async function initApp() {
    initParticles();
    initScrollAnimations();
    initNavbar();
    initI18n();
    initAnalyticsSession();
    initTypingEffect();
    loadQuizzes();
    initCategoryFilter();
    loadYouTubeLessons();
    initVideoFilter();
    checkAuthState();
    renderKpiDashboard();
    initCountUp();
    initTelegramButtons();
    applySeasonalTheme();
    initLocalAI();
    initMentorSystem();
    initSkillTreeSystem();
    initCompetitionMode();
    initLearning3D();
    initCodeLab();
    registerOfflineSupport();
}

function getCompletedLessons() {
    return JSON.parse(localStorage.getItem('smartquiz_completed_lessons') || '[]');
}

function setCompletedLessons(items) {
    localStorage.setItem('smartquiz_completed_lessons', JSON.stringify(items));
}

const VIDEO_COMPLETE_XP = 36;

function getDefaultXpState() {
    return {
        total: 0,
        quiz: 0,
        video: 0,
        other: 0,
        log: []
    };
}

function normalizeXpNumber(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.round(n));
}

function getXpStorageKey() {
    return getScopedStorageKey('smartquiz_xp_state');
}

function getUserXpState() {
    try {
        const raw = JSON.parse(localStorage.getItem(getXpStorageKey()) || 'null');
        if (!raw || typeof raw !== 'object') return getDefaultXpState();
        const base = getDefaultXpState();
        return {
            total: normalizeXpNumber(raw.total),
            quiz: normalizeXpNumber(raw.quiz),
            video: normalizeXpNumber(raw.video),
            other: normalizeXpNumber(raw.other),
            log: Array.isArray(raw.log) ? raw.log.slice(0, 250) : base.log
        };
    } catch {
        return getDefaultXpState();
    }
}

function setUserXpState(state) {
    const next = {
        total: normalizeXpNumber(state?.total),
        quiz: normalizeXpNumber(state?.quiz),
        video: normalizeXpNumber(state?.video),
        other: normalizeXpNumber(state?.other),
        log: Array.isArray(state?.log) ? state.log.slice(0, 250) : []
    };
    localStorage.setItem(getXpStorageKey(), JSON.stringify(next));
}

function calculateQuizXp(result) {
    const percent = Math.max(0, Math.min(100, Number(result?.percent) || 0));
    const base = 24;
    const performance = Math.round(percent * 0.85);
    const bonus = percent >= 90 ? 16 : (percent >= 75 ? 10 : (percent >= 60 ? 6 : 0));
    return Math.max(20, base + performance + bonus);
}

function awardUserXp(amount, source = 'other', meta = {}) {
    const points = normalizeXpNumber(amount);
    if (!points) return 0;

    const state = getUserXpState();
    state.total += points;
    if (source === 'quiz') state.quiz += points;
    else if (source === 'video') state.video += points;
    else state.other += points;

    state.log.unshift({
        points,
        source: String(source || 'other'),
        at: new Date().toISOString(),
        meta: meta && typeof meta === 'object' ? meta : {}
    });
    if (state.log.length > 250) state.log.length = 250;

    setUserXpState(state);
    return points;
}

const ANALYTICS_KEY = 'smartquiz_analytics_events';
const VISITOR_ID_KEY = 'smartquiz_visitor_id';
const SESSION_ID_KEY = 'smartquiz_session_id';
const SESSION_START_KEY = 'smartquiz_session_started';
const ANALYTICS_MAX_EVENTS = 3000;

function getLocalDayKey(dateInput = new Date()) {
    const d = new Date(dateInput);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function getVisitorId() {
    const existing = localStorage.getItem(VISITOR_ID_KEY);
    if (existing) return existing;
    const id = `v_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(VISITOR_ID_KEY, id);
    return id;
}

function getSessionId() {
    const existing = sessionStorage.getItem(SESSION_ID_KEY);
    if (existing) return existing;
    const id = `s_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem(SESSION_ID_KEY, id);
    return id;
}

function getAnalyticsEvents() {
    try {
        const parsed = JSON.parse(localStorage.getItem(ANALYTICS_KEY) || '[]');
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function setAnalyticsEvents(items) {
    localStorage.setItem(ANALYTICS_KEY, JSON.stringify(items));
}

function getAnalyticsActorId() {
    const user = getCurrentUser();
    if (user) {
        const identity = user.email || user.phone || user.name || 'user';
        return `user:${String(identity).toLowerCase()}`;
    }
    return `visitor:${getVisitorId()}`;
}

function trackEvent(name, payload = {}) {
    if (!name) return;
    const events = getAnalyticsEvents();
    events.push({
        id: `e_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: String(name),
        ts: new Date().toISOString(),
        day: getLocalDayKey(),
        lang: getLang(),
        visitorId: getVisitorId(),
        actorId: getAnalyticsActorId(),
        sessionId: getSessionId(),
        payload
    });
    if (events.length > ANALYTICS_MAX_EVENTS) {
        events.splice(0, events.length - ANALYTICS_MAX_EVENTS);
    }
    setAnalyticsEvents(events);
    renderKpiDashboard();
}

function initAnalyticsSession() {
    if (sessionStorage.getItem(SESSION_START_KEY)) return;
    sessionStorage.setItem(SESSION_START_KEY, '1');
    trackEvent('session_start');
}

function eventNameToI18nKey(name) {
    const map = {
        session_start: 'kpi_event_session',
        login_success: 'kpi_event_login',
        register_success: 'kpi_event_register',
        ai_message_sent: 'kpi_event_ai',
        quiz_completed: 'kpi_event_quiz',
        video_completed: 'kpi_event_video',
        school_lead_submit: 'kpi_event_lead'
    };
    return map[name] || '';
}

function renderKpiDashboard() {
    const dauEl = document.getElementById('kpiDauValue');
    if (!dauEl) return;

    const wauEl = document.getElementById('kpiWauValue');
    const retEl = document.getElementById('kpiRetentionValue');
    const convEl = document.getElementById('kpiConversionValue');
    const aiEl = document.getElementById('kpiAiValue');
    const quizEl = document.getElementById('kpiQuizValue');
    const barsEl = document.getElementById('kpiLast7Bars');
    const recentEl = document.getElementById('kpiRecentEvents');

    const events = getAnalyticsEvents();
    const today = getLocalDayKey();
    const todayActors = new Set(events.filter((e) => e.day === today).map((e) => e.actorId));

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    const weekEvents = events.filter((e) => new Date(e.ts) >= sevenDaysAgo);
    const wauActors = new Set(weekEvents.map((e) => e.actorId));

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yKey = getLocalDayKey(yesterday);
    const yActors = new Set(events.filter((e) => e.day === yKey).map((e) => e.actorId));
    const retained = [...yActors].filter((actor) => todayActors.has(actor)).length;
    const retention = yActors.size ? Math.round((retained / yActors.size) * 100) : 0;

    const visitorSessions = new Set(events.filter((e) => e.name === 'session_start').map((e) => e.visitorId));
    const registeredVisitors = new Set(events.filter((e) => e.name === 'register_success').map((e) => e.visitorId));
    const conversion = visitorSessions.size ? Math.round((registeredVisitors.size / visitorSessions.size) * 100) : 0;

    const aiToday = events.filter((e) => e.day === today && e.name === 'ai_message_sent').length;
    const quizToday = events.filter((e) => e.day === today && e.name === 'quiz_completed').length;

    dauEl.textContent = String(todayActors.size);
    if (wauEl) wauEl.textContent = String(wauActors.size);
    if (retEl) retEl.textContent = `${retention}%`;
    if (convEl) convEl.textContent = `${conversion}%`;
    if (aiEl) aiEl.textContent = String(aiToday);
    if (quizEl) quizEl.textContent = String(quizToday);

    if (barsEl) {
        const dayKeys = [];
        for (let i = 6; i >= 0; i -= 1) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            dayKeys.push(getLocalDayKey(d));
        }
        const dayStats = dayKeys.map((key) => {
            const count = new Set(events.filter((e) => e.day === key).map((e) => e.actorId)).size;
            return { key, count };
        });
        const maxCount = Math.max(...dayStats.map((d) => d.count), 1);
        barsEl.innerHTML = dayStats.map((d) => {
            const height = Math.max(6, Math.round((d.count / maxCount) * 100));
            const label = d.key.slice(5);
            return `
                <div class="kpi-bar-item">
                    <div class="kpi-bar-track"><div class="kpi-bar-fill" style="height:${height}%"></div></div>
                    <span>${label}</span>
                    <strong>${d.count}</strong>
                </div>
            `;
        }).join('');
    }

    if (recentEl) {
        const recent = events.slice(-8).reverse();
        if (!recent.length) {
            recentEl.innerHTML = `<div class="kpi-empty">${escapeHtml(t('kpi_empty'))}</div>`;
        } else {
            recentEl.innerHTML = recent.map((event) => {
                const key = eventNameToI18nKey(event.name);
                const label = key ? t(key) : event.name;
                const time = new Date(event.ts).toLocaleString();
                return `
                    <div class="kpi-event-item">
                        <span class="name">${escapeHtml(label)}</span>
                        <span class="time">${escapeHtml(time)}</span>
                    </div>
                `;
            }).join('');
        }
    }
}

function getSchoolLeads() {
    try {
        const parsed = JSON.parse(localStorage.getItem('smartquiz_school_leads') || '[]');
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function setSchoolLeads(items) {
    localStorage.setItem('smartquiz_school_leads', JSON.stringify(items));
}

function handleSchoolLead(e) {
    if (e) e.preventDefault();
    const name = document.getElementById('schoolLeadName')?.value?.trim() || '';
    const org = document.getElementById('schoolLeadOrg')?.value?.trim() || '';
    const role = document.getElementById('schoolLeadRole')?.value?.trim() || '';
    const students = document.getElementById('schoolLeadStudents')?.value?.trim() || '';
    const phone = document.getElementById('schoolLeadPhone')?.value?.trim() || '';
    const email = document.getElementById('schoolLeadEmail')?.value?.trim() || '';
    const need = document.getElementById('schoolLeadNeed')?.value?.trim() || '';

    if (!name || !org || !role || !students || !phone || !email || !need) {
        showToast(t('b2b_error'), 'error');
        return;
    }

    const leads = getSchoolLeads();
    leads.unshift({
        id: `lead_${Date.now()}`,
        ts: new Date().toISOString(),
        name,
        org,
        role,
        students: Number(students) || 0,
        phone,
        email,
        need
    });
    if (leads.length > 300) leads.splice(300);
    setSchoolLeads(leads);
    trackEvent('school_lead_submit', { org, students: Number(students) || 0 });

    const form = document.getElementById('schoolLeadForm');
    if (form) form.reset();
    showToast(t('b2b_success'), 'success');
}

// ===== TELEGRAM BUTTONS =====
function initTelegramButtons() {
    const telegramUrl = 'https://t.me/tohtasinov10';
    document.querySelectorAll('.btn-telegram').forEach((btn) => {
        btn.addEventListener('click', () => {
            window.open(telegramUrl, '_blank', 'noopener,noreferrer');
        });
    });
}

function registerOfflineSupport() {
    if (!('serviceWorker' in navigator)) return;
    const host = window.location.hostname;
    const port = window.location.port || '';
    const isLocalHost = host === 'localhost' || host === '127.0.0.1';
    const isGoLivePort = /^55\d+$/.test(port);
    const allow = window.location.protocol === 'https:' || (isLocalHost && port === '3000');
    const clearLocalWorkersAndCache = () => {
        navigator.serviceWorker.getRegistrations()
            .then((regs) => Promise.all(regs.map((reg) => reg.unregister().catch(() => undefined))))
            .catch(() => undefined);
        if ('caches' in window) {
            caches.keys()
                .then((keys) => Promise.all(keys.filter((k) => k.startsWith('smartquiz-offline-')).map((k) => caches.delete(k))))
                .catch(() => undefined);
        }
    };
    if (!allow || isGoLivePort) {
        clearLocalWorkersAndCache();
        return;
    }
    const swUrl = `./sw.js?v=4`;
    let reloadedOnControllerChange = false;

    navigator.serviceWorker.getRegistrations()
        .then((regs) => Promise.all(regs.map((reg) => reg.update().catch(() => undefined))))
        .catch(() => undefined);

    navigator.serviceWorker.register(swUrl, { updateViaCache: 'none' })
        .then((reg) => {
            if (reg.waiting) {
                reg.waiting.postMessage({ type: 'SKIP_WAITING' });
            }
            reg.addEventListener('updatefound', () => {
                const worker = reg.installing;
                if (!worker) return;
                worker.addEventListener('statechange', () => {
                    if (worker.state === 'installed' && navigator.serviceWorker.controller) {
                        worker.postMessage({ type: 'SKIP_WAITING' });
                    }
                });
            });
        })
        .catch(() => undefined);

    navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (reloadedOnControllerChange) return;
        reloadedOnControllerChange = true;
        window.location.reload();
    });
}

// ===== LOCAL STORAGE AUTH SYSTEM =====
const MAX_AVATAR_DATA_URL_LENGTH = 2 * 1024 * 1024;

function normalizeAvatarDataUrl(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    if (!raw.startsWith('data:image/')) return '';
    if (raw.length > MAX_AVATAR_DATA_URL_LENGTH) return '';
    return raw.replace(/"/g, '');
}

function sanitizeUserRecord(user) {
    if (!user || typeof user !== 'object') return null;
    return {
        ...user,
        name: String(user.name || '').trim(),
        email: String(user.email || '').trim().toLowerCase(),
        phone: String(user.phone || '').trim(),
        avatar: normalizeAvatarDataUrl(user.avatar)
    };
}

function getUserInitials(name) {
    const clean = String(name || '').trim();
    if (!clean) return 'U';
    const parts = clean.split(/\s+/).filter(Boolean);
    if (!parts.length) return 'U';
    return parts.slice(0, 2).map((p) => p[0].toUpperCase()).join('');
}

function findUserIndex(users, user) {
    if (!Array.isArray(users) || !user) return -1;
    const email = String(user.email || '').trim().toLowerCase();
    const phone = String(user.phone || '').trim();
    return users.findIndex((item) => {
        const e = String(item?.email || '').trim().toLowerCase();
        const p = String(item?.phone || '').trim();
        return (email && e && e === email) || (phone && p && p === phone);
    });
}

function getUsers() {
    return JSON.parse(localStorage.getItem('smartquiz_users') || '[]');
}
function saveUsers(users) {
    localStorage.setItem('smartquiz_users', JSON.stringify(users));
}
function getCurrentUser() {
    return JSON.parse(localStorage.getItem('smartquiz_current_user') || 'null');
}
function setCurrentUser(user) {
    if (user) localStorage.setItem('smartquiz_current_user', JSON.stringify(sanitizeUserRecord(user)));
    else localStorage.removeItem('smartquiz_current_user');
}

// ===== I18N =====
const I18N = {
    uz: {
        nav_home: 'Bosh sahifa',
        nav_features: 'Afzalliklar',
        nav_quizzes: 'Testlar',
        nav_videos: 'Videodarslar',
        nav_top: 'Top',
        nav_stats: 'Statistika',
        nav_ai: 'AI',
        nav_premium: 'Premium',
        btn_login: 'Kirish',
        btn_start: 'Boshlash',
        hero_badge: "#1 Test Platformasi O'zbekistonda",
        hero_title: 'AI yordamida',
        hero_desc: "5 million+ o'quvchi va talabalar ishonchli platformasi. DTM, maktab va universitet imtihonlariga tayyorlaning.",
        stat_users: 'Foydalanuvchilar',
        stat_tests: 'Testlar',
        stat_success: 'Muvaffaqiyat',
        btn_free_start: 'Bepul boshlash',
        btn_ai: 'AI Generator',
        hero_trust: "2,400+ ta foydalanuvchi bugun qo'shildi",
        hero_trust_today: '{n}+ ta foydalanuvchi bugun qo\'shildi',
        features_badge: 'Afzalliklar',
        features_title: 'Nega aynan <span class="text-gradient">SmartQuiz</span>?',
        features_sub: 'Boshqa platformalardan farqli afzalliklarimiz',
        videos_badge: 'Videodarslar',
        videos_title: "YouTube orqali <span class=\"text-gradient\">o'rganish</span>",
        videos_sub: "Ustozlar bo'lmaganda ham o'rganishni davom ettiring",
        leader_badge: 'Reyting',
        leader_title: 'Top <span class="text-gradient">foydalanuvchilar</span>',
        leader_sub: "Eng yaxshi natijalarni ko'rsatayotgan o'quvchilar",
        userstats_badge: 'Statistika',
        userstats_title: '<span class="text-gradient">Mening</span> natijalarim',
        userstats_sub: "Bu bo'limda test natijalaringiz va progress ko'rsatkichlari chiqadi.",
        userstats_empty: 'Statistika tez orada avtomatik yangilanadi',
        ai_badge: 'AI Yordamchi',
        ai_title: 'AI <span class="text-gradient">yordamchi</span>',
        ai_sub: "AI backend API orqali sayt ichida ishlaydi. Savollar AI yordamchiga yuboriladi.",
        ai_header: 'Smart AI Assistant',
        ai_welcome: "Salom! Men Smart AI yordamchiman. Test, fanlar, o'qish rejasi yoki statistikangiz bo'yicha savol bering.",
        ai_chip_1: '7 kunlik reja',
        ai_chip_2: 'Ingliz strategiyasi',
        ai_chip_3: 'Bugungi plan',
        ai_chip_4: 'Global bozor strategiyasi',
        ai_input: 'Savolingizni yozing...',
        ai_send: 'Yuborish',
        premium_badge: 'Premium',
        premium_title: 'Tariflar va <span class="text-gradient">narxlar</span>',
        premium_sub: "O'zingizga mos tarifni tanlang",
        plan_free_badge: 'Bepul',
        plan_free_name: 'Starter',
        plan_free_desc: "Boshlang'ich foydalanuvchilar uchun",
        plan_free_btn: 'Bepul boshlash',
        plan_pro_name: 'Professional',
        plan_pro_desc: 'Jiddiy tayyorlanuvchilar uchun',
        plan_pro_btn: 'Sotib olish',
        plan_platinum_name: 'Maktablar uchun',
        plan_platinum_desc: "Maktab va o'quv markazlari uchun",
        plan_platinum_btn: "Bog'lanish",
        cta_title: 'Bugunoq <span class="text-gradient">boshlang</span>',
        cta_sub: "Minglab o'quvchilar allaqachon muvaffaqiyatga erishmoqda. Keyingisi siz bo'ling!",
        cta_btn: "Bepul ro'yxatdan o'tish",
        btn_logout: "Chiqish",
        profile_open_btn: 'Profil',
        profile_title: 'Profil',
        profile_sub: "Ismingizni tahrir qiling, rasm qo'ying va XP'ni kuzating.",
        profile_name_label: "To'liq ism",
        profile_email_label: 'Email',
        profile_phone_label: 'Telefon',
        profile_avatar_label: 'Profil rasmi',
        profile_avatar_pick: 'Rasm tanlash',
        profile_avatar_remove: 'Rasmni olib tashlash',
        profile_xp_label: 'Jami XP',
        profile_quiz_xp_label: 'Test XP',
        profile_video_xp_label: 'Video XP',
        profile_level_label: 'Level',
        profile_rank_label: 'Rank',
        profile_save_btn: 'Saqlash',
        profile_saved_toast: 'Profil saqlandi',
        profile_name_required: "Ism kamida 2 ta belgidan iborat bo'lsin",
        profile_avatar_invalid: 'Faqat rasm fayl tanlang',
        profile_avatar_big: "Rasm hajmi 2MB dan kichik bo'lsin",
        quizzes_badge: 'Testlar',
        quizzes_title: 'Ommabop <span class="text-gradient">testlar</span>',
        quizzes_sub: "Eng ko'p topshirilgan testlar",
        filter_all: 'Hammasi',
        filter_dtm: 'DTM',
        filter_math: 'Matematika',
        filter_science: 'Fanlar',
        filter_language: 'Tillar',
        filter_it: 'IT',
        video_search_placeholder: "Video nomi yoki kanal bo'yicha qidiring...",
        video_sort_recommended: 'Tavsiya qilingan',
        video_sort_short: 'Eng qisqa',
        video_sort_long: 'Eng uzun',
        video_sort_az: 'Alifbo A-Z',
        video_sort_za: 'Alifbo Z-A',
        track_it: 'IT',
        track_math: 'Matematika',
        track_science: 'Fanlar',
        track_language: 'Tillar',
        track_unknown: "Yo'nalish",
        vi_progress_title: 'Video progress',
        vi_progress_sub: '{percent}% kurs materiali tugatilgan',
        vi_retention_title: 'Retention signal',
        vi_streak_sub: "Ketma-ket o'qish streak",
        vi_days_suffix: 'kun',
        vi_mission: 'Bugungi mission: video {videos}/1, test {quizzes}/1 {status}',
        vi_mission_done: '- Bajarildi',
        vi_mission_progress: '- Jarayonda',
        vi_next_title: 'Keyingi tavsiya',
        vi_all_done_title: 'Ajoyib!',
        vi_all_done_sub: 'Barcha videolar tugatilgan.',
        vi_watch_btn: "Darsni ko'rish",
        vi_empty: "Bu filtr bo'yicha video topilmadi. Boshqa kategoriya yoki qidiruv so'zini sinab ko'ring.",
        uni_head_title: 'Universitet tavsiyalari',
        uni_head_sub: "Yo'nalish tanlang va kamida 1 ta videoni tugating.",
        uni_tag: "Kursga bog'liq",
        uni_empty_hint: "Masalan, IT videolarini tugatsangiz faqat IT yo'nalishiga mos OTMlar chiqadi.",
        uni_locked_title: "{track} yo'nalishi uchun OTM tavsiyalari",
        uni_locked_sub: "Avval shu yo'nalishdan kamida 1 ta video darsni tugating.",
        uni_locked_msg: "Dars tugagach, faqat {track}ga mos universitetlar ro'yxati chiqadi.",
        uni_ready_title: "{track} yo'nalishi uchun universitetlar",
        uni_ready_sub: "Kurs progressiga qarab mos OTMlar va kuchli sohalar ko'rsatildi.",
        feat_ai_title: 'AI Generatsiya',
        feat_ai_desc: "Sun'iy intellekt yordamida istalgan mavzuda test yarating - sekundlar ichida",
        feat_new: 'Yangi',
        feat_gamification_title: 'Gamification',
        feat_gamification_desc: "Ballar, badgelar va reytinglar bilan o'rganishni qiziqarli qiling",
        feat_mobile_title: 'Mobil qulaylik',
        feat_mobile_desc: 'Telefon, planshet va kompyuterlarda mukammal ishlaydi',
        feat_stats_title: 'Chuqur Statistika',
        feat_stats_desc: "Zaif tomonlaringizni tahlil qiling va AI tavsiyalari oling",
        feat_lang_title: '4 tilda',
        feat_lang_desc: "O'zbek, ingliz, rus va ispan tillarida to'liq qo'llab-quvvatlash",
        feat_security_title: 'Xavfsizlik',
        feat_security_desc: "Ma'lumotlaringiz 256-bit shifrlash bilan himoyalangan",
        adv_badge: 'Afzalliklari',
        adv_title_html: 'Platformamiz <span class="text-gradient">afzalliklari</span>',
        adv_sub: 'SmartQuiz sizga nima beradi?',
        adv_01_title: "To'liq video darslar, mashqlar va testlar",
        adv_01_desc: "Har bir mavzu bo'yicha video tushuntirishlar, amaliy mashqlar va interaktiv testlar - hammasi bitta platformada.",
        adv_02_title: "Matematikadan tarix, fizika, biologiyagacha",
        adv_02_desc: "DTM va maktab dasturiga mos 15+ fan. Grafik dizayn, dasturlash, tillar va boshqa sohalar ham mavjud.",
        adv_03_title: "Barcha darajalar uchun - boshlang'ichdan yuqorigacha",
        adv_03_desc: "Oson, o'rtacha va qiyin darajalardan boshlang. Tizim sizning darajangizga qarab savollar qiyinligini moslaydi.",
        adv_04_title: "O'zlashtirishni kuzatadigan tizim",
        adv_04_desc: 'Har bir test natijasi saqlanadi. AI sizning kuchli va zaif tomonlaringizni tahlil qiladi va individual tavsiyalar beradi.',
        adv_05_title: 'Harvard, MIT kabi universitet kurslari',
        adv_05_desc: "Dunyoning eng nufuzli universitetlari kurslari bilan integratsiya. Akademik darajadagi bilimlarni o'rganing.",
        adv_06_title: 'Video, testlar, loyihalar va tajribaviy topshiriqlar',
        adv_06_desc: "Faqat nazariya emas - amaliy loyihalar, real vazifalar va portfolio uchun ishlar. O'rganganingizni darhol qo'llang.",
        adv_07_title: 'Sertifikat olish imkoniyati',
        adv_07_desc: "Kurslarni muvaffaqiyatli tamomlaganingizda rasmiy sertifikat oling. Premium foydalanuvchilar uchun bepul.",
        adv_08_title: "Ba'zan bepul qatnashish mumkin",
        adv_08_desc: "Ko'pgina kurslar va testlarni bepul ishlash mumkin. Pullik qism faqat sertifikat va qo'shimcha imkoniyatlar uchun.",
        adv_09_title: "Mavzular juda ko'p: grafik dizayn, dasturlash, til",
        adv_09_desc: "IT, san'at, tillar, biznes va boshqa yo'nalishlar. Qiziqishingizga qarab o'zingizga mos kursni tanlang.",
        adv_10_title: "Bir marta to'lab abadiy kirish",
        adv_10_desc: "Kursni sotib olganingizdan keyin doimiy kirish huquqiga ega bo'lasiz. Qayta-qayta to'lash shart emas.",
        adv_11_title: "Qiziqarli testlar va kunlik topshiriqlar",
        adv_11_desc: 'Har kuni yangi mashqlar va topshiriqlar. Kundalik streak tizimi bilan motivatsiyangizni ushlab turing.',
        adv_12_title: 'Bepul versiya juda kuchli',
        adv_12_desc: "Kuniga 5 ta test, asosiy statistika va 2 ta fan - bepul rejada ham ko'p imkoniyatlar mavjud.",
        adv_badge_premium: 'Premium',
        adv_badge_useful: 'Foydali',
        adv_badge_free: 'Bepul',
        global_badge: 'Global Reja',
        global_title_html: 'SmartQuiz <span class="text-gradient">Global Growth Blueprint</span>',
        global_sub: "Uzbekiston bozoridan dunyo bozoriga chiqish uchun 8 ta ustuvor yonalish.",
        global_1_title: 'Mavjud saytni kuchaytirish bosqichlari',
        global_1_desc: "Auth, analytics, progress, test-video boglanishi va kontent sifatini production darajaga olib chiqish.",
        global_2_title: "Eng tez qoshiladigan kuchli feature",
        global_2_desc: 'AI Study Plan Generator: 7 kunlik individual reja, daily mission va natija nazorati.',
        global_3_title: "User retention oshirish yollari",
        global_3_desc: 'Streak, daily mission, weak-topic reminder, push/Telegram eslatma va shaxsiy tavsiyalar.',
        global_4_title: 'AI integratsiya variantlari',
        global_4_desc: 'AI tutor chat, xatolar tahlili, adaptiv qiyinlik va trusted-source javoblar.',
        global_5_title: 'Monetizatsiya modeli',
        global_5_desc: 'Freemium + Pro + School paket + mentorlik + sertifikat + B2B licensing.',
        global_6_title: 'UX/UI yaxshilash takliflari',
        global_6_desc: 'Onboardingni soddalashtirish, 1-click start, progress dashboard va mobile-first optimizatsiya.',
        global_7_title: 'Global growth strategiya',
        global_7_desc: 'SEO, short-video kontent, referral, ambassador, school hamkorliklari va affiliate tarmoq.',
        global_8_title: 'Khan Academy darajasiga chiqish',
        global_8_desc: 'Pedagogik sifat + adaptiv learning engine + data-driven iteratsiya + metodik jamoa.',
        global_btn_ai: 'AI dan global roadmap olish',
        global_btn_video: 'Video kontentni kuchaytirish',
        ai_strategy_intro: "SmartQuizni AI-powered learning platformaga aylantirish va global bozorga chiqish strategiyasi:",
        ai_strategy_outro: "Ijro tartibi: 0-90 kun (MVP), 3-12 oy (scale), 12+ oy (global expansion).",
        admin_badge: 'Admin',
        admin_title: "Premium so'rovlari",
        admin_sub: "Faqat siz ko'rasiz va tasdiqlaysiz",
        admin_empty: "Hozircha so'rovlar yo'q",
        ai_status_online: 'Online',
        plan_popular: 'Eng mashhur',
        plan_free_f1: 'Kuniga 5 ta test',
        plan_free_f2: 'Asosiy statistika',
        plan_free_f3: "2 ta fan bo'yicha",
        plan_free_f4: 'AI Generator',
        plan_free_f5: 'Batafsil tahlil',
        plan_pro_f1: 'Cheksiz testlar',
        plan_pro_f2: 'Chuqur statistika',
        plan_pro_f3: 'Barcha fanlar',
        plan_pro_f4: 'AI Generator (50/kun)',
        plan_pro_f5: 'Batafsil tahlil',
        plan_platinum_f1: 'Hammasi Pro da bor',
        plan_platinum_f2: "50+ o'quvchi",
        plan_platinum_f3: 'Admin panel',
        plan_platinum_f4: 'Cheksiz AI Generator',
        plan_platinum_f5: 'Shaxsiy menejer',
        footer_desc: "AI asosidagi eng kuchli test platformasi. O'rganish hech qachon bu qadar qiziqarli bo'lmagan!",
        footer_group_platform: 'Platforma',
        footer_link_features: 'Afzalliklar',
        footer_link_quizzes: 'Testlar',
        footer_link_videos: 'Videodarslar',
        footer_link_pricing: 'Narxlar',
        footer_link_faq: 'FAQ',
        footer_group_subjects: 'Fanlar',
        footer_sub_math: 'Matematika',
        footer_sub_physics: 'Fizika',
        footer_sub_english: 'Ingliz tili',
        footer_sub_history: 'Tarix',
        footer_group_contact: "Bog'lanish",
        footer_location: "Andijon, O'zbekiston",
        footer_copyright: '© 2026 SmartQuiz.uz - Barcha huquqlar himoyalangan',
        footer_privacy: 'Maxfiylik siyosati',
        footer_terms: 'Foydalanish shartlari',
        login_title: 'Xush kelibsiz!',
        login_sub: 'Hisobingizga kiring',
        login_email_placeholder: 'Email yoki telefon',
        login_password_placeholder: 'Parol',
        login_remember: 'Eslab qolish',
        login_forgot: 'Parolni unutdingizmi?',
        login_btn: 'Kirish',
        modal_or: 'yoki',
        login_no_account: "Hisobingiz yo'qmi?",
        login_signup_link: "Ro'yxatdan o'tish",
        register_title: "Ro'yxatdan o'tish",
        register_sub: 'Yangi hisob yarating',
        register_name_placeholder: "To'liq ism",
        register_email_placeholder: 'Email',
        register_phone_placeholder: '+998 90 123 45 67',
        register_password_placeholder: 'Parol (kamida 6 belgi)',
        register_btn: "Ro'yxatdan o'tish",
        register_have_account: 'Hisobingiz bormi?',
        register_login_link: 'Kirish',
        ai_modal_title: 'AI Test Generator',
        ai_modal_sub: "Sun'iy intellekt yordamida test yarating",
        ai_topic_placeholder: 'Mavzu: Algebra, Tarix, Fizika...',
        ai_difficulty_label: 'Qiyinlik darajasi',
        ai_diff_easy: 'Oson',
        ai_diff_medium: "O'rtacha",
        ai_diff_hard: 'Qiyin',
        ai_count_label: 'Savollar soni',
        ai_generate_btn: 'Yaratish',
        userstats_zero_tests: '0 test',
        video_modal_title: 'Video dars',
        vi_done_btn: 'Tugatilgan',
        vi_mark_done_btn: 'Darsni tugatdim',
        ai_loading: 'Yuklanmoqda...',
        ai_error: "Javob olishda xatolik bo'ldi. Qayta urinib ko'ring.",
        ai_real_config_error: "AI xizmati hali to'liq sozlanmagan. Hozircha fallback javob ishlatiladi.",
        ai_real_unreachable: "AI backendga ulanib bo'lmadi. Terminalda `npm run dev` ni yoqing va localhost:3000 ishlayotganini tekshiring.",
        ai_subject_only: "AI faqat fanlar bo'yicha ishlaydi: matematika, fizika, kimyo, biologiya, tarix, tillar, IT.",
        ai_source_label: 'Manba',
        ai_new_chat: 'Yangi chat',
        ai_history_btn: 'History',
        ai_history_title: 'Chat tarixi',
        ai_history_empty: "Hali saqlangan chat yo'q",
        ai_hw_title: 'AI Homework Checker',
        ai_hw_sub: "Uyga vazifani tekshiring va xatolar bo'yicha feedback oling.",
        ai_hw_placeholder: "Masala yoki javobingizni shu yerga yozing...",
        ai_hw_btn: 'Tekshirish',
        ai_hw_prompt: "Quyidagi uyga vazifani tekshir. Xatolarini ko'rsat, to'g'ri javobni ber va qisqa tavsiya yoz.",
        ai_step_title: 'AI Explain Step-by-Step',
        ai_step_sub: "Mavzuni bosqichma-bosqich tushuntirish oling.",
        ai_step_placeholder: "Qaysi mavzuni bosqichma-bosqich tushuntirish kerak?",
        ai_step_btn: 'Tushuntirish',
        ai_step_prompt: "Quyidagi mavzuni oddiy va bosqichma-bosqich tushuntir. Har qadamdan keyin mini misol ber.",
        mentor_badge: 'AI murabbiy',
        mentor_title: 'AI <span class="text-gradient">shaxsiy murabbiy</span>',
        mentor_sub: 'Darajangiz aniqlanadi, shaxsiy reja tuziladi va kunlik progress tahlil qilinadi.',
        mentor_main_title: "Shaxsiy yo'l xaritangiz",
        mentor_score_label: "Joriy o'zlashtirish",
        mentor_feedback_start: "Bugungi o'qishdan keyin AI feedback shu yerda chiqadi.",
        mentor_track_label: "Fokus yo'nalish",
        mentor_track_auto: 'Auto',
        mentor_refresh_btn: 'Rejani yangilash',
        mentor_roadmap_title: 'Bugungi roadmap',
        mentor_metrics_title: 'Kunlik progress analytics',
        mentor_metric_quiz: 'Bugungi testlar',
        mentor_metric_video: 'Bugungi video daqiqalari',
        mentor_metric_streak: 'Ketma-ket kun',
        mentor_level_beginner: "Boshlang'ich",
        mentor_level_intermediate: "O'rtacha",
        mentor_level_advanced: 'Yuqori',
        mentor_step_1: "{track} yo'nalishida 25 daqiqa fokus dars qiling.",
        mentor_step_2: "Zaif zona: {weak}. Shu bo'limdan mini-test ishlang.",
        mentor_step_3: "Bugungi maqsad: {quizzes} ta test va {minutes} daqiqa video.",
        mentor_step_4: "Intizom: kamida {days} kunlik streakni ushlab turing.",
        mentor_feedback_up: "Bugun {percent}% yaxshiroq o'qidingiz. Zo'r progress!",
        mentor_feedback_down: "Bugun natija {percent}% pasaydi. Qayta ko'rib chiqsak yaxshilanadi.",
        mentor_feedback_flat: "Natija barqaror. Endi keyingi level uchun qiyinroq topshiriq qiling.",
        mentor_toast_refreshed: 'AI mentor rejasi yangilandi',
        skill_badge: "Ko'nikmalar daraxti",
        skill_title: "O'yin uslubidagi <span class=\"text-gradient\">ko'nikmalar daraxti</span>",
        skill_sub: "XP, level va boss test bilan o'rganishni o'yinga aylantiring.",
        skill_xp_label: 'XP',
        skill_level_label: 'Level',
        skill_rank_label: 'Global rank',
        skill_boss_btn: 'Boss testni boshlash',
        skill_leaderboard_title: 'Global leaderboard',
        skill_node_1: 'Level Mission 1',
        skill_node_2: 'Level Mission 2',
        skill_node_3: 'Level Mission 3',
        skill_node_boss: 'Boss Test',
        skill_done: 'Bajarildi',
        skill_need_xp: 'Yana {xp} XP kerak',
        skill_you_guest: 'Mehmon',
        skill_you_short: 'Siz',
        skill_boss_btn_ready: 'Boss testga tayyorsiz',
        skill_boss_btn_locked: 'Boss uchun {xp} XP kerak',
        skill_boss_locked_toast: "Boss test ochilishi uchun yana {xp} XP to'plang",
        skill_boss_started: 'Boss test boshlandi',
        comp_badge: 'Jonli musobaqa',
        comp_title: 'Real-time <span class="text-gradient">musobaqa rejimi</span>',
        comp_sub: "Bir vaqtda minglab o'quvchilar bilan jonli musobaqa.",
        comp_kpi_participants: 'Qatnashchilar',
        comp_kpi_timer: 'Qolgan vaqt',
        comp_kpi_rank: 'Sizning rankingiz',
        comp_start_btn: 'Live turnirni boshlash',
        comp_join_btn: "Musobaqaga qo'shilish",
        comp_stop_btn: "To'xtatish",
        comp_hint_idle: 'Live mode boshlangach reyting har soniya yangilanadi.',
        comp_live_title: 'Jonli reyting',
        comp_hint_join: "Turnir ishlayapti. Reytingga kirish uchun qo'shiling.",
        comp_hint_live: "Live davom etmoqda. Sizning joriy o'rningiz: #{rank}",
        comp_started_toast: 'Live competition boshlandi',
        comp_join_need_start: "Avval live turnirni ishga tushiring",
        comp_joined_toast: "Siz competitionga qo'shildingiz",
        comp_finished_toast: "Turnir tugadi. Yakuniy o'rningiz: #{rank}",
        lab_badge: 'Interaktiv 3D',
        lab_title: "Interaktiv <span class=\"text-gradient\">3D o'rganish</span>",
        lab_sub: "3D tajribalar: laboratoriya, anatomiya va tarixiy sahnalar.",
        lab_physics_title: 'Fizika 3D laboratoriya',
        lab_physics_desc: "Kuchlar, harakat va energiya modellarini interaktiv ko'ring.",
        lab_biology_title: 'Biologiya 3D tanasi',
        lab_biology_desc: "Hujayra, DNK va tizimlarni qatlamlar bo'yicha o'rganing.",
        lab_history_title: 'Tarix 3D jang maydoni',
        lab_history_desc: "Tarixiy jarayonlarni jonli xarita orqali ko'ring.",
        lab_open_btn: '3D labni ochish',
        lab_physics_short: 'Fizika',
        lab_biology_short: 'Biologiya',
        lab_history_short: 'Tarix',
        lab_rotate_label: 'Burilish',
        lab_zoom_label: 'Zoom',
        lab_tip: "Scene tugmalarini bosing va sliderlar bilan modelni boshqaring.",
        seo_title: 'SmartQuiz.uz - AI yordamida test va oquv platformasi',
        seo_description: "SmartQuiz.uz: AI tutor, testlar, video darslar, progress analytics va global learning platformasi.",
        seo_keywords: "smartquiz, ai test, dtm, online talim, video dars, oquv platforma, uzbekistan",
        kpi_badge: 'KPI Dashboard',
        kpi_title_html: 'Growth va <span class="text-gradient">Analytics</span>',
        kpi_sub: "Real vaqtga yaqin metrikalar: retention, conversion, AI va quiz faoliyati.",
        kpi_dau_label: 'DAU (kunlik aktiv user)',
        kpi_wau_label: 'WAU (7 kunlik aktiv user)',
        kpi_retention_label: 'D1 retention',
        kpi_conversion_label: 'Visitor -> signup conversion',
        kpi_ai_label: "Bugungi AI so'rovlar",
        kpi_quiz_label: 'Bugungi yakunlangan testlar',
        kpi_last7_title: "Songgi 7 kun activity",
        kpi_recent_title: "Songgi eventlar",
        kpi_empty: "Hozircha event yoq.",
        kpi_event_session: 'Session boshlandi',
        kpi_event_login: 'Login',
        kpi_event_register: "Royxatdan otish",
        kpi_event_ai: 'AI chat xabari',
        kpi_event_quiz: 'Quiz yakunlandi',
        kpi_event_video: 'Video tugatildi',
        kpi_event_lead: "School lead yuborildi",
        b2b_badge: 'School / B2B',
        b2b_title_html: "Maktablar uchun <span class=\"text-gradient\">hamkorlik funnel</span>",
        b2b_sub: "Demo sorov yuboring, biz joriy etish rejasi va narx modelini yuboramiz.",
        b2b_name_label: "Masul shaxs",
        b2b_name_placeholder: 'Ism familya',
        b2b_org_label: 'Tashkilot nomi',
        b2b_org_placeholder: "Maktab / oquv markazi",
        b2b_role_label: 'Lavozim',
        b2b_role_placeholder: 'Direktor / metodist / administrator',
        b2b_students_label: "Oquvchilar soni",
        b2b_students_placeholder: 'Masalan: 350',
        b2b_phone_label: 'Telefon',
        b2b_phone_placeholder: '+998 90 123 45 67',
        b2b_email_label: 'Email',
        b2b_email_placeholder: 'school@example.com',
        b2b_need_label: 'Talab va maqsad',
        b2b_need_placeholder: 'Qaysi sinf, qaysi fan va qaysi muddatda joriy etish kerakligini yozing...',
        b2b_submit_btn: "Demo sorov yuborish",
        b2b_success: 'Sorov qabul qilindi. Tez orada boglanamiz.',
        b2b_error: "Iltimos barcha maydonlarni toldiring.",
        season_winter: 'Qish',
        season_spring: 'Bahor',
        season_summer: 'Yoz',
        season_autumn: 'Kuz'
    },
    en: {
        nav_home: 'Home',
        nav_features: 'Features',
        nav_quizzes: 'Quizzes',
        nav_videos: 'Video Lessons',
        nav_top: 'Top',
        nav_stats: 'Stats',
        nav_ai: 'AI',
        nav_premium: 'Premium',
        btn_login: 'Sign in',
        btn_start: 'Get started',
        hero_badge: '#1 Test Platform in Uzbekistan',
        hero_title: 'With AI',
        hero_desc: 'Trusted by millions of students. Prepare for DTM, school and university exams.',
        stat_users: 'Users',
        stat_tests: 'Tests',
        stat_success: 'Success',
        btn_free_start: 'Start free',
        btn_ai: 'AI Generator',
        hero_trust: '2,400+ users joined today',
        hero_trust_today: '{n}+ users joined today',
        features_badge: 'Features',
        features_title: 'Why <span class="text-gradient">SmartQuiz</span>?',
        features_sub: 'Advantages that set us apart',
        videos_badge: 'Video Lessons',
        videos_title: 'Learn via <span class="text-gradient">YouTube</span>',
        videos_sub: 'Keep learning even without a tutor',
        leader_badge: 'Leaderboard',
        leader_title: 'Top <span class="text-gradient">users</span>',
        leader_sub: 'Students with the best results',
        userstats_badge: 'Stats',
        userstats_title: '<span class="text-gradient">My</span> results',
        userstats_sub: 'Your tests and progress appear here.',
        userstats_empty: 'Stats will update automatically soon',
        ai_badge: 'AI Assistant',
        ai_title: 'AI <span class="text-gradient">assistant</span>',
        ai_sub: 'AI works inside the site through backend API and answers through the AI assistant.',
        ai_header: 'Smart AI Assistant',
        ai_welcome: 'Hi! I am the Smart AI assistant. Ask about tests, subjects, study plan, or your stats.',
        ai_chip_1: '7‑day plan',
        ai_chip_2: 'English strategy',
        ai_chip_3: 'Today plan',
        ai_chip_4: 'Global market strategy',
        ai_input: 'Type your question...',
        ai_send: 'Send',
        premium_badge: 'Premium',
        premium_title: 'Plans & <span class="text-gradient">Pricing</span>',
        premium_sub: 'Choose the best plan for you',
        plan_free_badge: 'Free',
        plan_free_name: 'Starter',
        plan_free_desc: 'For beginners',
        plan_free_btn: 'Start free',
        plan_pro_name: 'Professional',
        plan_pro_desc: 'For serious preparation',
        plan_pro_btn: 'Buy now',
        plan_platinum_name: 'For Schools',
        plan_platinum_desc: 'For schools and learning centers',
        plan_platinum_btn: 'Contact',
        cta_title: 'Start <span class="text-gradient">today</span>',
        cta_sub: 'Thousands already succeed. Be the next one!',
        cta_btn: 'Free sign up',
        btn_logout: 'Logout',
        profile_open_btn: 'Profile',
        profile_title: 'Profile',
        profile_sub: 'Edit your name, upload avatar, and track XP.',
        profile_name_label: 'Full name',
        profile_email_label: 'Email',
        profile_phone_label: 'Phone',
        profile_avatar_label: 'Profile photo',
        profile_avatar_pick: 'Choose image',
        profile_avatar_remove: 'Remove image',
        profile_xp_label: 'Total XP',
        profile_quiz_xp_label: 'Quiz XP',
        profile_video_xp_label: 'Video XP',
        profile_level_label: 'Level',
        profile_rank_label: 'Rank',
        profile_save_btn: 'Save',
        profile_saved_toast: 'Profile saved',
        profile_name_required: 'Name should be at least 2 characters',
        profile_avatar_invalid: 'Select an image file only',
        profile_avatar_big: 'Image should be smaller than 2MB',
        quizzes_badge: 'Quizzes',
        quizzes_title: 'Popular <span class="text-gradient">quizzes</span>',
        quizzes_sub: 'Most attempted quizzes',
        filter_all: 'All',
        filter_dtm: 'DTM',
        filter_math: 'Math',
        filter_science: 'Science',
        filter_language: 'Language',
        filter_it: 'IT',
        video_search_placeholder: 'Search by video title or channel...',
        video_sort_recommended: 'Recommended',
        video_sort_short: 'Shortest',
        video_sort_long: 'Longest',
        video_sort_az: 'Alphabet A-Z',
        video_sort_za: 'Alphabet Z-A',
        track_it: 'IT',
        track_math: 'Math',
        track_science: 'Science',
        track_language: 'Language',
        track_unknown: 'Track',
        vi_progress_title: 'Video progress',
        vi_progress_sub: '{percent}% of course content completed',
        vi_retention_title: 'Retention signal',
        vi_streak_sub: 'Learning streak',
        vi_days_suffix: 'days',
        vi_mission: "Today's mission: video {videos}/1, quiz {quizzes}/1 {status}",
        vi_mission_done: '- Completed',
        vi_mission_progress: '- In progress',
        vi_next_title: 'Next recommendation',
        vi_all_done_title: 'Great job!',
        vi_all_done_sub: 'All videos are completed.',
        vi_watch_btn: 'Watch lesson',
        vi_empty: 'No videos found for this filter. Try another category or search query.',
        uni_head_title: 'University recommendations',
        uni_head_sub: 'Select a track and complete at least 1 video.',
        uni_tag: 'Track-based',
        uni_empty_hint: 'Example: complete IT videos to see only IT-related universities.',
        uni_locked_title: 'University list for {track}',
        uni_locked_sub: 'Complete at least one lesson in this track first.',
        uni_locked_msg: 'After completion, only {track}-related universities will be shown.',
        uni_ready_title: 'Universities for {track}',
        uni_ready_sub: 'Based on your learning track, matching universities and strengths are shown.',
        feat_ai_title: 'AI Generation',
        feat_ai_desc: 'Create tests on any topic with AI in seconds.',
        feat_new: 'New',
        feat_gamification_title: 'Gamification',
        feat_gamification_desc: 'Make learning fun with points, badges, and rankings.',
        feat_mobile_title: 'Mobile friendly',
        feat_mobile_desc: 'Works perfectly on phone, tablet, and desktop.',
        feat_stats_title: 'Deep Analytics',
        feat_stats_desc: 'Analyze weak areas and get AI recommendations.',
        feat_lang_title: '4 languages',
        feat_lang_desc: 'Full support in Uzbek, English, Russian, and Spanish.',
        feat_security_title: 'Security',
        feat_security_desc: 'Your data is protected with 256-bit encryption.',
        adv_badge: 'Advantages',
        adv_title_html: 'Platform <span class="text-gradient">advantages</span>',
        adv_sub: 'What does SmartQuiz give you?',
        adv_01_title: 'Complete video lessons, exercises, and tests',
        adv_01_desc: 'For every topic: video explanations, practice tasks, and interactive tests in one platform.',
        adv_02_title: 'From math to history, physics, and biology',
        adv_02_desc: '15+ subjects aligned with DTM and school curriculum, including design, programming, and languages.',
        adv_03_title: 'For all levels - beginner to advanced',
        adv_03_desc: 'Start easy, medium, or hard. The system adapts question difficulty to your level.',
        adv_04_title: 'Progress tracking system',
        adv_04_desc: 'Each test result is saved. AI analyzes strengths and weaknesses and gives personal recommendations.',
        adv_05_title: 'Courses from universities like Harvard and MIT',
        adv_05_desc: 'Integration with world-class university content to learn at academic level.',
        adv_06_title: 'Video, tests, projects, and practical tasks',
        adv_06_desc: 'Not only theory - practical projects and real tasks for your portfolio.',
        adv_07_title: 'Certificate opportunity',
        adv_07_desc: 'Get a certificate after successful completion. Free for premium users.',
        adv_08_title: 'Many parts are free',
        adv_08_desc: 'Many courses and tests are free; paid features focus on certificates and extras.',
        adv_09_title: 'Many topics: design, coding, languages',
        adv_09_desc: 'IT, arts, languages, business, and more. Choose what fits your goals.',
        adv_10_title: 'Pay once, keep access',
        adv_10_desc: 'After purchase, you keep permanent access without repeated payments.',
        adv_11_title: 'Engaging tests and daily missions',
        adv_11_desc: 'New exercises every day. Keep motivation with a daily streak system.',
        adv_12_title: 'Strong free plan',
        adv_12_desc: '5 tests/day, core analytics, and 2 subjects are available even on free plan.',
        adv_badge_premium: 'Premium',
        adv_badge_useful: 'Valuable',
        adv_badge_free: 'Free',
        global_badge: 'Global Plan',
        global_title_html: 'SmartQuiz <span class="text-gradient">Global Growth Blueprint</span>',
        global_sub: 'Eight execution priorities to expand from Uzbekistan into global markets.',
        global_1_title: 'Strengthen the core platform',
        global_1_desc: 'Harden auth, analytics, progress tracking, test-video linking, and content quality.',
        global_2_title: 'Fastest high-impact feature',
        global_2_desc: 'AI Study Plan Generator with a 7-day personalized path, daily tasks, and progress checks.',
        global_3_title: 'Retention engine',
        global_3_desc: 'Daily missions, streaks, weak-topic reminders, and personalized nudges via push/Telegram.',
        global_4_title: 'AI integration options',
        global_4_desc: 'AI tutor chat, mistake analysis, adaptive difficulty, and trusted-source answers.',
        global_5_title: 'Monetization model',
        global_5_desc: 'Freemium + Pro + School packages + mentoring + certificates + B2B licensing.',
        global_6_title: 'UX/UI optimization',
        global_6_desc: 'Simplify onboarding, enable one-click start, improve dashboard clarity, and mobile-first flows.',
        global_7_title: 'Global growth strategy',
        global_7_desc: 'SEO, short-form video content, referral loops, ambassadors, and school partnerships.',
        global_8_title: 'Path to Khan-level quality',
        global_8_desc: 'Pedagogical excellence + adaptive engine + data-driven iteration + strong methodologist team.',
        global_btn_ai: 'Get global roadmap from AI',
        global_btn_video: 'Scale video content',
        ai_strategy_intro: 'SmartQuiz strategy to become an AI-powered learning platform and scale globally:',
        ai_strategy_outro: 'Execution timeline: 0-90 days (MVP), 3-12 months (scale), 12+ months (global expansion).',
        admin_badge: 'Admin',
        admin_title: 'Premium requests',
        admin_sub: 'Only visible and manageable by admin',
        admin_empty: 'No requests yet',
        ai_status_online: 'Online',
        plan_popular: 'Most popular',
        plan_free_f1: '5 tests per day',
        plan_free_f2: 'Core analytics',
        plan_free_f3: '2 subjects',
        plan_free_f4: 'AI Generator',
        plan_free_f5: 'Detailed analysis',
        plan_pro_f1: 'Unlimited tests',
        plan_pro_f2: 'Deep analytics',
        plan_pro_f3: 'All subjects',
        plan_pro_f4: 'AI Generator (50/day)',
        plan_pro_f5: 'Detailed analysis',
        plan_platinum_f1: 'Everything in Pro',
        plan_platinum_f2: '50+ students',
        plan_platinum_f3: 'Admin panel',
        plan_platinum_f4: 'Unlimited AI Generator',
        plan_platinum_f5: 'Personal manager',
        footer_desc: 'The strongest AI-based test platform. Learning has never been this engaging.',
        footer_group_platform: 'Platform',
        footer_link_features: 'Features',
        footer_link_quizzes: 'Quizzes',
        footer_link_videos: 'Video lessons',
        footer_link_pricing: 'Pricing',
        footer_link_faq: 'FAQ',
        footer_group_subjects: 'Subjects',
        footer_sub_math: 'Math',
        footer_sub_physics: 'Physics',
        footer_sub_english: 'English',
        footer_sub_history: 'History',
        footer_group_contact: 'Contact',
        footer_location: 'Andijan, Uzbekistan',
        footer_copyright: '© 2026 SmartQuiz.uz - All rights reserved',
        footer_privacy: 'Privacy policy',
        footer_terms: 'Terms of use',
        login_title: 'Welcome back!',
        login_sub: 'Sign in to your account',
        login_email_placeholder: 'Email or phone',
        login_password_placeholder: 'Password',
        login_remember: 'Remember me',
        login_forgot: 'Forgot password?',
        login_btn: 'Sign in',
        modal_or: 'or',
        login_no_account: "Don't have an account?",
        login_signup_link: 'Register',
        register_title: 'Create account',
        register_sub: 'Register a new account',
        register_name_placeholder: 'Full name',
        register_email_placeholder: 'Email',
        register_phone_placeholder: '+998 90 123 45 67',
        register_password_placeholder: 'Password (min 6 chars)',
        register_btn: 'Register',
        register_have_account: 'Already have an account?',
        register_login_link: 'Sign in',
        ai_modal_title: 'AI Test Generator',
        ai_modal_sub: 'Generate a test with AI',
        ai_topic_placeholder: 'Topic: Algebra, History, Physics...',
        ai_difficulty_label: 'Difficulty level',
        ai_diff_easy: 'Easy',
        ai_diff_medium: 'Medium',
        ai_diff_hard: 'Hard',
        ai_count_label: 'Question count',
        ai_generate_btn: 'Generate',
        userstats_zero_tests: '0 tests',
        video_modal_title: 'Video lesson',
        vi_done_btn: 'Completed',
        vi_mark_done_btn: 'Mark as completed',
        ai_loading: 'Loading...',
        ai_error: 'Failed to get a response. Please try again.',
        ai_real_config_error: 'AI service is not fully configured yet. Fallback answers are used for now.',
        ai_real_unreachable: 'Cannot reach AI backend. Run `npm run dev` and verify localhost:3000 is online.',
        ai_subject_only: 'AI works only for academic subjects: math, physics, chemistry, biology, history, languages, and IT.',
        ai_source_label: 'Source',
        ai_new_chat: 'New chat',
        ai_history_btn: 'History',
        ai_history_title: 'Chat history',
        ai_history_empty: 'No saved chats yet',
        ai_hw_title: 'AI Homework Checker',
        ai_hw_sub: 'Paste homework and get error analysis plus corrected answer.',
        ai_hw_placeholder: 'Paste your homework answer here...',
        ai_hw_btn: 'Check homework',
        ai_hw_prompt: 'Check the following homework. Show mistakes, corrected answer, and short tips.',
        ai_step_title: 'AI Explain Step-by-Step',
        ai_step_sub: 'Get a clear step-by-step explanation with mini examples.',
        ai_step_placeholder: 'Which topic should be explained step by step?',
        ai_step_btn: 'Explain now',
        ai_step_prompt: 'Explain the following topic step by step in simple language and include mini examples after each step.',
        mentor_badge: 'AI Mentor',
        mentor_title: 'AI <span class="text-gradient">personal mentor</span>',
        mentor_sub: 'Detect your level, build a personalized plan, and analyze daily progress.',
        mentor_main_title: 'Your personal roadmap',
        mentor_score_label: 'Current mastery',
        mentor_feedback_start: 'After today study, AI feedback will appear here.',
        mentor_track_label: 'Focus track',
        mentor_track_auto: 'Auto',
        mentor_refresh_btn: 'Refresh plan',
        mentor_roadmap_title: 'Today roadmap',
        mentor_metrics_title: 'Daily progress analytics',
        mentor_metric_quiz: 'Quizzes today',
        mentor_metric_video: 'Video minutes today',
        mentor_metric_streak: 'Streak days',
        mentor_level_beginner: 'Beginner',
        mentor_level_intermediate: 'Intermediate',
        mentor_level_advanced: 'Advanced',
        mentor_step_1: 'Do a 25-minute focused lesson in {track}.',
        mentor_step_2: 'Weak zone: {weak}. Solve one mini quiz in this zone.',
        mentor_step_3: 'Today goal: {quizzes} quizzes and {minutes} minutes of video.',
        mentor_step_4: 'Discipline: keep at least {days}-day streak.',
        mentor_feedback_up: "You're studying {percent}% better today. Strong momentum!",
        mentor_feedback_down: 'Performance dropped by {percent}% today. Review mistakes and retry.',
        mentor_feedback_flat: 'Performance is stable. Increase task difficulty for next level.',
        mentor_toast_refreshed: 'AI mentor plan refreshed',
        skill_badge: 'Derevo navykov',
        skill_title: 'Igrovoy <span class="text-gradient">tree navykov</span>',
        skill_sub: 'Turn learning into a game with XP, levels, and boss tests.',
        skill_xp_label: 'XP',
        skill_level_label: 'Level',
        skill_rank_label: 'Global rank',
        skill_boss_btn: 'Start boss test',
        skill_leaderboard_title: 'Global leaderboard',
        skill_node_1: 'Level Mission 1',
        skill_node_2: 'Level Mission 2',
        skill_node_3: 'Level Mission 3',
        skill_node_boss: 'Boss Test',
        skill_done: 'Completed',
        skill_need_xp: '{xp} XP required',
        skill_you_guest: 'Guest',
        skill_you_short: 'You',
        skill_boss_btn_ready: 'Boss is unlocked',
        skill_boss_btn_locked: 'Need {xp} XP for boss',
        skill_boss_locked_toast: 'Collect {xp} more XP to unlock boss test',
        skill_boss_started: 'Boss test started',
        comp_badge: 'Живое соревнование',
        comp_title: 'Режим <span class="text-gradient">соревнования в реальном времени</span>',
        comp_sub: 'Compete with thousands of learners at the same time.',
        comp_kpi_participants: 'Participants',
        comp_kpi_timer: 'Time left',
        comp_kpi_rank: 'Your rank',
        comp_start_btn: 'Start live tournament',
        comp_join_btn: 'Join competition',
        comp_stop_btn: 'Stop',
        comp_hint_idle: 'Live ranking updates every second after tournament starts.',
        comp_live_title: 'Live ranking',
        comp_hint_join: 'Tournament is running. Join to enter ranking.',
        comp_hint_live: 'Live is active. Your current position: #{rank}',
        comp_started_toast: 'Live competition started',
        comp_join_need_start: 'Start live tournament first',
        comp_joined_toast: 'You joined competition',
        comp_finished_toast: 'Tournament finished. Final rank: #{rank}',
        lab_badge: 'Interactive 3D',
        lab_title: 'Interactive <span class="text-gradient">3D Learning</span>',
        lab_sub: 'Interactive scenes for physics, biology, and history.',
        lab_physics_title: 'Physics 3D Lab',
        lab_physics_desc: 'Explore motion, force, and energy models interactively.',
        lab_biology_title: 'Biology 3D Body',
        lab_biology_desc: 'Learn cells, DNA, and systems layer by layer.',
        lab_history_title: 'History 3D Battlefield',
        lab_history_desc: 'Understand historical dynamics on a live strategic map.',
        lab_open_btn: 'Open 3D lab',
        lab_physics_short: 'Physics',
        lab_biology_short: 'Biology',
        lab_history_short: 'History',
        lab_rotate_label: 'Rotation',
        lab_zoom_label: 'Zoom',
        lab_tip: 'Use scene tabs and sliders to control the model.',
        seo_title: 'SmartQuiz.uz - AI-powered learning and test platform',
        seo_description: 'SmartQuiz.uz with AI tutor, quizzes, video lessons, progress analytics, and global learning roadmap.',
        seo_keywords: 'smartquiz, ai quiz, online learning, dtm prep, video lessons, adaptive learning',
        kpi_badge: 'KPI Dashboard',
        kpi_title_html: 'Growth and <span class="text-gradient">Analytics</span>',
        kpi_sub: 'Near real-time metrics for retention, conversion, AI usage, and quiz activity.',
        kpi_dau_label: 'DAU (daily active users)',
        kpi_wau_label: 'WAU (7-day active users)',
        kpi_retention_label: 'D1 retention',
        kpi_conversion_label: 'Visitor -> signup conversion',
        kpi_ai_label: 'AI requests today',
        kpi_quiz_label: 'Completed quizzes today',
        kpi_last7_title: 'Last 7 days activity',
        kpi_recent_title: 'Recent events',
        kpi_empty: 'No events yet.',
        kpi_event_session: 'Session started',
        kpi_event_login: 'Login',
        kpi_event_register: 'Registration',
        kpi_event_ai: 'AI message sent',
        kpi_event_quiz: 'Quiz completed',
        kpi_event_video: 'Video completed',
        kpi_event_lead: 'School lead submitted',
        b2b_badge: 'School / B2B',
        b2b_title_html: 'Partnership <span class="text-gradient">funnel for schools</span>',
        b2b_sub: 'Submit a demo request and we will share rollout plan and pricing.',
        b2b_name_label: 'Contact person',
        b2b_name_placeholder: 'Full name',
        b2b_org_label: 'Organization name',
        b2b_org_placeholder: 'School / learning center',
        b2b_role_label: 'Role',
        b2b_role_placeholder: 'Principal / methodologist / admin',
        b2b_students_label: 'Student count',
        b2b_students_placeholder: 'Example: 350',
        b2b_phone_label: 'Phone',
        b2b_phone_placeholder: '+998 90 123 45 67',
        b2b_email_label: 'Email',
        b2b_email_placeholder: 'school@example.com',
        b2b_need_label: 'Needs and goals',
        b2b_need_placeholder: 'Describe grades, subjects, and rollout timeline...',
        b2b_submit_btn: 'Send demo request',
        b2b_success: 'Request submitted. We will contact you soon.',
        b2b_error: 'Please fill all fields.',
        season_winter: 'Winter',
        season_spring: 'Spring',
        season_summer: 'Summer',
        season_autumn: 'Autumn'
    },
    ru: {
        nav_home: 'Главная',
        nav_features: 'Преимущества',
        nav_quizzes: 'Тесты',
        nav_videos: 'Видеоуроки',
        nav_top: 'Топ',
        nav_stats: 'Статистика',
        nav_ai: 'AI',
        nav_premium: 'Премиум',
        btn_login: 'Войти',
        btn_start: 'Начать',
        hero_badge: '№1 тест‑платформа в Узбекистане',
        hero_title: 'С помощью AI',
        hero_desc: 'Надежная платформа для студентов. Подготовка к DTM, школьным и вузовским экзаменам.',
        stat_users: 'Пользователи',
        stat_tests: 'Тесты',
        stat_success: 'Успех',
        btn_free_start: 'Начать бесплатно',
        btn_ai: 'AI Генератор',
        hero_trust: '2,400+ пользователей присоединились сегодня',
        hero_trust_today: '{n}+ пользователей присоединились сегодня',
        features_badge: 'Преимущества',
        features_title: 'Почему <span class="text-gradient">SmartQuiz</span>?',
        features_sub: 'Наши ключевые преимущества',
        videos_badge: 'Видеоуроки',
        videos_title: 'Учитесь через <span class="text-gradient">YouTube</span>',
        videos_sub: 'Продолжайте учиться даже без наставника',
        leader_badge: 'Рейтинг',
        leader_title: 'Топ <span class="text-gradient">пользователей</span>',
        leader_sub: 'Лучшие результаты учеников',
        userstats_badge: 'Статистика',
        userstats_title: '<span class="text-gradient">Мои</span> результаты',
        userstats_sub: 'Здесь будут ваши тесты и прогресс.',
        userstats_empty: 'Статистика скоро обновится',
        ai_badge: 'AI помощник',
        ai_title: 'AI <span class="text-gradient">pomoshchnik</span>',
        ai_sub: 'AI rabotaet vnutri sayta cherez backend API i otvechaet cherez AI pomoshchnik.',
        ai_header: 'Smart AI Assistant',
        ai_welcome: 'Привет! Я Smart AI помощник. Спросите про тесты, предметы, план или статистику.',
        ai_chip_1: 'План на 7 дней',
        ai_chip_2: 'Стратегия англ.',
        ai_chip_3: 'План на сегодня',
        ai_input: 'Введите вопрос...',
        ai_send: 'Отправить',
        premium_badge: 'Премиум',
        premium_title: 'Тарифы и <span class="text-gradient">цены</span>',
        premium_sub: 'Выберите подходящий тариф',
        plan_free_badge: 'Бесплатно',
        plan_free_name: 'Starter',
        plan_free_desc: 'Для начинающих',
        plan_free_btn: 'Начать бесплатно',
        plan_pro_name: 'Professional',
        plan_pro_desc: 'Для серьезной подготовки',
        plan_pro_btn: 'Купить',
        plan_platinum_name: 'Для школ',
        plan_platinum_desc: 'Для школ и учебных центров',
        plan_platinum_btn: 'Связаться',
        cta_title: 'Начните <span class="text-gradient">сегодня</span>',
        cta_sub: 'Тысячи уже добились успеха. Будьте следующими!',
        cta_btn: 'Бесплатная регистрация',
        ai_hw_title: 'AI Homework Checker',
        ai_hw_sub: 'Proverte domashnee zadanie i poluchite razbor oshibok.',
        ai_hw_placeholder: 'Vstavte domashnee zadanie syuda...',
        ai_hw_btn: 'Proverit',
        ai_hw_prompt: 'Prover domashnee zadanie, pokaji oshibki i pravilny variant.',
        ai_step_title: 'AI Explain Step-by-Step',
        ai_step_sub: 'Poluchite poshagovoe obyasnenie temy.',
        ai_step_placeholder: 'Kakuyu temu obyasnit poshagovo?',
        ai_step_btn: 'Obyasnit',
        ai_step_prompt: 'Obyasni temu poshagovo prostym yazykom i day mini primeri.',
        mentor_badge: 'AI Mentor',
        mentor_title: 'AI Personal <span class="text-gradient">Mentor</span>',
        mentor_sub: 'Opredelyaet uroven, sozdaet lichny plan i analiziruet progress.',
        mentor_main_title: 'Vash lichny roadmap',
        mentor_score_label: 'Tekushchiy uroven',
        mentor_feedback_start: 'Posle segodnyashney sessii feedback poyavitsya zdes.',
        mentor_track_label: 'Fokus napravlenie',
        mentor_track_auto: 'Auto',
        mentor_refresh_btn: 'Obnovit plan',
        mentor_roadmap_title: 'Plan na segodnya',
        mentor_metrics_title: 'Dnevnaya analitika',
        mentor_metric_quiz: 'Testy segodnya',
        mentor_metric_video: 'Minuty video segodnya',
        mentor_metric_streak: 'Seriya dney',
        mentor_level_beginner: 'Beginner',
        mentor_level_intermediate: 'Intermediate',
        mentor_level_advanced: 'Advanced',
        mentor_step_1: 'Sdelayte 25-min fokus-zanyatie po {track}.',
        mentor_step_2: 'Slabaya zona: {weak}. Proydite mini test.',
        mentor_step_3: 'Plan: {quizzes} testa i {minutes} minut video.',
        mentor_step_4: 'Uderjivayte seriyu minimum {days} dney.',
        mentor_feedback_up: 'Segodnya vy uchilis na {percent}% luchshe.',
        mentor_feedback_down: 'Resultat snizilsya na {percent}%. Proydite razbor oshibok.',
        mentor_feedback_flat: 'Resultat stabilen. Uvelichte slojnost zadaniy.',
        mentor_toast_refreshed: 'Plan AI mentora obnovlen',
        skill_badge: 'Skill Tree',
        skill_title: 'Game-Style <span class="text-gradient">Skill Tree</span>',
        skill_sub: 'XP, level i boss test delayut obuchenie igroy.',
        skill_xp_label: 'XP',
        skill_level_label: 'Level',
        skill_rank_label: 'Global rank',
        skill_boss_btn: 'Start boss test',
        skill_leaderboard_title: 'Global leaderboard',
        skill_node_1: 'Level Mission 1',
        skill_node_2: 'Level Mission 2',
        skill_node_3: 'Level Mission 3',
        skill_node_boss: 'Boss Test',
        skill_done: 'Completed',
        skill_need_xp: 'Nujno {xp} XP',
        skill_you_guest: 'Guest',
        skill_you_short: 'You',
        skill_boss_btn_ready: 'Boss dostupen',
        skill_boss_btn_locked: 'Nujno {xp} XP dlya boss',
        skill_boss_locked_toast: 'Sobirite eshe {xp} XP dlya boss testa',
        skill_boss_started: 'Boss test zapushen',
        comp_badge: 'Live sorevnovanie',
        comp_title: 'Rejim <span class="text-gradient">sorevnovaniya v realnom vremeni</span>',
        comp_sub: 'Sorevnovanie s tysyachami studentov v realnom vremeni.',
        comp_kpi_participants: 'Uchastniki',
        comp_kpi_timer: 'Ostavsheesya vremya',
        comp_kpi_rank: 'Vash rank',
        comp_start_btn: 'Start live tournament',
        comp_join_btn: 'Join competition',
        comp_stop_btn: 'Stop',
        comp_hint_idle: 'Posle starta ranking obnovlyaetsya kajduyu sekundu.',
        comp_live_title: 'Live ranking',
        comp_hint_join: 'Turnir idet. Najmite join chtoby voiti v ranking.',
        comp_hint_live: 'Live active. Vasha pozitsiya: #{rank}',
        comp_started_toast: 'Live competition started',
        comp_join_need_start: 'Snachala zapustite live tournament',
        comp_joined_toast: 'Vy prisoyedinis k competition',
        comp_finished_toast: 'Turnir zavershen. Itogoviy rank: #{rank}',
        lab_badge: 'Interaktiv 3D',
        lab_title: 'Interaktivnoe <span class="text-gradient">3D obuchenie</span>',
        lab_sub: 'Interaktivnye sceny po fizike, biologii i istorii.',
        lab_physics_title: 'Physics 3D Lab',
        lab_physics_desc: 'Interaktivnye modeli dvijeniya, sil i energii.',
        lab_biology_title: 'Biology 3D Body',
        lab_biology_desc: 'Izuchayte kletki, DNK i sistemi po sloyam.',
        lab_history_title: 'History 3D Battlefield',
        lab_history_desc: 'Ponimayte istoricheskie processy na jivoy karte.',
        lab_open_btn: 'Open 3D lab',
        lab_physics_short: 'Physics',
        lab_biology_short: 'Biology',
        lab_history_short: 'History',
        lab_rotate_label: 'Rotation',
        lab_zoom_label: 'Zoom',
        lab_tip: 'Ispolzuyte tabs i sliders dlya upravleniya modelyu.',
        season_winter: 'Зима',
        season_spring: 'Весна',
        season_summer: 'Лето',
        season_autumn: 'Осень'
    },
    es: {
        nav_home: 'Inicio',
        nav_features: 'Funciones',
        nav_quizzes: 'Tests',
        nav_videos: 'Videoclases',
        nav_top: 'Top',
        nav_stats: 'Estadísticas',
        nav_ai: 'IA',
        nav_premium: 'Premium',
        btn_login: 'Entrar',
        btn_start: 'Comenzar',
        hero_badge: 'Plataforma de tests #1 en Uzbekistán',
        hero_title: 'Con IA',
        hero_desc: 'Plataforma confiable para estudiantes. Prepárate para DTM, escuela y universidad.',
        stat_users: 'Usuarios',
        stat_tests: 'Tests',
        stat_success: 'Éxito',
        btn_free_start: 'Empezar gratis',
        btn_ai: 'Generador IA',
        hero_trust: '2,400+ usuarios se unieron hoy',
        hero_trust_today: '{n}+ usuarios se unieron hoy',
        features_badge: 'Funciones',
        features_title: '¿Por qué <span class="text-gradient">SmartQuiz</span>?',
        features_sub: 'Ventajas que nos diferencian',
        videos_badge: 'Videoclases',
        videos_title: 'Aprende con <span class="text-gradient">YouTube</span>',
        videos_sub: 'Sigue aprendiendo incluso sin tutor',
        leader_badge: 'Ranking',
        leader_title: 'Top <span class="text-gradient">usuarios</span>',
        leader_sub: 'Estudiantes con mejores resultados',
        userstats_badge: 'Estadísticas',
        userstats_title: '<span class="text-gradient">Mis</span> resultados',
        userstats_sub: 'Aquí verás tus pruebas y progreso.',
        userstats_empty: 'Las estadísticas se actualizarán pronto',
        ai_badge: 'Asistente IA',
        ai_title: 'Asistente <span class="text-gradient">IA</span>',
        ai_sub: 'La IA funciona dentro del sitio via backend API y responde con el asistente de IA.',
        ai_header: 'Smart AI Assistant',
        ai_welcome: '¡Hola! Soy el asistente Smart AI. Pregunta sobre tests, materias, plan o estadísticas.',
        ai_chip_1: 'Plan de 7 días',
        ai_chip_2: 'Estrategia de inglés',
        ai_chip_3: 'Plan de hoy',
        ai_chip_4: 'Estrategia global',
        ai_input: 'Escribe tu pregunta...',
        ai_send: 'Enviar',
        premium_badge: 'Premium',
        premium_title: 'Planes y <span class="text-gradient">precios</span>',
        premium_sub: 'Elige el plan ideal',
        plan_free_badge: 'Gratis',
        plan_free_name: 'Starter',
        plan_free_desc: 'Para principiantes',
        plan_free_btn: 'Empezar gratis',
        plan_pro_name: 'Professional',
        plan_pro_desc: 'Para preparación seria',
        plan_pro_btn: 'Comprar',
        plan_platinum_name: 'Para escuelas',
        plan_platinum_desc: 'Para escuelas y centros educativos',
        plan_platinum_btn: 'Contactar',
        cta_title: 'Empieza <span class="text-gradient">hoy</span>',
        cta_sub: 'Miles ya tienen éxito. ¡Sé el próximo!',
        cta_btn: 'Registro gratis',
        global_badge: 'Plan Global',
        global_title_html: 'SmartQuiz <span class="text-gradient">Expansion Global</span>',
        global_sub: 'Ocho prioridades para escalar desde Uzbekistan hacia mercados internacionales.',
        global_1_title: 'Fortalecer la plataforma base',
        global_1_desc: 'Mejorar auth, analitica, progreso, vinculacion test-video y calidad del contenido.',
        global_2_title: 'Feature mas rapido de alto impacto',
        global_2_desc: 'AI Study Plan Generator con plan personalizado de 7 dias y tareas diarias.',
        global_3_title: 'Motor de retencion',
        global_3_desc: 'Misiones diarias, streak, recordatorios de temas debiles y sugerencias personalizadas.',
        global_4_title: 'Opciones de integracion AI',
        global_4_desc: 'Tutor AI, analisis de errores, dificultad adaptiva y respuestas con fuentes confiables.',
        global_5_title: 'Modelo de monetizacion',
        global_5_desc: 'Freemium + Pro + escuelas + mentoria + certificados + licencias B2B.',
        global_6_title: 'Optimizacion UX/UI',
        global_6_desc: 'Onboarding simple, inicio rapido, dashboard claro y experiencia mobile-first.',
        global_7_title: 'Estrategia de crecimiento global',
        global_7_desc: 'SEO, video corto, referral, embajadores y alianzas con escuelas.',
        global_8_title: 'Ruta para superar a Khan Academy',
        global_8_desc: 'Calidad pedagogica, motor adaptivo, iteracion por datos y equipo metodologico fuerte.',
        global_btn_ai: 'Pedir roadmap global a la IA',
        global_btn_video: 'Escalar contenido en video',
        ai_strategy_intro: 'Estrategia de SmartQuiz para convertirse en plataforma de aprendizaje con IA y escalar globalmente:',
        ai_strategy_outro: 'Linea de ejecucion: 0-90 dias (MVP), 3-12 meses (escala), 12+ meses (global).',
        feat_ai_title: 'Generador IA',
        feat_ai_desc: 'Crea tests de cualquier tema con IA en segundos.',
        feat_new: 'Nuevo',
        feat_gamification_title: 'Gamificacion',
        feat_gamification_desc: 'Aprende con puntos, insignias y ranking.',
        feat_mobile_title: 'Modo movil',
        feat_mobile_desc: 'Funciona en telefono, tableta y computadora.',
        feat_stats_title: 'Analitica profunda',
        feat_stats_desc: 'Analiza puntos debiles y recibe sugerencias IA.',
        feat_lang_title: '4 idiomas',
        feat_lang_desc: 'Soporte en uzbeko, ingles, ruso y espanol.',
        feat_security_title: 'Seguridad',
        feat_security_desc: 'Tus datos estan protegidos con cifrado de 256 bits.',
        ai_new_chat: 'Nuevo chat',
        ai_history_btn: 'Historial',
        ai_history_title: 'Historial de chat',
        ai_history_empty: 'Aun no hay chats guardados',
        ai_hw_title: 'Revisor IA de tareas',
        ai_hw_sub: 'Pega tu tarea y recibe analisis de errores con version corregida.',
        ai_hw_placeholder: 'Escribe aqui tu respuesta de tarea...',
        ai_hw_btn: 'Revisar tarea',
        ai_hw_prompt: 'Revisa la siguiente tarea. Marca errores, da respuesta corregida y recomendaciones cortas.',
        ai_step_title: 'IA paso a paso',
        ai_step_sub: 'Explicacion clara por pasos con mini ejemplos.',
        ai_step_placeholder: 'Que tema quieres entender paso a paso?',
        ai_step_btn: 'Explicar ahora',
        ai_step_prompt: 'Explica el siguiente tema paso a paso con lenguaje simple y mini ejemplos por cada paso.',
        mentor_badge: 'Mentor IA',
        mentor_title: 'AI Personal <span class="text-gradient">Mentor</span>',
        mentor_sub: 'Detecta tu nivel, crea plan personalizado y analiza progreso diario.',
        mentor_main_title: 'Tu roadmap personal',
        mentor_score_label: 'Dominio actual',
        mentor_feedback_start: 'Despues del estudio de hoy, aqui aparecera feedback IA.',
        mentor_track_label: 'Track de enfoque',
        mentor_track_auto: 'Auto',
        mentor_refresh_btn: 'Actualizar plan',
        mentor_roadmap_title: 'Roadmap de hoy',
        mentor_metrics_title: 'Analitica diaria',
        mentor_metric_quiz: 'Tests hoy',
        mentor_metric_video: 'Minutos de video hoy',
        mentor_metric_streak: 'Dias de racha',
        mentor_level_beginner: 'Inicial',
        mentor_level_intermediate: 'Intermedio',
        mentor_level_advanced: 'Avanzado',
        mentor_step_1: 'Haz una sesion enfocada de 25 minutos en {track}.',
        mentor_step_2: 'Zona debil: {weak}. Resuelve un mini test en esa zona.',
        mentor_step_3: 'Meta de hoy: {quizzes} tests y {minutes} minutos de video.',
        mentor_step_4: 'Disciplina: mantén al menos {days} dias de racha.',
        mentor_feedback_up: 'Hoy estudiaste {percent}% mejor. Excelente ritmo.',
        mentor_feedback_down: 'El rendimiento bajo {percent}%. Revisa errores y repite.',
        mentor_feedback_flat: 'Rendimiento estable. Sube dificultad para el siguiente nivel.',
        mentor_toast_refreshed: 'Plan del mentor IA actualizado',
        skill_badge: 'Skill Tree',
        skill_title: 'Game-Style <span class="text-gradient">Skill Tree</span>',
        skill_sub: 'Convierte el aprendizaje en juego con XP, niveles y boss test.',
        skill_xp_label: 'XP',
        skill_level_label: 'Nivel',
        skill_rank_label: 'Ranking global',
        skill_boss_btn: 'Iniciar boss test',
        skill_leaderboard_title: 'Leaderboard global',
        skill_node_1: 'Mision Nivel 1',
        skill_node_2: 'Mision Nivel 2',
        skill_node_3: 'Mision Nivel 3',
        skill_node_boss: 'Boss Test',
        skill_done: 'Completado',
        skill_need_xp: 'Faltan {xp} XP',
        skill_you_guest: 'Invitado',
        skill_you_short: 'Tu',
        skill_boss_btn_ready: 'Boss desbloqueado',
        skill_boss_btn_locked: 'Faltan {xp} XP para boss',
        skill_boss_locked_toast: 'Consigue {xp} XP mas para desbloquear boss test',
        skill_boss_started: 'Boss test iniciado',
        comp_badge: 'Competencia en vivo',
        comp_title: 'Modo de <span class="text-gradient">competencia en tiempo real</span>',
        comp_sub: 'Compite con miles de estudiantes al mismo tiempo.',
        comp_kpi_participants: 'Participantes',
        comp_kpi_timer: 'Tiempo restante',
        comp_kpi_rank: 'Tu ranking',
        comp_start_btn: 'Iniciar torneo live',
        comp_join_btn: 'Unirme a competencia',
        comp_stop_btn: 'Detener',
        comp_hint_idle: 'El ranking live se actualiza cada segundo al iniciar.',
        comp_live_title: 'Ranking live',
        comp_hint_join: 'El torneo esta activo. Unete para entrar al ranking.',
        comp_hint_live: 'Live activo. Tu posicion actual: #{rank}',
        comp_started_toast: 'Competencia live iniciada',
        comp_join_need_start: 'Primero inicia el torneo live',
        comp_joined_toast: 'Te uniste a la competencia',
        comp_finished_toast: 'Torneo finalizado. Ranking final: #{rank}',
        lab_badge: 'Interactive 3D',
        lab_title: 'Interactive <span class="text-gradient">3D Learning</span>',
        lab_sub: 'Escenas interactivas para fisica, biologia e historia.',
        lab_physics_title: 'Laboratorio 3D de fisica',
        lab_physics_desc: 'Explora modelos de fuerza, movimiento y energia.',
        lab_biology_title: 'Cuerpo 3D de biologia',
        lab_biology_desc: 'Aprende celulas, ADN y sistemas por capas.',
        lab_history_title: 'Campo de batalla 3D de historia',
        lab_history_desc: 'Comprende dinamicas historicas en mapa estrategico vivo.',
        lab_open_btn: 'Abrir lab 3D',
        lab_physics_short: 'Fisica',
        lab_biology_short: 'Biologia',
        lab_history_short: 'Historia',
        lab_rotate_label: 'Rotacion',
        lab_zoom_label: 'Zoom',
        lab_tip: 'Usa tabs de escena y sliders para controlar el modelo.',
        ai_loading: 'Cargando...',
        ai_error: 'No se pudo obtener respuesta. Intenta de nuevo.',
        ai_real_config_error: 'El servicio de IA aun no esta completamente configurado. Se usa respuesta fallback por ahora.',
        ai_real_unreachable: 'No se puede conectar al backend de IA. Reinicia el servidor y verifica la red.',
        ai_source_label: 'Fuente',
        vi_done_btn: 'Completado',
        vi_mark_done_btn: 'Marcar como completado',
        video_modal_title: 'Videoclase',
        seo_title: 'SmartQuiz.uz - plataforma de aprendizaje y tests con IA',
        seo_description: 'SmartQuiz.uz con tutor IA, tests, videoclases, analitica de progreso y roadmap global.',
        seo_keywords: 'smartquiz, ia, tests online, aprendizaje, video clases, educacion digital',
        kpi_badge: 'Panel KPI',
        kpi_title_html: 'Crecimiento y <span class="text-gradient">Analitica</span>',
        kpi_sub: 'Metricas casi en tiempo real: retencion, conversion, uso de IA y actividad de tests.',
        kpi_dau_label: 'DAU (usuarios activos diarios)',
        kpi_wau_label: 'WAU (usuarios activos 7 dias)',
        kpi_retention_label: 'Retencion D1',
        kpi_conversion_label: 'Conversion visitante -> registro',
        kpi_ai_label: 'Solicitudes IA hoy',
        kpi_quiz_label: 'Tests completados hoy',
        kpi_last7_title: 'Actividad ultimos 7 dias',
        kpi_recent_title: 'Eventos recientes',
        kpi_empty: 'Aun no hay eventos.',
        kpi_event_session: 'Sesion iniciada',
        kpi_event_login: 'Inicio de sesion',
        kpi_event_register: 'Registro',
        kpi_event_ai: 'Mensaje IA',
        kpi_event_quiz: 'Test completado',
        kpi_event_video: 'Video completado',
        kpi_event_lead: 'Lead escolar enviado',
        b2b_badge: 'Escuela / B2B',
        b2b_title_html: 'Funnel de <span class="text-gradient">alianzas escolares</span>',
        b2b_sub: 'Envia solicitud de demo y compartiremos plan de implementacion y precios.',
        b2b_name_label: 'Persona responsable',
        b2b_name_placeholder: 'Nombre completo',
        b2b_org_label: 'Nombre de organizacion',
        b2b_org_placeholder: 'Escuela / centro educativo',
        b2b_role_label: 'Cargo',
        b2b_role_placeholder: 'Director / metodologo / administrador',
        b2b_students_label: 'Cantidad de estudiantes',
        b2b_students_placeholder: 'Ejemplo: 350',
        b2b_phone_label: 'Telefono',
        b2b_phone_placeholder: '+998 90 123 45 67',
        b2b_email_label: 'Email',
        b2b_email_placeholder: 'school@example.com',
        b2b_need_label: 'Necesidades y objetivo',
        b2b_need_placeholder: 'Describe grados, materias y plazo de implementacion...',
        b2b_submit_btn: 'Enviar solicitud demo',
        b2b_success: 'Solicitud enviada. Te contactaremos pronto.',
        b2b_error: 'Completa todos los campos.',
        season_winter: 'Invierno',
        season_spring: 'Primavera',
        season_summer: 'Verano',
        season_autumn: 'Otoño'
    },
    tr: {}
};

let typingToken = 0;
const SUPPORTED_LANGS = ['uz', 'en', 'ru', 'es'];

function normalizeLang(lang) {
    const value = String(lang || '').toLowerCase();
    return SUPPORTED_LANGS.includes(value) ? value : 'uz';
}

function readLangFromUrl() {
    try {
        const url = new URL(window.location.href);
        const fromQuery = normalizeLang(url.searchParams.get('lang'));
        if (url.searchParams.get('lang') && SUPPORTED_LANGS.includes(fromQuery)) return fromQuery;

        const parts = url.pathname.split('/').filter(Boolean);
        if (parts.length) {
            const first = normalizeLang(parts[0]);
            if (SUPPORTED_LANGS.includes(first)) return first;
        }
    } catch {
        return null;
    }
    return null;
}

function getLang() {
    const urlLang = readLangFromUrl();
    if (urlLang) return urlLang;
    return normalizeLang(localStorage.getItem('smartquiz_lang') || 'uz');
}

function updateLangUrl(lang) {
    try {
        const targetLang = normalizeLang(lang);
        const url = new URL(window.location.href);
        if (url.searchParams.get('lang') === targetLang) return;
        url.searchParams.set('lang', targetLang);
        window.history.replaceState({}, '', url.toString());
    } catch {
        // no-op
    }
}

function updateSeoMeta(lang) {
    const safeLang = normalizeLang(lang);
    const dict = I18N[safeLang] || I18N.en || I18N.uz;
    const title = dict.seo_title || I18N.en.seo_title || 'SmartQuiz.uz';
    const description = dict.seo_description || I18N.en.seo_description || '';
    const keywords = dict.seo_keywords || I18N.en.seo_keywords || '';
    const localeMap = { uz: 'uz_UZ', en: 'en_US', ru: 'ru_RU', es: 'es_ES' };
    const origin = window.location.origin || 'https://smartquiz.uz';
    const canonical = `${origin}/${safeLang}/`;

    document.title = title;
    const metaDescription = document.getElementById('metaDescription');
    const metaKeywords = document.getElementById('metaKeywords');
    const ogTitle = document.getElementById('ogTitle');
    const ogDescription = document.getElementById('ogDescription');
    const ogUrl = document.getElementById('ogUrl');
    const ogLocale = document.getElementById('ogLocale');
    const twitterTitle = document.getElementById('twitterTitle');
    const twitterDescription = document.getElementById('twitterDescription');
    const canonicalLink = document.getElementById('canonicalLink');
    const altUz = document.getElementById('altLinkUz');
    const altEn = document.getElementById('altLinkEn');
    const altRu = document.getElementById('altLinkRu');
    const altEs = document.getElementById('altLinkEs');
    const altDefault = document.getElementById('altLinkXDefault');

    if (metaDescription) metaDescription.setAttribute('content', description);
    if (metaKeywords) metaKeywords.setAttribute('content', keywords);
    if (ogTitle) ogTitle.setAttribute('content', title);
    if (ogDescription) ogDescription.setAttribute('content', description);
    if (ogUrl) ogUrl.setAttribute('content', canonical);
    if (ogLocale) ogLocale.setAttribute('content', localeMap[safeLang] || 'uz_UZ');
    if (twitterTitle) twitterTitle.setAttribute('content', title);
    if (twitterDescription) twitterDescription.setAttribute('content', description);
    if (canonicalLink) canonicalLink.setAttribute('href', canonical);
    if (altUz) altUz.setAttribute('href', `${origin}/uz/`);
    if (altEn) altEn.setAttribute('href', `${origin}/en/`);
    if (altRu) altRu.setAttribute('href', `${origin}/ru/`);
    if (altEs) altEs.setAttribute('href', `${origin}/es/`);
    if (altDefault) altDefault.setAttribute('href', `${origin}/uz/`);
}

function setLang(lang) {
    const safeLang = normalizeLang(lang);
    localStorage.setItem('smartquiz_lang', safeLang);
    updateLangUrl(safeLang);
    applyI18n(safeLang);
    initTypingEffect();
    updateSeasonBadge();
    if (typeof videoUiState !== 'undefined') {
        loadYouTubeLessons(videoUiState.category);
    }
    loadAiHistory();
    renderKpiDashboard();
    renderAiMentorPanel();
    renderSkillTreeSystem();
    renderCompetitionPanel();
    refreshLearning3DLabels();
}

function t(key, vars = {}) {
    const lang = getLang();
    const dict = I18N[lang] || I18N.uz;
    const template = dict[key] ?? I18N.en[key] ?? I18N.uz[key] ?? key;
    return String(template).replace(/\{(\w+)\}/g, (_m, name) => (vars[name] ?? `{${name}}`));
}

function applyI18n(lang) {
    const safeLang = normalizeLang(lang);
    const dict = I18N[safeLang] || I18N.uz;
    document.documentElement.setAttribute('lang', safeLang);
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        const value = dict[key] ?? I18N.en[key] ?? I18N.uz[key];
        if (value) el.textContent = value;
    });
    document.querySelectorAll('[data-i18n-html]').forEach(el => {
        const key = el.getAttribute('data-i18n-html');
        const value = dict[key] ?? I18N.en[key] ?? I18N.uz[key];
        if (value) el.innerHTML = value;
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const key = el.getAttribute('data-i18n-placeholder');
        const value = dict[key] ?? I18N.en[key] ?? I18N.uz[key];
        if (value) el.setAttribute('placeholder', value);
    });
    updateSeoMeta(safeLang);
    renderKpiDashboard();
}

function initI18n() {
    const select = document.getElementById('langSelect');
    const lang = normalizeLang(getLang());
    localStorage.setItem('smartquiz_lang', lang);
    if (select) {
        select.value = lang;
        select.addEventListener('change', () => setLang(select.value));
    }
    updateLangUrl(lang);
    applyI18n(lang);
}

// Backend disabled: localStorage auth is used.
function getQuizHistory() {
    return JSON.parse(localStorage.getItem('smartquiz_history') || '[]');
}
function saveQuizResult(result) {
    const history = getQuizHistory();
    history.unshift(result); // newest first
    if (history.length > 50) history.length = 50; // keep last 50
    localStorage.setItem('smartquiz_history', JSON.stringify(history));

    const gainedXp = awardUserXp(calculateQuizXp(result), 'quiz', {
        percent: Number(result?.percent) || 0,
        category: result?.category || 'general'
    });

    logDailyActivity();
    trackEvent('quiz_completed', {
        category: result?.category || 'general',
        percent: Number(result?.percent) || 0,
        xp: gainedXp
    });

    renderAiMentorPanel();
    renderSkillTreeSystem();
    renderCompetitionPanel();
    renderProfileModal();

    if (gainedXp > 0) {
        showToast(`+${gainedXp} XP qo'shildi`, 'success');
    }

    // Local only
}

function checkAuthState() {
    const user = getCurrentUser();
    const navButtons = document.querySelector('.nav-buttons');
    const mobileActions = document.querySelector('.mobile-menu-actions');
    const ctaSection = document.getElementById('ctaSection');
    if (ctaSection) {
        ctaSection.style.display = user ? 'none' : '';
    }
    if (user) {
        const safeName = escapeHtml(user.name || 'User');
        const avatar = normalizeAvatarDataUrl(user.avatar);
        const avatarHtml = avatar
            ? `<img src="${avatar}" alt="${safeName}" class="user-avatar-chip">`
            : `<span class="user-avatar-chip user-avatar-fallback">${escapeHtml(getUserInitials(user.name))}</span>`;

        // User is logged in
        if (navButtons) {
            navButtons.innerHTML = `
                <div class="lang-switch">
                    <i class="fas fa-globe"></i>
                    <select id="langSelect" aria-label="Language">
                        <option value="uz">UZ</option>
                        <option value="en">EN</option>
                        <option value="ru">RU</option>
                        <option value="es">ES</option>
                    </select>
                </div>
                <div class="user-logged-in">
                    <button type="button" class="user-greeting user-profile-btn" onclick="openProfileModal()">
                        ${avatarHtml}
                        <span>${safeName}</span>
                    </button>
                    <button class="btn btn-ghost" onclick="logout()">
                        <i class="fas fa-sign-out-alt"></i> <span data-i18n="btn_logout">Chiqish</span>
                    </button>
                </div>
            `;
        }
        if (mobileActions) {
            mobileActions.innerHTML = `
                <span style="color: var(--accent-3); font-weight: 600; text-align: center;">${safeName}</span>
                <button class="btn btn-ghost btn-block" onclick="openProfileModal(); closeMobileMenu();" data-i18n="profile_open_btn">Profil</button>
                <button class="btn btn-ghost btn-block" onclick="logout(); closeMobileMenu();" data-i18n="btn_logout">Chiqish</button>
            `;
        }
    } else {
        // User is not logged in
        if (navButtons) {
            navButtons.innerHTML = `
                <div class="lang-switch">
                    <i class="fas fa-globe"></i>
                    <select id="langSelect" aria-label="Language">
                        <option value="uz">UZ</option>
                        <option value="en">EN</option>
                        <option value="ru">RU</option>
                        <option value="es">ES</option>
                    </select>
                </div>
                <button class="btn btn-ghost" onclick="openModal('login')">
                    <i class="fas fa-sign-in-alt"></i> <span data-i18n="btn_login">Kirish</span>
                </button>
                <button class="btn btn-primary" onclick="openModal('register')">
                    <i class="fas fa-rocket"></i> <span data-i18n="btn_start">Boshlash</span>
                </button>
            `;
        }
        if (mobileActions) {
            mobileActions.innerHTML = `
                <button class="btn btn-ghost btn-block" onclick="openModal('login'); closeMobileMenu();" data-i18n="btn_login">Kirish</button>
                <button class="btn btn-primary btn-block" onclick="openModal('register'); closeMobileMenu();" data-i18n="btn_start">Boshlash</button>
            `;
        }
    }
    initI18n();
    loadAiHistory();
    renderProfileModal();
}

function logout() {
    trackEvent('logout');
    setCurrentUser(null);
    checkAuthState();
    showToast('Hisobdan chiqdingiz', 'info');
}

let profileAvatarDraft = '';

function renderProfileAvatarPreview(avatar, name) {
    const imgEl = document.getElementById('profileAvatarImage');
    const fallbackEl = document.getElementById('profileAvatarFallback');
    if (!imgEl || !fallbackEl) return;

    const safeAvatar = normalizeAvatarDataUrl(avatar);
    if (safeAvatar) {
        imgEl.src = safeAvatar;
        imgEl.style.display = 'block';
        fallbackEl.style.display = 'none';
        return;
    }
    imgEl.src = '';
    imgEl.style.display = 'none';
    fallbackEl.style.display = 'grid';
    fallbackEl.textContent = getUserInitials(name);
}

function renderProfileModal() {
    const modal = document.getElementById('profileModal');
    if (!modal) return;
    const user = getCurrentUser();
    if (!user) return;

    const nameInput = document.getElementById('profileNameInput');
    const emailInput = document.getElementById('profileEmailInput');
    const phoneInput = document.getElementById('profilePhoneInput');
    const xpEl = document.getElementById('profileXpValue');
    const quizXpEl = document.getElementById('profileQuizXpValue');
    const videoXpEl = document.getElementById('profileVideoXpValue');
    const levelEl = document.getElementById('profileLevelValue');
    const rankEl = document.getElementById('profileRankValue');
    const avatarInput = document.getElementById('profileAvatarInput');

    profileAvatarDraft = normalizeAvatarDataUrl(user.avatar);
    if (avatarInput) avatarInput.value = '';

    if (nameInput) nameInput.value = user.name || '';
    if (emailInput) emailInput.value = user.email || '';
    if (phoneInput) phoneInput.value = user.phone || '';
    renderProfileAvatarPreview(profileAvatarDraft, user.name || '');

    const xp = getUserXpState();
    const snapshot = getSkillSnapshot();
    const leaderboard = buildSkillLeaderboard(snapshot);

    if (xpEl) xpEl.textContent = String(normalizeXpNumber(xp.total));
    if (quizXpEl) quizXpEl.textContent = String(normalizeXpNumber(xp.quiz));
    if (videoXpEl) videoXpEl.textContent = String(normalizeXpNumber(xp.video));
    if (levelEl) levelEl.textContent = String(snapshot.level || 1);
    if (rankEl) rankEl.textContent = `#${leaderboard.myRank || '-'}`;
}

function openProfileModal() {
    const user = getCurrentUser();
    if (!user) {
        openModal('login');
        return;
    }
    renderProfileModal();
    openModal('profile');
}

function clearProfileAvatar() {
    const nameInput = document.getElementById('profileNameInput');
    profileAvatarDraft = '';
    renderProfileAvatarPreview('', nameInput?.value || getCurrentUser()?.name || '');
}

function onProfileAvatarSelected(inputEl) {
    const input = inputEl || document.getElementById('profileAvatarInput');
    const file = input?.files?.[0];
    if (!file) return;
    if (!String(file.type || '').startsWith('image/')) {
        showToast(t('profile_avatar_invalid'), 'error');
        input.value = '';
        return;
    }
    const maxBytes = 2 * 1024 * 1024;
    if ((file.size || 0) > maxBytes) {
        showToast(t('profile_avatar_big'), 'error');
        input.value = '';
        return;
    }
    const reader = new FileReader();
    reader.onload = () => {
        profileAvatarDraft = normalizeAvatarDataUrl(reader.result);
        const nameInput = document.getElementById('profileNameInput');
        renderProfileAvatarPreview(profileAvatarDraft, nameInput?.value || getCurrentUser()?.name || '');
    };
    reader.readAsDataURL(file);
}

function syncUserNameInQuizHistory(oldName, newName, email) {
    const history = getQuizHistory();
    if (!history.length) return;

    const oldNorm = String(oldName || '').trim().toLowerCase();
    const emailNorm = String(email || '').trim().toLowerCase();
    let changed = false;

    history.forEach((item) => {
        const itemUser = String(item?.user || '').trim().toLowerCase();
        const itemEmail = String(item?.userEmail || '').trim().toLowerCase();
        const byEmail = emailNorm && itemEmail === emailNorm;
        const byLegacyName = !itemEmail && oldNorm && itemUser === oldNorm;
        if (byEmail || byLegacyName) {
            item.user = newName;
            if (emailNorm) item.userEmail = emailNorm;
            changed = true;
        }
    });

    if (changed) {
        localStorage.setItem('smartquiz_history', JSON.stringify(history));
    }
}

function handleProfileSave(e) {
    if (e) e.preventDefault();
    const user = getCurrentUser();
    if (!user) {
        openModal('login');
        return;
    }

    const nameInput = document.getElementById('profileNameInput');
    const newName = String(nameInput?.value || '').trim();
    if (newName.length < 2) {
        showToast(t('profile_name_required'), 'error');
        return;
    }

    const users = getUsers();
    const idx = findUserIndex(users, user);
    const avatar = normalizeAvatarDataUrl(profileAvatarDraft);
    const oldName = user.name || '';

    if (idx >= 0) {
        users[idx] = sanitizeUserRecord({
            ...users[idx],
            name: newName,
            avatar
        });
        saveUsers(users);
    }

    const updatedUser = sanitizeUserRecord({
        ...user,
        name: newName,
        avatar
    });
    setCurrentUser(updatedUser);
    syncUserNameInQuizHistory(oldName, newName, updatedUser.email);

    checkAuthState();
    renderAiMentorPanel();
    renderSkillTreeSystem();
    renderCompetitionPanel();
    closeModal('profile');
    showToast(t('profile_saved_toast'), 'success');
}

// ===== PARTICLES =====
function initParticles() {
    const container = document.getElementById('particles');
    const count = window.innerWidth < 768 ? 20 : 50;
    for (let i = 0; i < count; i++) {
        const p = document.createElement('div');
        const size = Math.random() * 4 + 1;
        p.style.cssText = `
            position: absolute;
            width: ${size}px; height: ${size}px;
            background: rgba(99,102,241,${Math.random() * 0.3 + 0.1});
            border-radius: 50%;
            left: ${Math.random() * 100}%;
            top: ${Math.random() * 100}%;
            animation: particleFloat ${Math.random() * 10 + 10}s linear infinite;
            animation-delay: ${Math.random() * 10}s;
        `;
        container.appendChild(p);
    }
    const style = document.createElement('style');
    style.textContent = `
        @keyframes particleFloat {
            0% { transform: translateY(0) translateX(0); opacity: 0; }
            10% { opacity: 1; }
            90% { opacity: 1; }
            100% { transform: translateY(-100vh) translateX(${Math.random()*100-50}px); opacity: 0; }
        }
    `;
    document.head.appendChild(style);
}

// ===== SEASONAL THEME =====
function getSeason() {
    const m = new Date().getMonth() + 1;
    if ([12, 1, 2].includes(m)) return 'winter';
    if ([3, 4, 5].includes(m)) return 'spring';
    if ([6, 7, 8].includes(m)) return 'summer';
    return 'autumn';
}

function updateSeasonBadge() {
    const season = getSeason();
    const badge = document.getElementById('seasonBadge');
    if (!badge) return;
    const lang = getLang();
    const map = {
        winter: I18N[lang]?.season_winter || 'Qish',
        spring: I18N[lang]?.season_spring || 'Bahor',
        summer: I18N[lang]?.season_summer || 'Yoz',
        autumn: I18N[lang]?.season_autumn || 'Kuz'
    };
    badge.textContent = map[season] || 'Qish';
}

function applySeasonalTheme() {
    const season = getSeason();
    document.body.classList.remove('season-winter', 'season-spring', 'season-summer', 'season-autumn');
    document.body.classList.add(`season-${season}`);
    updateSeasonBadge();

    const layer = document.getElementById('seasonLayer');
    if (!layer) return;
    layer.innerHTML = '';
    const count = window.innerWidth < 768 ? 20 : 40;
    for (let i = 0; i < count; i++) {
        const el = document.createElement('div');
        el.className = 'season-item';
        const size = Math.random() * 12 + 6;
        const left = Math.random() * 100;
        const duration = Math.random() * 10 + 8;
        const delay = Math.random() * 5;
        const top = Math.random() * -50;
        let shape = '❄';
        if (season === 'spring') shape = '🌸';
        if (season === 'summer') shape = '☀';
        if (season === 'autumn') shape = '🍂';
        el.textContent = shape;
        el.style.cssText = `
            left:${left}%;
            top:${top}vh;
            font-size:${size}px;
            animation-duration:${duration}s;
            animation-delay:${delay}s;
        `;
        layer.appendChild(el);
    }
    initI18n();
}

// ===== NAVBAR =====
function initNavbar() {
    const navbar = document.getElementById('navbar');
    const scrollTop = document.getElementById('scrollTop');

    window.addEventListener('scroll', () => {
        navbar.classList.toggle('scrolled', window.scrollY > 80);
        scrollTop.classList.toggle('active', window.scrollY > 500);
        updateActiveNav();
    });

    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    });
}

function updateActiveNav() {
    const sections = document.querySelectorAll('section[id]');
    const navLinks = document.querySelectorAll('.nav-links a');
    let current = '';
    sections.forEach(section => {
        if (window.scrollY >= section.offsetTop - 100) current = section.getAttribute('id');
    });
    navLinks.forEach(link => {
        link.classList.toggle('active', link.getAttribute('href') === `#${current}`);
    });
}

// ===== MOBILE MENU =====
function toggleMobileMenu() {
    document.getElementById('mobileMenuBtn').classList.toggle('active');
    document.getElementById('mobileMenu').classList.toggle('active');
    document.body.style.overflow = document.getElementById('mobileMenu').classList.contains('active') ? 'hidden' : '';
}
function closeMobileMenu() {
    document.getElementById('mobileMenuBtn').classList.remove('active');
    document.getElementById('mobileMenu').classList.remove('active');
    document.body.style.overflow = '';
}

// ===== SCROLL ANIMATIONS =====
function initScrollAnimations() {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const delay = entry.target.getAttribute('data-delay') || 0;
                setTimeout(() => entry.target.classList.add('visible'), parseInt(delay));
            }
        });
    }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });
    document.querySelectorAll('.animate-on-scroll').forEach(el => observer.observe(el));
}

// ===== TYPING EFFECT =====
function initTypingEffect() {
    const lang = getLang();
    const words = {
        uz: ['testlarga tayyorlaning', 'testlarda mashq qiling', "testlarda muvaffaq bo'ling", "testlarda o'rganing"],
        en: ['prepare for tests', 'practice with quizzes', 'succeed in tests', 'learn by testing'],
        ru: ['готовьтесь к тестам', 'тренируйтесь в тестах', 'добивайтесь успеха', 'учитесь через тесты'],
        es: ['prepárate para los tests', 'practica con quizzes', 'ten éxito en los tests', 'aprende con pruebas']
    }[lang] || ['testlarga tayyorlaning'];
    const element = document.getElementById('typedText');
    if (!element) return;
    const token = ++typingToken;
    let wordIndex = 0, charIndex = 0, isDeleting = false;

    function type() {
        if (token !== typingToken) return;
        const word = words[wordIndex];
        element.textContent = isDeleting
            ? word.substring(0, --charIndex)
            : word.substring(0, ++charIndex);

        let speed = isDeleting ? 50 : 100;
        if (!isDeleting && charIndex === word.length) { speed = 2000; isDeleting = true; }
        else if (isDeleting && charIndex === 0) { isDeleting = false; wordIndex = (wordIndex + 1) % words.length; speed = 300; }
        setTimeout(type, speed);
    }
    type();
}

// ===== COUNT UP =====
function initCountUp() {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.querySelectorAll('[data-count]').forEach(animateCount);
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.5 });
    const stats = document.querySelector('.hero-stats');
    if (stats) observer.observe(stats);
}

function animateCount(el) {
    const target = parseInt(el.getAttribute('data-count'));
    const start = performance.now();
    function update(now) {
        const progress = Math.min((now - start) / 2000, 1);
        el.textContent = Math.floor((1 - Math.pow(1 - progress, 3)) * target);
        if (progress < 1) requestAnimationFrame(update);
    }
    requestAnimationFrame(update);
}


// ===== OPEN TRIVIA DB API =====
const TRIVIA_API_BASE = 'https://opentdb.com/api.php';

// Category mapping for our quiz cards
const QUIZ_CATEGORIES = {
    math: { id: 19, name: 'Matematika', emoji: '📐', gradient: 'linear-gradient(135deg, #667eea, #764ba2)' },
    english: { id: 9, name: 'Ingliz tili — General', emoji: '🇬🇧', gradient: 'linear-gradient(135deg, #f093fb, #f5576c)' },
    science: { id: 17, name: 'Fan — Tabiat', emoji: '🔬', gradient: 'linear-gradient(135deg, #4facfe, #00f2fe)' },
    history: { id: 23, name: 'Tarix', emoji: '📜', gradient: 'linear-gradient(135deg, #f5af19, #f12711)' },
    computers: { id: 18, name: 'Kompyuter fanlari', emoji: '💻', gradient: 'linear-gradient(135deg, #43e97b, #38f9d7)' },
    geography: { id: 22, name: 'Geografiya', emoji: '🌍', gradient: 'linear-gradient(135deg, #fa709a, #fee140)' },
    sports: { id: 21, name: 'Sport', emoji: '⚽', gradient: 'linear-gradient(135deg, #a18cd1, #fbc2eb)' },
    animals: { id: 27, name: 'Hayvonlar olami', emoji: '🐾', gradient: 'linear-gradient(135deg, #ffecd2, #fcb69f)' },
    general: { id: 9, name: 'Umumiy bilim', emoji: '🧠', gradient: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }
};

// Map our filter categories to API categories
const FILTER_MAP = {
    all: null,
    dtm: ['math', 'history', 'science', 'geography'],
    math: ['math'],
    science: ['science', 'computers', 'animals'],
    language: ['english', 'general']
};

// Build quiz card data
function getQuizCards() {
    return [
        { key: 'math', difficulty: 'medium', questions: 10, participants: 12400 },
        { key: 'english', difficulty: 'easy', questions: 10, participants: 18200 },
        { key: 'science', difficulty: 'hard', questions: 10, participants: 8900 },
        { key: 'history', difficulty: 'hard', questions: 10, participants: 23100 },
        { key: 'computers', difficulty: 'medium', questions: 10, participants: 6700 },
        { key: 'geography', difficulty: 'medium', questions: 10, participants: 31500 },
        { key: 'sports', difficulty: 'easy', questions: 10, participants: 15800 },
        { key: 'animals', difficulty: 'easy', questions: 10, participants: 9400 },
        { key: 'general', difficulty: 'medium', questions: 10, participants: 20100 }
    ];
}

function getCategoryForCard(key) {
    if (['math', 'history', 'geography'].includes(key)) return 'dtm';
    if (['science', 'computers', 'animals'].includes(key)) return 'science';
    if (['english', 'general'].includes(key)) return 'language';
    return 'all';
}

function getRequiredLessonCategory(key) {
    if (key === 'math') return 'math';
    if (key === 'computers') return 'it';
    if (['english', 'general'].includes(key)) return 'language';
    return 'science';
}

function hasCompletedLessonForCategory(category) {
    const completed = getCompletedLessons();
    return getYouTubeLessons().some(lesson => lesson.category === category && completed.includes(lesson.videoId));
}

function getLessonCategoryLabel(category) {
    const labels = {
        math: 'Matematika',
        science: 'Fanlar',
        language: 'Tillar',
        it: 'IT'
    };
    return labels[category] || 'Videodars';
}

function loadQuizzes(category = 'all') {
    const grid = document.getElementById('quizzesGrid');
    if (!grid) return;

    let cards = getQuizCards();
    if (category !== 'all') {
        const allowedKeys = FILTER_MAP[category] || [];
        cards = cards.filter(c => allowedKeys.includes(c.key));
    }

    grid.innerHTML = '';
    cards.forEach((card, index) => {
        const cat = QUIZ_CATEGORIES[card.key];
        const requiredCategory = getRequiredLessonCategory(card.key);
        const requiredLabel = getLessonCategoryLabel(requiredCategory);
        const unlocked = hasCompletedLessonForCategory(requiredCategory);
        const diffText = card.difficulty === 'easy' ? 'Oson' : card.difficulty === 'medium' ? "O'rtacha" : 'Qiyin';
        const el = document.createElement('div');
        el.className = `quiz-card animate-on-scroll ${unlocked ? '' : 'locked'}`;
        el.setAttribute('data-delay', (index * 100).toString());
        el.innerHTML = `
            <div class="quiz-card-header" style="background: ${cat.gradient}">
                ${cat.emoji}
                ${unlocked ? '' : '<span class="quiz-lock-badge"><i class="fas fa-lock"></i> Qulflangan</span>'}
            </div>
            <div class="quiz-card-body">
                <h3>${cat.name}</h3>
                <p>${card.questions} ta savol · API dan real vaqtda yuklanadi</p>
                ${unlocked ? '' : `<p class="quiz-lock-note">Avval "${requiredLabel}" bo'yicha kamida 1 ta videodarsni tugating.</p>`}
                <div class="quiz-meta">
                    <div class="quiz-meta-left">
                        <span><i class="fas fa-question-circle"></i> ${card.questions}</span>
                        <span><i class="fas fa-clock"></i> ${card.questions * 2} min</span>
                        <span><i class="fas fa-users"></i> ${(card.participants / 1000).toFixed(1)}K</span>
                    </div>
                    <span class="quiz-difficulty difficulty-${card.difficulty}">${diffText}</span>
                </div>
            </div>
        `;
        el.addEventListener('click', () => {
            if (!unlocked) {
                showToast("Avval videodarsni tugating, keyin test ochiladi.", 'info');
                document.getElementById('videos')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                return;
            }
            startQuizFromCard(card.key, card.difficulty, card.questions);
        });
        grid.appendChild(el);
    });
    initScrollAnimations();
}

// ===== CATEGORY FILTER =====
function initCategoryFilter() {
    document.querySelectorAll('.category-btn').forEach(btn => {
        btn.addEventListener('click', function () {
            document.querySelectorAll('.category-btn').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            loadQuizzes(this.getAttribute('data-category'));
        });
    });
}

// ===== YOUTUBE LESSONS =====
const videoUiState = {
    category: 'all',
    query: '',
    sort: 'recommended'
};

function getYouTubeLessons() {
    return [
        { title: 'Algebra asoslari', channel: 'Khan Academy', duration: '12:43', level: "Boshlang'ich", category: 'math', videoId: 'NybHckSEQBI' },
        { title: 'Trigonometrik formulalar', channel: 'Matematika Darslari', duration: '18:20', level: "O'rtacha", category: 'math', videoId: 'GfMUiCaA7H4' },
        { title: 'Funksiya va grafiklar', channel: 'Khan Academy', duration: '16:10', level: "O'rtacha", category: 'math', videoId: 'LwCRRUa8yTU' },
        { title: 'Calculus foundation', channel: 'Khan Academy', duration: '14:52', level: 'Yuqori', category: 'math', videoId: 'WUvTyaaNkzM' },
        { title: 'Probability basics', channel: 'Khan Academy', duration: '11:34', level: "Boshlang'ich", category: 'math', videoId: 'KzfWUEJjG18' },

        { title: 'Fizika: Mexanika kirish', channel: 'TED-Ed', duration: '10:09', level: "Boshlang'ich", category: 'science', videoId: 'b1t41Q3xRM8' },
        { title: 'Biologiya: Hujayra tuzilishi', channel: 'Amoeba Sisters', duration: '8:31', level: "Boshlang'ich", category: 'science', videoId: '8IlzKri08kk' },
        { title: 'Kimyo: Atomic structure', channel: 'Khan Academy', duration: '13:02', level: "O'rtacha", category: 'science', videoId: 'FSyAehMdpyI' },
        { title: 'Electricity fundamentals', channel: 'CrashCourse', duration: '11:49', level: "O'rtacha", category: 'science', videoId: 'mc979OhitAg' },
        { title: 'Human body systems', channel: 'CrashCourse', duration: '12:14', level: 'Yuqori', category: 'science', videoId: 'uf8bt6fGQyA' },

        { title: 'English grammar - present perfect', channel: 'BBC Learning English', duration: '6:55', level: "O'rtacha", category: 'language', videoId: 'rQ-5GHYwDgs' },
        { title: 'IELTS reading strategy', channel: 'E2 IELTS', duration: '14:52', level: 'Yuqori', category: 'language', videoId: '2KyxTcL-0ZM' },
        { title: 'IELTS writing task 2', channel: 'IELTS Liz', duration: '12:41', level: 'Yuqori', category: 'language', videoId: 'JzBYm7iM4JA' },
        { title: 'Academic listening tips', channel: 'BBC Learning English', duration: '9:18', level: "O'rtacha", category: 'language', videoId: 'wrBk780aOis' },
        { title: 'Speaking band 7+ strategy', channel: 'E2 IELTS', duration: '11:27', level: 'Yuqori', category: 'language', videoId: 'PiqmnPcn1vI' },

        { title: 'JavaScript for beginners', channel: 'freeCodeCamp.org', duration: '19:08', level: "Boshlang'ich", category: 'it', videoId: 'PkZNo7MFNFg' },
        { title: 'Git va GitHub amaliyoti', channel: 'Programming with Mosh', duration: '10:34', level: "O'rtacha", category: 'it', videoId: 'RGOj5yH7evk' },
        { title: 'Python full course', channel: 'freeCodeCamp.org', duration: '26:15', level: "Boshlang'ich", category: 'it', videoId: 'rfscVS0vtbw' },
        { title: 'Python for absolute beginners', channel: 'Programming with Mosh', duration: '14:40', level: "Boshlang'ich", category: 'it', videoId: '_uQrJ0TkZlc' },
        { title: 'React crash course', channel: 'Traversy Media', duration: '22:03', level: "O'rtacha", category: 'it', videoId: 'w7ejDZ8SWv8' },
        { title: 'Node.js API basics', channel: 'freeCodeCamp.org', duration: '17:23', level: "O'rtacha", category: 'it', videoId: 'Oe421EPjeBE' },
        { title: 'SQL fundamentals', channel: 'freeCodeCamp.org', duration: '15:20', level: "O'rtacha", category: 'it', videoId: 'HXV3zeQKqGY' },
        { title: 'Data structures intro', channel: 'freeCodeCamp.org', duration: '13:47', level: 'Yuqori', category: 'it', videoId: '8hly31xKli0' }
    ];
}

const UNIVERSITY_PATHS_BY_TRACK = {
    it: [
        { name: 'TATU', strengths: "Software Engineering, Cybersecurity, Telecom, AI/ML yo'nalishlari kuchli." },
        { name: 'INHA University in Tashkent', strengths: 'Computer Science, Software Engineering va Data Science bo\'yicha kuchli.' },
        { name: 'Amity University Tashkent', strengths: 'IT, Computer Engineering, Digital Business yo\'nalishlari amaliyotga yaqin.' },
        { name: 'New Uzbekistan University', strengths: 'Engineering va zamonaviy texnologik yo\'nalishlar, research muhiti.' }
    ],
    math: [
        { name: "O'zMU", strengths: 'Matematika, Amaliy matematika va fundamental fanlar bo\'yicha kuchli baza.' },
        { name: 'Turin Polytechnic Tashkent', strengths: 'Engineering yo\'nalishlari uchun matematika tayyorgarligi kuchli talab qilinadi.' },
        { name: 'TATU', strengths: 'Data/AI va algorithmik yo\'nalishlarda kuchli matematik baza talab etiladi.' }
    ],
    science: [
        { name: "O'zMU", strengths: 'Fizika, Kimyo, Biologiya bo\'yicha chuqur akademik dasturlar.' },
        { name: 'Toshkent Tibbiyot Akademiyasi', strengths: 'Biologiya va kimyo bazasiga tayangan holda tibbiyot yo\'nalishlari.' },
        { name: 'TDTU', strengths: 'Texnik va muhandislik yo\'nalishlari uchun fizika bazasi kuchli.' }
    ],
    language: [
        { name: 'UWED', strengths: 'Xalqaro munosabatlar, Diplomatiya, Xalqaro huquq yo\'nalishlari.' },
        { name: 'WIUT', strengths: 'Business, Economics, Law va English-medium dasturlari bilan kuchli.' },
        { name: 'UzSWLU', strengths: 'Filologiya, tarjima va xorijiy tillar yo\'nalishlari bo\'yicha ixtisoslashgan.' }
    ]
};

function getDominantCompletedTrack() {
    const completedSet = new Set(getCompletedLessons());
    const counts = { it: 0, math: 0, science: 0, language: 0 };
    getYouTubeLessons().forEach((lesson) => {
        if (completedSet.has(lesson.videoId) && counts[lesson.category] != null) {
            counts[lesson.category] += 1;
        }
    });
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    if (!entries.length || entries[0][1] === 0) return null;
    return entries[0][0];
}

function getTrackLabel(track) {
    const labels = {
        it: t('track_it'),
        math: t('track_math'),
        science: t('track_science'),
        language: t('track_language')
    };
    return labels[track] || t('track_unknown');
}

function hasCompletedTrackLesson(track, completedSet) {
    const set = completedSet instanceof Set ? completedSet : new Set(getCompletedLessons());
    return getYouTubeLessons().some((lesson) => lesson.category === track && set.has(lesson.videoId));
}

function getCompletedCountByTrack(completedSet) {
    const counts = { it: 0, math: 0, science: 0, language: 0 };
    const set = completedSet instanceof Set ? completedSet : new Set(getCompletedLessons());
    getYouTubeLessons().forEach((lesson) => {
        if (counts[lesson.category] != null && set.has(lesson.videoId)) {
            counts[lesson.category] += 1;
        }
    });
    return counts;
}

function renderUniversityTrackBlock(track, completedSet) {
    const label = getTrackLabel(track);
    const unlocked = hasCompletedTrackLesson(track, completedSet);

    if (!unlocked) {
        return `
            <section class="uni-track-block">
                <div class="university-path-head">
                    <div>
                        <div class="university-path-title">${t('uni_locked_title', { track: label })}</div>
                        <div class="university-path-sub">${t('uni_locked_sub')}</div>
                    </div>
                    <span class="university-tag">${label}</span>
                </div>
                <div class="uni-empty">${t('uni_locked_msg', { track: label })}</div>
            </section>
        `;
    }

    const universities = UNIVERSITY_PATHS_BY_TRACK[track] || [];
    return `
        <section class="uni-track-block">
            <div class="university-path-head">
                <div>
                    <div class="university-path-title">${t('uni_ready_title', { track: label })}</div>
                    <div class="university-path-sub">${t('uni_ready_sub')}</div>
                </div>
                <span class="university-tag">${label}</span>
            </div>
            <div class="university-path-grid">
                ${universities.map((u) => `
                    <article class="uni-card">
                        <h4>${u.name}</h4>
                        <p>${u.strengths}</p>
                    </article>
                `).join('')}
            </div>
        </section>
    `;
}

function renderUniversityPathways(selectedCategory, completedSet) {
    const wrap = document.getElementById('universityPathWrap');
    if (!wrap) return;
    const tracks = ['it', 'math', 'science', 'language'];
    const counts = getCompletedCountByTrack(completedSet);
    const hasAnyCompleted = tracks.some((track) => counts[track] > 0);

    if (selectedCategory === 'all') {
        if (!hasAnyCompleted) {
            wrap.innerHTML = `
                <div class="university-path-head">
                    <div>
                        <div class="university-path-title">${t('uni_head_title')}</div>
                        <div class="university-path-sub">${t('uni_head_sub')}</div>
                    </div>
                    <span class="university-tag">${t('uni_tag')}</span>
                </div>
                <div class="uni-empty">${t('uni_empty_hint')}</div>
            `;
            return;
        }

        const orderedTracks = [...tracks].sort((a, b) => counts[b] - counts[a]);
        wrap.innerHTML = orderedTracks.map((track) => renderUniversityTrackBlock(track, completedSet)).join('');
        return;
    }

    const track = tracks.includes(selectedCategory) ? selectedCategory : null;
    if (!track) {
        wrap.innerHTML = `
            <div class="university-path-head">
                <div>
                    <div class="university-path-title">${t('uni_head_title')}</div>
                    <div class="university-path-sub">${t('uni_head_sub')}</div>
                </div>
                <span class="university-tag">${t('uni_tag')}</span>
            </div>
            <div class="uni-empty">${t('uni_empty_hint')}</div>
        `;
        return;
    }

    wrap.innerHTML = renderUniversityTrackBlock(track, completedSet);
}

function getVideoCompletionLog() {
    return JSON.parse(localStorage.getItem('smartquiz_video_completion_log') || '[]');
}

function setVideoCompletionLog(items) {
    localStorage.setItem('smartquiz_video_completion_log', JSON.stringify(items));
}

function getTodayIso() {
    return new Date().toISOString().slice(0, 10);
}

function logDailyActivity() {
    const key = 'smartquiz_activity_days';
    const today = getTodayIso();
    const days = JSON.parse(localStorage.getItem(key) || '[]');
    if (!days.includes(today)) {
        days.push(today);
        days.sort();
        localStorage.setItem(key, JSON.stringify(days.slice(-60)));
    }
}

function getActivityStreak() {
    const days = JSON.parse(localStorage.getItem('smartquiz_activity_days') || '[]');
    if (!days.length) return 0;
    const set = new Set(days);
    let streak = 0;
    let cursor = new Date(`${getTodayIso()}T00:00:00`);
    while (true) {
        const key = cursor.toISOString().slice(0, 10);
        if (!set.has(key)) break;
        streak++;
        cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
}

function durationToSeconds(duration) {
    const parts = String(duration || '0:00').split(':').map(v => parseInt(v, 10) || 0);
    if (parts.length === 2) return (parts[0] * 60) + parts[1];
    if (parts.length === 3) return (parts[0] * 3600) + (parts[1] * 60) + parts[2];
    return 0;
}

function levelWeight(level) {
    if (String(level).toLowerCase().includes('boshlang')) return 1;
    if (String(level).toLowerCase().includes("o'rtacha")) return 2;
    return 3;
}

function categoryWeight(category) {
    const map = { math: 1, science: 2, language: 3, it: 4 };
    return map[category] || 99;
}

function normalizeText(value) {
    return String(value || '').toLowerCase();
}

function sortLessons(lessons, sort, completedSet) {
    const list = [...lessons];
    if (sort === 'duration_asc') return list.sort((a, b) => durationToSeconds(a.duration) - durationToSeconds(b.duration));
    if (sort === 'duration_desc') return list.sort((a, b) => durationToSeconds(b.duration) - durationToSeconds(a.duration));
    if (sort === 'title_asc') return list.sort((a, b) => a.title.localeCompare(b.title));
    if (sort === 'title_desc') return list.sort((a, b) => b.title.localeCompare(a.title));

    return list.sort((a, b) => {
        const doneA = completedSet.has(a.videoId) ? 1 : 0;
        const doneB = completedSet.has(b.videoId) ? 1 : 0;
        if (doneA !== doneB) return doneA - doneB;
        const catDiff = categoryWeight(a.category) - categoryWeight(b.category);
        if (catDiff !== 0) return catDiff;
        return levelWeight(a.level) - levelWeight(b.level);
    });
}

function getTodayMission() {
    const today = getTodayIso();
    const completedVideosToday = getVideoCompletionLog().filter(item => (item.date || '').startsWith(today)).length;
    const completedQuizzesToday = getQuizHistory().filter(item => (item.date || '').startsWith(today)).length;
    return {
        videos: completedVideosToday,
        quizzes: completedQuizzesToday,
        done: completedVideosToday >= 1 && completedQuizzesToday >= 1
    };
}

function renderVideoInsights(filteredLessons, allLessons, completedSet) {
    const panel = document.getElementById('videoInsights');
    if (!panel) return;

    const total = allLessons.length;
    const completed = allLessons.filter(v => completedSet.has(v.videoId)).length;
    const percent = total ? Math.round((completed / total) * 100) : 0;
    const streak = getActivityStreak();
    const mission = getTodayMission();
    const source = filteredLessons.length ? filteredLessons : allLessons;
    const nextLesson = source.find(v => !completedSet.has(v.videoId)) || allLessons.find(v => !completedSet.has(v.videoId));
    const nextTitleSafe = nextLesson ? nextLesson.title.replace(/'/g, "\\'") : '';

    panel.innerHTML = `
        <article class="video-insight-card">
            <h4>${t('vi_progress_title')}</h4>
            <div class="video-insight-main">${completed}/${total}</div>
            <div class="video-insight-sub">${t('vi_progress_sub', { percent })}</div>
            <div class="video-progress-bar">
                <div class="video-progress-fill" style="width:${percent}%"></div>
            </div>
        </article>
        <article class="video-insight-card">
            <h4>${t('vi_retention_title')}</h4>
            <div class="video-insight-main">${streak} ${t('vi_days_suffix')}</div>
            <div class="video-insight-sub">${t('vi_streak_sub')}</div>
            <div class="video-insight-sub" style="margin-top:8px;">
                ${t('vi_mission', {
                    videos: mission.videos,
                    quizzes: mission.quizzes,
                    status: mission.done ? t('vi_mission_done') : t('vi_mission_progress')
                })}
            </div>
        </article>
        <article class="video-insight-card">
            <h4>${t('vi_next_title')}</h4>
            ${nextLesson
            ? `
                <div class="video-insight-main" style="font-size:16px;line-height:1.4;">${nextLesson.title}</div>
                <div class="video-insight-sub">${nextLesson.channel} • ${nextLesson.duration}</div>
                <button type="button" class="btn btn-primary btn-small video-reco-btn" onclick="openVideoPlayer('${nextLesson.videoId}', '${nextTitleSafe}')">${t('vi_watch_btn')}</button>
            `
            : `
                <div class="video-insight-main" style="font-size:16px;">${t('vi_all_done_title')}</div>
                <div class="video-insight-sub">${t('vi_all_done_sub')}</div>
            `}
        </article>
    `;
}

function loadYouTubeLessons(category = videoUiState.category) {
    const grid = document.getElementById('videoGrid');
    if (!grid) return;
    videoUiState.category = category || videoUiState.category;

    const lessons = getYouTubeLessons();
    const completedSet = new Set(getCompletedLessons());
    let filtered = videoUiState.category === 'all'
        ? lessons
        : lessons.filter(lesson => lesson.category === videoUiState.category);

    if (videoUiState.query) {
        filtered = filtered.filter(lesson => {
            const q = normalizeText(videoUiState.query);
            return normalizeText(lesson.title).includes(q) || normalizeText(lesson.channel).includes(q);
        });
    }

    filtered = sortLessons(filtered, videoUiState.sort, completedSet);
    renderVideoInsights(filtered, lessons, completedSet);
    renderUniversityPathways(videoUiState.category, completedSet);

    grid.innerHTML = '';
    if (!filtered.length) {
        grid.innerHTML = `<div class="video-empty">${t('vi_empty')}</div>`;
        return;
    }

    filtered.forEach((lesson, index) => {
        const done = completedSet.has(lesson.videoId);
        const safeTitle = lesson.title.replace(/'/g, "\\'");
        const card = document.createElement('article');
        card.className = 'video-card animate-on-scroll';
        card.setAttribute('data-delay', (index * 80).toString());
        card.innerHTML = `
            <button type="button" class="video-thumb-wrap" onclick="openVideoPlayer('${lesson.videoId}', '${safeTitle}')">
                <img class="video-thumb" src="https://img.youtube.com/vi/${lesson.videoId}/hqdefault.jpg" alt="${lesson.title}">
                <span class="video-duration">${lesson.duration}</span>
                <span class="video-play"><i class="fas fa-play"></i></span>
            </button>
            <div class="video-card-body">
                <h3>${lesson.title}</h3>
                <p>${lesson.channel}</p>
                <div class="video-meta">
                    <span class="video-level">${lesson.level}</span>
                    <button type="button" class="video-link" onclick="openVideoPlayer('${lesson.videoId}', '${safeTitle}')">
                        ${t('vi_watch_btn')} <i class="fas fa-play"></i>
                    </button>
                </div>
                <button class="btn btn-ghost btn-block video-complete-btn ${done ? 'done' : ''}" onclick="markLessonComplete('${lesson.videoId}')">
                    ${done ? `<i class="fas fa-check-circle"></i> ${t('vi_done_btn')}` : `<i class="fas fa-check"></i> ${t('vi_mark_done_btn')}`}
                </button>
            </div>
        `;
        grid.appendChild(card);
    });

    initScrollAnimations();
}

function openVideoPlayer(videoId, title = '') {
    const modal = document.getElementById('videoPlayerModal');
    const frame = document.getElementById('videoPlayerFrame');
    const heading = document.getElementById('videoPlayerTitle');
    if (!modal || !frame) return;

    const id = String(videoId || '').trim();
    if (!id) return;

    frame.src = `https://www.youtube.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0&modestbranding=1`;
    if (heading) heading.textContent = title || t('video_modal_title');
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeVideoPlayer() {
    const modal = document.getElementById('videoPlayerModal');
    const frame = document.getElementById('videoPlayerFrame');
    if (frame) frame.src = '';
    if (modal) modal.classList.remove('active');
    document.body.style.overflow = '';
}

function initVideoFilter() {
    const buttons = document.querySelectorAll('.video-filter-btn');
    if (buttons.length) {
        buttons.forEach(btn => {
            btn.addEventListener('click', function () {
                buttons.forEach(b => b.classList.remove('active'));
                this.classList.add('active');
                videoUiState.category = this.getAttribute('data-video-category') || 'all';
                loadYouTubeLessons(videoUiState.category);
            });
        });
    }

    const searchInput = document.getElementById('videoSearchInput');
    if (searchInput) {
        searchInput.addEventListener('input', () => {
            videoUiState.query = searchInput.value.trim();
            loadYouTubeLessons(videoUiState.category);
        });
    }

    const sortSelect = document.getElementById('videoSortSelect');
    if (sortSelect) {
        sortSelect.addEventListener('change', () => {
            videoUiState.sort = sortSelect.value || 'recommended';
            loadYouTubeLessons(videoUiState.category);
        });
    }
}

function markLessonComplete(videoId) {
    const completed = getCompletedLessons();
    let justCompleted = false;
    if (!completed.includes(videoId)) {
        completed.push(videoId);
        setCompletedLessons(completed);
        justCompleted = true;

        const gainedXp = awardUserXp(VIDEO_COMPLETE_XP, 'video', { videoId });

        const logs = getVideoCompletionLog();
        logs.push({ videoId, date: new Date().toISOString() });
        setVideoCompletionLog(logs);
        logDailyActivity();

        showToast(`Dars tugatildi. +${gainedXp} XP qo'shildi. Mos testlar endi ochildi.`, 'success');
    }
    if (justCompleted) {
        trackEvent('video_completed', { videoId });
    }

    loadYouTubeLessons(videoUiState.category);

    const activeQuizBtn = document.querySelector('.category-btn.active');
    const quizCategory = activeQuizBtn ? activeQuizBtn.getAttribute('data-category') : 'all';
    loadQuizzes(quizCategory);
    renderAiMentorPanel();
    renderSkillTreeSystem();
    renderCompetitionPanel();
    renderProfileModal();
}

// ===== AI MENTOR / SKILL TREE / LIVE COMPETITION / 3D LAB =====
const TRACK_KEYS = ['it', 'math', 'science', 'language'];
const MENTOR_TRACK_KEY_BASE = 'smartquiz_mentor_track';
const LIVE_COMPETITION_KEY_BASE = 'smartquiz_live_competition';
const LIVE_COMPETITION_DURATION = 300;
const SKILL_XP_PER_LEVEL = 240;

let competitionTicker = null;
let competitionStateCache = null;
let learning3DFrame = null;
const learning3DState = {
    scene: 'physics',
    rotationOffset: 22,
    zoom: 1,
    historyBattleIndex: 0,
    ctx: null,
    width: 0,
    height: 0,
    bound: false,
    interactionBound: false,
    isDragging: false,
    lastPointerX: 0,
    lastPointerY: 0,
    touchDistance: 0,
    baseZoom: 1
};
const LEARNING3D_ROTATION_MIN = -60;
const LEARNING3D_ROTATION_MAX = 60;
const LEARNING3D_ZOOM_MIN = 0.7;
const LEARNING3D_ZOOM_MAX = 1.3;

const LEARNING_3D_SCENES = {
    physics: {
        titleKey: 'lab_physics_title',
        descKey: 'lab_physics_desc',
        shortKey: 'lab_physics_short'
    },
    biology: {
        titleKey: 'lab_biology_title',
        descKey: 'lab_biology_desc',
        shortKey: 'lab_biology_short'
    },
    history: {
        titleKey: 'lab_history_title',
        descKey: 'lab_history_desc',
        shortKey: 'lab_history_short'
    }
};

const HISTORY_BATTLES = [
    {
        name: 'Loy jangi',
        year: '1365',
        location: "Movarounnahr",
        commanderA: 'Amir Temur',
        commanderB: "Ilyosxo'ja",
        troopsA: 32000,
        troopsB: 38000,
        formationA: "Qanotli saf",
        formationB: "Markaziy bosim",
        formationAKey: 'flank',
        formationBKey: 'line',
        outcome: "Kuchli yomg'ir va loy sababli jang murakkablashgan, markazda bosim yuqori bo'lgan."
    },
    {
        name: 'Anqara jangi',
        year: '1402',
        location: 'Anqara',
        commanderA: 'Amir Temur',
        commanderB: 'Yildirim Boyazid',
        troopsA: 140000,
        troopsB: 85000,
        formationA: 'Qamrovli yarimoy',
        formationB: 'Markazlashgan front',
        formationAKey: 'crescent',
        formationBKey: 'line',
        outcome: "Temur qo'shini qanotlardan qamrab, Usmonli markazini bo'lib tashlagan."
    },
    {
        name: 'Gavgamela jangi',
        year: 'm.a. 331',
        location: 'Mesopotamiya',
        commanderA: 'Aleksandr Makedonskiy',
        commanderB: 'Doro III',
        troopsA: 47000,
        troopsB: 100000,
        formationA: 'Klin (wedge)',
        formationB: 'Keng yoyilgan saf',
        formationAKey: 'wedge',
        formationBKey: 'line',
        outcome: "Aleksandr markazga klin bilan zarba berib, boshqaruv markazini buzgan."
    },
    {
        name: 'Kann jangi',
        year: 'm.a. 216',
        location: 'Italiya',
        commanderA: 'Gannibal',
        commanderB: 'Varro va Paullus',
        troopsA: 50000,
        troopsB: 86000,
        formationA: 'Ikki qanotli qamal',
        formationB: 'Qalin markaz',
        formationAKey: 'crescent',
        formationBKey: 'line',
        outcome: "Hannibal klassik ikki tomonlama qamal taktikasini muvaffaqiyatli qo'llagan."
    },
    {
        name: 'Austerlits jangi',
        year: '1805',
        location: 'Austerlits',
        commanderA: 'Napoleon Bonapart',
        commanderB: 'Aleksandr I va Frants II',
        troopsA: 73000,
        troopsB: 85000,
        formationA: 'Soxta chekinish + markaziy zarba',
        formationB: 'Keng qanotli hujum',
        formationAKey: 'line',
        formationBKey: 'flank',
        outcome: "Napoleon markazni yorib, ittifoqchilar aloqasini uzgan."
    },
    {
        name: 'Vaterloo jangi',
        year: '1815',
        location: 'Belgiya',
        commanderA: 'Napoleon Bonapart',
        commanderB: 'Wellington va Blyuxer',
        troopsA: 72000,
        troopsB: 118000,
        formationA: 'To‘lqinli frontal hujum',
        formationB: 'Mudofaa + qarshi hujum',
        formationAKey: 'line',
        formationBKey: 'line',
        outcome: "Koalitsiya kuchlari birlashib Napoleon qo'shinini to'xtatgan."
    },
    {
        name: 'Stalingrad jangi',
        year: '1942-1943',
        location: 'Stalingrad',
        commanderA: 'G. Jukov / A. Vasilevskiy',
        commanderB: 'F. Paulus',
        troopsA: 1100000,
        troopsB: 850000,
        formationA: 'Halqa (encirclement)',
        formationB: 'Shahar ichki fronti',
        formationAKey: 'crescent',
        formationBKey: 'line',
        outcome: "Sovet qo'shinlari halqa taktikasida 6-armiyani qurshab yakuniy burilish yasagan."
    },
    {
        name: 'Normandiya amaliyoti',
        year: '1944',
        location: 'Normandiya',
        commanderA: 'D. Eyzenxauer',
        commanderB: 'E. Rommel',
        troopsA: 156000,
        troopsB: 50000,
        formationA: 'Desant + sektorli kirish',
        formationB: 'Qirg‘oq mudofaasi',
        formationAKey: 'wedge',
        formationBKey: 'line',
        outcome: "Dengiz-desant operatsiyasi g'arbiy frontni ochib bergan."
    },
    {
        name: 'Yarmuk jangi',
        year: '636',
        location: 'Yarmuk vodiysi',
        commanderA: 'Xolid ibn Valid',
        commanderB: 'Vahon',
        troopsA: 36000,
        troopsB: 80000,
        formationA: 'Harakatchan qanot',
        formationB: 'Keng frontli saf',
        formationAKey: 'flank',
        formationBKey: 'line',
        outcome: "Harakatchan otliq kuchlar orqali front bo'linib, ustunlik qo'lga kiritilgan."
    },
    {
        name: 'Mohi jangi',
        year: '1241',
        location: 'Vengriya',
        commanderA: 'Batuxon',
        commanderB: 'Bela IV',
        troopsA: 70000,
        troopsB: 60000,
        formationA: 'Soxta chekinish + qamal',
        formationB: 'Lager mudofaasi',
        formationAKey: 'crescent',
        formationBKey: 'line',
        outcome: "Mo‘g‘ul kuchlari manevr va qamal bilan hal qiluvchi g‘alabaga erishgan."
    },
    {
        name: 'Kosovo jangi',
        year: '1389',
        location: 'Kosovo maydoni',
        commanderA: 'Sulton Murad I',
        commanderB: 'Knyaz Lazar',
        troopsA: 40000,
        troopsB: 30000,
        formationA: 'Markaz + otliq qanotlar',
        formationB: 'Og‘ir markaziy saf',
        formationAKey: 'line',
        formationBKey: 'wedge',
        outcome: "Jang qattiq yo'qotishlar bilan kechgan, strategik ustunlik Usmonlilar tomonga og'gan."
    },
    {
        name: 'Ayn Jalut jangi',
        year: '1260',
        location: 'Falastin',
        commanderA: 'Qutuz va Baybars',
        commanderB: 'Kitbuqa',
        troopsA: 24000,
        troopsB: 20000,
        formationA: 'Pushtiqarshi hujum',
        formationB: 'Tezkor markaziy bosim',
        formationAKey: 'flank',
        formationBKey: 'line',
        outcome: "Mamluklar mo‘g‘ul yurishini to‘xtatib, hududiy burilish yasagan."
    }
];

const ADVANCED_PRODUCT_BACKLOG = [
    { id: 'portfolio_builder', label: 'Portfolio Builder', status: 'planned' },
    { id: 'microlearning', label: 'Microlearning (short video + quick test)', status: 'planned' },
    { id: 'ai_exam_simulator', label: 'AI Exam Simulator (IELTS/SAT/CEFR)', status: 'planned' },
    { id: 'mentor_booking', label: 'Mentor Booking + Zoom', status: 'planned' },
    { id: 'global_community', label: 'Global Community (forum + profile + badges)', status: 'planned' },
    { id: 'offline_mode', label: 'Offline App Mode + sync', status: 'planned' }
];

function randomInt(min, max) {
    const lo = Math.ceil(min);
    const hi = Math.floor(max);
    return Math.floor(Math.random() * (hi - lo + 1)) + lo;
}

function getScopedStorageKey(base) {
    const user = getCurrentUser();
    const id = user?.email || user?.phone || 'guest';
    const safe = String(id).toLowerCase().replace(/[^a-z0-9@._-]/g, '');
    return `${base}_${safe}`;
}

function getMentorTrackStorageKey() {
    return getScopedStorageKey(MENTOR_TRACK_KEY_BASE);
}

function normalizeTrackKey(value, fallback = 'science') {
    const v = String(value || '').toLowerCase();
    if (v === 'it' || v.includes('computer') || v.includes('dastur')) return 'it';
    if (v === 'math' || v.includes('math') || v.includes('algebra') || v.includes('geometr')) return 'math';
    if (v === 'language' || v.includes('language') || v.includes('english') || v.includes('ielts') || v.includes('gramm')) return 'language';
    if (v === 'science' || v.includes('science') || v.includes('fizik') || v.includes('kimyo') || v.includes('biolog') || v.includes('history') || v.includes('tarix')) return 'science';
    return fallback;
}

function inferTrackFromQuizCategory(category) {
    return normalizeTrackKey(category, 'science');
}

function getUserQuizHistory() {
    const history = getQuizHistory();
    const user = getCurrentUser();
    if (!user) return history.filter((item) => String(item?.user || '').toLowerCase() === 'mehmon');
    const name = String(user.name || '').trim().toLowerCase();
    const email = String(user.email || '').trim().toLowerCase();
    return history.filter((item) => {
        const u = String(item?.user || '').trim().toLowerCase();
        const ue = String(item?.userEmail || '').trim().toLowerCase();
        return (email && ue === email) || u === name || (email && u === email);
    });
}

function getMentorSelectedTrack() {
    const raw = localStorage.getItem(getMentorTrackStorageKey()) || 'auto';
    return ['auto', ...TRACK_KEYS].includes(raw) ? raw : 'auto';
}

function getEffectiveMentorTrack(selected) {
    const raw = selected || getMentorSelectedTrack();
    if (raw !== 'auto') return raw;
    return getDominantCompletedTrack() || 'science';
}

function getDateKeyByOffset(offset) {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return d.toISOString().slice(0, 10);
}

function averagePercent(items) {
    const list = Array.isArray(items) ? items : [];
    if (!list.length) return 0;
    const total = list.reduce((sum, item) => sum + (Number(item?.percent) || 0), 0);
    return Math.round(total / list.length);
}

function getVideoMinutesForDate(dateKey, track) {
    const logs = getVideoCompletionLog();
    const lessons = getYouTubeLessons();
    let seconds = 0;
    logs.forEach((entry) => {
        if (!String(entry?.date || '').startsWith(dateKey)) return;
        const lesson = lessons.find((item) => item.videoId === entry.videoId);
        if (!lesson) return;
        if (track && lesson.category !== track) return;
        seconds += durationToSeconds(lesson.duration);
    });
    return Math.round(seconds / 60);
}

function getMentorLevelKey(score) {
    if (score >= 85) return 'mentor_level_advanced';
    if (score >= 65) return 'mentor_level_intermediate';
    return 'mentor_level_beginner';
}

function getMentorSnapshot() {
    const selectedTrack = getMentorSelectedTrack();
    const effectiveTrack = getEffectiveMentorTrack(selectedTrack);
    const history = getUserQuizHistory();
    const today = getDateKeyByOffset(0);
    const yesterday = getDateKeyByOffset(-1);

    const trackHistory = history.filter((item) => inferTrackFromQuizCategory(item?.category) === effectiveTrack);
    const useHistory = trackHistory.length ? trackHistory : history;
    const recent = useHistory.slice(0, 8);
    const avgScore = averagePercent(recent);
    const todayQuizzes = useHistory.filter((item) => String(item?.date || '').startsWith(today));
    const yesterdayQuizzes = useHistory.filter((item) => String(item?.date || '').startsWith(yesterday));
    const todayAvg = averagePercent(todayQuizzes);
    const yesterdayAvg = averagePercent(yesterdayQuizzes);
    const fallbackBase = avgScore || 0;
    const deltaSource = yesterdayQuizzes.length ? yesterdayAvg : fallbackBase;
    const improvement = todayQuizzes.length ? Math.round(todayAvg - deltaSource) : 0;

    const byTrack = { it: [], math: [], science: [], language: [] };
    history.forEach((item) => {
        const key = inferTrackFromQuizCategory(item?.category);
        if (byTrack[key]) byTrack[key].push(item);
    });
    const weakTrack = TRACK_KEYS
        .map((track) => ({ track, avg: averagePercent(byTrack[track]) || 100 }))
        .sort((a, b) => a.avg - b.avg)[0]?.track || effectiveTrack;

    const videoMinutesToday = getVideoMinutesForDate(today, effectiveTrack);
    const streak = getActivityStreak();

    return {
        selectedTrack,
        effectiveTrack,
        avgScore,
        levelKey: getMentorLevelKey(avgScore),
        todayQuizCount: todayQuizzes.length,
        todayVideoMinutes: videoMinutesToday,
        streak,
        improvement,
        weakTrack
    };
}

function buildMentorRoadmapItems(snapshot) {
    const quizGoal = Math.max(1, snapshot.avgScore >= 75 ? 2 : 1);
    const videoGoal = snapshot.avgScore >= 75 ? 18 : 24;
    return [
        {
            done: snapshot.todayQuizCount >= 1,
            text: t('mentor_step_1', { track: getTrackLabel(snapshot.effectiveTrack) })
        },
        {
            done: snapshot.todayVideoMinutes >= 12,
            text: t('mentor_step_2', { weak: getTrackLabel(snapshot.weakTrack) })
        },
        {
            done: snapshot.todayQuizCount >= quizGoal && snapshot.todayVideoMinutes >= videoGoal,
            text: t('mentor_step_3', { quizzes: quizGoal, minutes: videoGoal })
        },
        {
            done: snapshot.streak >= 3,
            text: t('mentor_step_4', { days: 3 })
        }
    ];
}

function getMentorFeedbackText(snapshot) {
    if (!snapshot.todayQuizCount && !snapshot.todayVideoMinutes) return t('mentor_feedback_start');
    if (snapshot.improvement > 0) return t('mentor_feedback_up', { percent: Math.abs(snapshot.improvement) });
    if (snapshot.improvement < 0) return t('mentor_feedback_down', { percent: Math.abs(snapshot.improvement) });
    return t('mentor_feedback_flat');
}

function renderAiMentorPanel() {
    const wrap = document.getElementById('ai-mentor');
    if (!wrap) return;

    const snapshot = getMentorSnapshot();
    const levelEl = document.getElementById('mentorLevelBadge');
    const scoreEl = document.getElementById('mentorScoreValue');
    const feedbackEl = document.getElementById('mentorDailyFeedback');
    const roadmapEl = document.getElementById('mentorRoadmapList');
    const quizCountEl = document.getElementById('mentorTodayQuizCount');
    const videoMinEl = document.getElementById('mentorTodayVideoMinutes');
    const streakEl = document.getElementById('mentorCurrentStreak');
    const select = document.getElementById('mentorTrackSelect');

    if (select) select.value = snapshot.selectedTrack;
    if (levelEl) levelEl.textContent = t(snapshot.levelKey);
    if (scoreEl) scoreEl.textContent = `${snapshot.avgScore}%`;
    if (feedbackEl) feedbackEl.textContent = getMentorFeedbackText(snapshot);
    if (quizCountEl) quizCountEl.textContent = String(snapshot.todayQuizCount);
    if (videoMinEl) videoMinEl.textContent = `${snapshot.todayVideoMinutes}m`;
    if (streakEl) streakEl.textContent = String(snapshot.streak);

    if (roadmapEl) {
        const items = buildMentorRoadmapItems(snapshot);
        roadmapEl.innerHTML = items.map((item) => `
            <li class="${item.done ? 'done' : ''}">
                ${item.done ? '<i class="fas fa-check-circle"></i> ' : '<i class="fas fa-circle-notch"></i> '}
                ${escapeHtml(item.text)}
            </li>
        `).join('');
    }
}

function initMentorSystem() {
    const select = document.getElementById('mentorTrackSelect');
    if (select && !select.dataset.bound) {
        select.dataset.bound = '1';
        select.addEventListener('change', () => {
            localStorage.setItem(getMentorTrackStorageKey(), select.value || 'auto');
            renderAiMentorPanel();
        });
    }
    const refreshBtn = document.getElementById('mentorRefreshBtn');
    if (refreshBtn && !refreshBtn.dataset.bound) {
        refreshBtn.dataset.bound = '1';
        refreshBtn.addEventListener('click', () => {
            renderAiMentorPanel();
            showToast(t('mentor_toast_refreshed'), 'success');
        });
    }
    renderAiMentorPanel();
}

function getSkillSnapshot() {
    let xpState = getUserXpState();

    if (xpState.total <= 0) {
        const history = getUserQuizHistory();
        const legacyQuizXp = history.reduce((sum, item) => sum + Math.max(10, Math.round((Number(item?.percent) || 0) * 0.8)), 0);
        const legacyVideoXp = getCompletedLessons().length * VIDEO_COMPLETE_XP;
        const legacyStreakXp = getActivityStreak() * 12;
        const legacyTotal = legacyQuizXp + legacyVideoXp + legacyStreakXp;
        if (legacyTotal > 0) {
            xpState = {
                total: legacyTotal,
                quiz: legacyQuizXp,
                video: legacyVideoXp,
                other: legacyStreakXp,
                log: xpState.log || []
            };
            setUserXpState(xpState);
        }
    }

    const totalXp = normalizeXpNumber(xpState.total);
    const level = Math.max(1, Math.floor(totalXp / SKILL_XP_PER_LEVEL) + 1);
    const levelProgress = totalXp - ((level - 1) * SKILL_XP_PER_LEVEL);
    const nextLevelXp = level * SKILL_XP_PER_LEVEL;
    const toNext = Math.max(0, nextLevelXp - totalXp);
    const bossRequiredXp = level * SKILL_XP_PER_LEVEL;

    return {
        totalXp,
        level,
        levelProgress,
        toNext,
        bossRequiredXp
    };
}

function getSkillNodes(snapshot) {
    const base = (snapshot.level - 1) * SKILL_XP_PER_LEVEL;
    return [
        { key: 'skill_node_1', threshold: base + 48 },
        { key: 'skill_node_2', threshold: base + 108 },
        { key: 'skill_node_3', threshold: base + 176 },
        { key: 'skill_node_boss', threshold: base + SKILL_XP_PER_LEVEL }
    ].map((node) => {
        const completed = snapshot.totalXp >= node.threshold;
        return { ...node, completed };
    });
}

function buildSkillLeaderboard(snapshot) {
    const seeds = [
        { name: 'Amina R.', xp: 3840 },
        { name: 'Bekzod T.', xp: 3510 },
        { name: 'Sardor A.', xp: 3330 },
        { name: 'Madinabonu K.', xp: 3175 },
        { name: 'Javohir N.', xp: 2960 },
        { name: 'Mohira S.', xp: 2820 },
        { name: 'Jasur K.', xp: 2675 },
        { name: 'Nilufar D.', xp: 2540 }
    ];

    const meName = getCurrentUser()?.name || t('skill_you_guest');
    const meEntry = {
        name: meName,
        xp: snapshot.totalXp,
        you: true
    };

    const board = [...seeds, meEntry].sort((a, b) => b.xp - a.xp);
    const myRank = board.findIndex((row) => row.you) + 1;
    return { board, myRank };
}

function renderSkillTreeSystem() {
    const section = document.getElementById('skill-tree');
    if (!section) return;

    const snapshot = getSkillSnapshot();
    const nodes = getSkillNodes(snapshot);
    const leaderboard = buildSkillLeaderboard(snapshot);

    const xpEl = document.getElementById('skillXpValue');
    const levelEl = document.getElementById('skillLevelValue');
    const rankEl = document.getElementById('skillRankValue');
    const nodesEl = document.getElementById('skillTreeNodes');
    const boardEl = document.getElementById('globalLeaderboardList');
    const bossBtn = document.getElementById('startBossQuizBtn');

    if (xpEl) xpEl.textContent = String(snapshot.totalXp);
    if (levelEl) levelEl.textContent = String(snapshot.level);
    if (rankEl) rankEl.textContent = `#${leaderboard.myRank}`;

    if (nodesEl) {
        const currentIndex = nodes.findIndex((n) => !n.completed);
        nodesEl.innerHTML = nodes.map((node, index) => {
            const stateClass = node.completed ? 'completed' : (index === currentIndex ? 'current' : 'locked');
            const required = Math.max(0, node.threshold - snapshot.totalXp);
            const meta = node.completed
                ? t('skill_done')
                : t('skill_need_xp', { xp: required });
            return `
                <article class="skill-node ${stateClass}">
                    <span class="title">${escapeHtml(t(node.key))}</span>
                    <span class="meta">${escapeHtml(meta)}</span>
                </article>
            `;
        }).join('');
    }

    if (boardEl) {
        const topRows = leaderboard.board.slice(0, 6);
        const hasMeInTop = topRows.some((row) => row.you);
        const tail = !hasMeInTop ? leaderboard.board.filter((row) => row.you) : [];
        const rows = [...topRows, ...tail];
        boardEl.innerHTML = rows.map((row) => {
            const rank = leaderboard.board.findIndex((x) => x === row) + 1;
            return `
                <div class="skill-leader-row ${row.you ? 'you' : ''}">
                    <span class="rank">#${rank}</span>
                    <span class="name">${escapeHtml(row.you ? `${row.name} (${t('skill_you_short')})` : row.name)}</span>
                    <span class="xp">${row.xp} XP</span>
                </div>
            `;
        }).join('');
    }

    if (bossBtn) {
        const unlocked = snapshot.totalXp >= snapshot.bossRequiredXp;
        bossBtn.disabled = !unlocked;
        const span = bossBtn.querySelector('span');
        if (span) {
            span.textContent = unlocked
                ? t('skill_boss_btn_ready')
                : t('skill_boss_btn_locked', { xp: snapshot.bossRequiredXp - snapshot.totalXp });
        }
    }
}

function initSkillTreeSystem() {
    renderSkillTreeSystem();
}

function startBossQuizFromSkillTree() {
    const snapshot = getSkillSnapshot();
    if (snapshot.totalXp < snapshot.bossRequiredXp) {
        showToast(t('skill_boss_locked_toast', { xp: snapshot.bossRequiredXp - snapshot.totalXp }), 'info');
        return;
    }
    showToast(t('skill_boss_started'), 'success');
    startQuizFromCard('general', 'hard', 15);
}

function getCompetitionStorageKey() {
    return getScopedStorageKey(LIVE_COMPETITION_KEY_BASE);
}

function getDefaultCompetitionState() {
    return {
        active: false,
        joined: false,
        startedAt: 0,
        duration: LIVE_COMPETITION_DURATION,
        participants: 0,
        myScore: 0,
        myRank: 0,
        board: []
    };
}

function readCompetitionState() {
    if (competitionStateCache) return competitionStateCache;
    try {
        const parsed = JSON.parse(localStorage.getItem(getCompetitionStorageKey()) || 'null');
        competitionStateCache = parsed && typeof parsed === 'object'
            ? { ...getDefaultCompetitionState(), ...parsed }
            : getDefaultCompetitionState();
    } catch {
        competitionStateCache = getDefaultCompetitionState();
    }
    return competitionStateCache;
}

function writeCompetitionState(nextState) {
    competitionStateCache = { ...getDefaultCompetitionState(), ...(nextState || {}) };
    localStorage.setItem(getCompetitionStorageKey(), JSON.stringify(competitionStateCache));
}

function seedCompetitionBoard() {
    const names = ['Amina R.', 'Sardor A.', 'Mubina J.', 'Jasur K.', 'Bekzod T.', 'Murod M.', 'Nilufar D.', 'Kamron A.'];
    let score = randomInt(1180, 1350);
    return names.map((name) => {
        score -= randomInt(28, 56);
        return { name, score: Math.max(180, score) };
    });
}

function getCompetitionRemainingSeconds(state) {
    if (!state?.active || !state.startedAt) return state?.duration || LIVE_COMPETITION_DURATION;
    const elapsed = Math.floor((Date.now() - Number(state.startedAt)) / 1000);
    return Math.max(0, (state.duration || LIVE_COMPETITION_DURATION) - elapsed);
}

function formatTimer(totalSeconds) {
    const s = Math.max(0, Number(totalSeconds) || 0);
    const min = Math.floor(s / 60);
    const sec = s % 60;
    return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

function estimateMyRank(state) {
    if (!state.joined) return 0;
    const topScore = state.board?.[0]?.score || 1;
    const ratio = Math.max(0.02, Math.min(0.98, state.myScore / (topScore + 220)));
    const rank = Math.max(1, Math.round(state.participants * (1 - ratio)));
    return Math.min(rank, state.participants);
}

function tickCompetitionState() {
    const state = readCompetitionState();
    if (!state.active) return;

    const remaining = getCompetitionRemainingSeconds(state);
    if (remaining <= 0) {
        state.active = false;
        state.myRank = estimateMyRank(state);
        writeCompetitionState(state);
        clearInterval(competitionTicker);
        competitionTicker = null;
        renderCompetitionPanel();
        if (state.joined && state.myRank > 0) {
            showToast(t('comp_finished_toast', { rank: state.myRank }), 'success');
        }
        return;
    }

    state.participants = Math.max(400, state.participants + randomInt(-4, 8));
    state.board = (state.board || []).map((row) => ({
        ...row,
        score: row.score + randomInt(2, 10)
    })).sort((a, b) => b.score - a.score);

    if (state.joined) {
        state.myScore += randomInt(4, 13);
        state.myRank = estimateMyRank(state);
    }

    writeCompetitionState(state);
    renderCompetitionPanel();
}

function ensureCompetitionTicker() {
    if (competitionTicker) clearInterval(competitionTicker);
    competitionTicker = setInterval(tickCompetitionState, 1000);
}

function startCompetitionMode() {
    const state = getDefaultCompetitionState();
    state.active = true;
    state.joined = false;
    state.startedAt = Date.now();
    state.duration = LIVE_COMPETITION_DURATION;
    state.participants = randomInt(960, 1400);
    state.myScore = randomInt(120, 240);
    state.board = seedCompetitionBoard();
    state.myRank = 0;
    writeCompetitionState(state);
    ensureCompetitionTicker();
    renderCompetitionPanel();
    showToast(t('comp_started_toast'), 'success');
}

function joinCompetitionNow() {
    const state = readCompetitionState();
    if (!state.active) {
        showToast(t('comp_join_need_start'), 'info');
        return;
    }
    if (!state.joined) {
        state.joined = true;
        const lastScore = state.board?.[state.board.length - 1]?.score || 260;
        state.myScore = Math.max(150, lastScore - randomInt(20, 60));
        state.myRank = estimateMyRank(state);
        writeCompetitionState(state);
        renderCompetitionPanel();
        showToast(t('comp_joined_toast'), 'success');
    }
}

function stopCompetitionMode() {
    const state = readCompetitionState();
    state.active = false;
    writeCompetitionState(state);
    if (competitionTicker) {
        clearInterval(competitionTicker);
        competitionTicker = null;
    }
    renderCompetitionPanel();
}

function renderCompetitionPanel() {
    const section = document.getElementById('competition');
    if (!section) return;

    const state = readCompetitionState();
    const participantsEl = document.getElementById('competitionParticipants');
    const timerEl = document.getElementById('competitionTimer');
    const rankEl = document.getElementById('competitionMyRank');
    const liveBoardEl = document.getElementById('competitionLiveBoard');
    const hintEl = document.getElementById('competitionHint');
    const startBtn = document.getElementById('competitionStartBtn');
    const joinBtn = document.getElementById('competitionJoinBtn');
    const stopBtn = document.getElementById('competitionStopBtn');

    const remaining = getCompetitionRemainingSeconds(state);
    if (participantsEl) participantsEl.textContent = state.active ? String(state.participants) : '0';
    if (timerEl) timerEl.textContent = formatTimer(state.active ? remaining : LIVE_COMPETITION_DURATION);
    if (rankEl) rankEl.textContent = state.joined && state.myRank ? `#${state.myRank}` : '--';

    if (hintEl) {
        if (!state.active) hintEl.textContent = t('comp_hint_idle');
        else if (!state.joined) hintEl.textContent = t('comp_hint_join');
        else hintEl.textContent = t('comp_hint_live', { rank: state.myRank || '--' });
    }

    if (liveBoardEl) {
        const rows = (state.board || []).slice(0, 6).map((row, idx) => `
            <div class="competition-row">
                <span class="rank">#${idx + 1}</span>
                <span class="name">${escapeHtml(row.name)}</span>
                <span class="score">${row.score} XP</span>
            </div>
        `);
        if (state.joined) {
            rows.push(`
                <div class="competition-row you">
                    <span class="rank">${state.myRank ? `#${state.myRank}` : '#-'}</span>
                    <span class="name">${escapeHtml(`${getCurrentUser()?.name || t('skill_you_guest')} (${t('skill_you_short')})`)}</span>
                    <span class="score">${state.myScore} XP</span>
                </div>
            `);
        }
        liveBoardEl.innerHTML = rows.join('');
    }

    if (startBtn) startBtn.disabled = state.active;
    if (joinBtn) joinBtn.disabled = !state.active || state.joined;
    if (stopBtn) stopBtn.disabled = !state.active;
}

function initCompetitionMode() {
    const state = readCompetitionState();
    if (state.active && getCompetitionRemainingSeconds(state) > 0) {
        ensureCompetitionTicker();
    } else if (state.active) {
        stopCompetitionMode();
    }
    renderCompetitionPanel();
}

function getLearning3DScene(scene) {
    const key = String(scene || '').toLowerCase();
    return LEARNING_3D_SCENES[key] ? key : 'physics';
}

function refreshLearning3DLabels() {
    const scene = getLearning3DScene(learning3DState.scene);
    const cfg = LEARNING_3D_SCENES[scene];
    const titleEl = document.getElementById('learning3DTitle');
    const descEl = document.getElementById('learning3DDesc');
    if (titleEl) titleEl.textContent = t(cfg.titleKey);
    if (descEl) descEl.textContent = t(cfg.descKey);

    const btnPhysics = document.getElementById('labScenePhysicsBtn');
    const btnBiology = document.getElementById('labSceneBiologyBtn');
    const btnHistory = document.getElementById('labSceneHistoryBtn');
    if (btnPhysics) btnPhysics.classList.toggle('active', scene === 'physics');
    if (btnBiology) btnBiology.classList.toggle('active', scene === 'biology');
    if (btnHistory) btnHistory.classList.toggle('active', scene === 'history');
    renderLearning3DHistoryPanel();
}

function getCurrentHistoryBattle() {
    if (!Array.isArray(HISTORY_BATTLES) || !HISTORY_BATTLES.length) return null;
    const len = HISTORY_BATTLES.length;
    const idx = ((Number(learning3DState.historyBattleIndex) || 0) % len + len) % len;
    return HISTORY_BATTLES[idx];
}

function renderLearning3DHistoryPanel() {
    const panel = document.getElementById('learning3DHistoryPanel');
    if (!panel) return;
    const isHistory = getLearning3DScene(learning3DState.scene) === 'history';
    panel.hidden = !isHistory;
    if (!isHistory) return;

    const battle = getCurrentHistoryBattle();
    if (!battle) return;
    const index = ((Number(learning3DState.historyBattleIndex) || 0) % HISTORY_BATTLES.length + HISTORY_BATTLES.length) % HISTORY_BATTLES.length;

    const map = {
        historyBattleName: battle.name,
        historyBattleCounter: `Jang ${index + 1}/${HISTORY_BATTLES.length}`,
        historyBattleYear: battle.year,
        historyBattleLocation: battle.location,
        historyBattleCommanderA: battle.commanderA,
        historyBattleCommanderB: battle.commanderB,
        historyBattleTroopsA: Number(battle.troopsA || 0).toLocaleString('en-US'),
        historyBattleTroopsB: Number(battle.troopsB || 0).toLocaleString('en-US'),
        historyBattleFormationA: battle.formationA,
        historyBattleFormationB: battle.formationB,
        historyBattleOutcome: battle.outcome
    };

    Object.entries(map).forEach(([id, value]) => {
        const el = document.getElementById(id);
        if (el) el.textContent = String(value || '-');
    });
}

function shiftHistoryBattle(delta) {
    if (!Array.isArray(HISTORY_BATTLES) || !HISTORY_BATTLES.length) return;
    const len = HISTORY_BATTLES.length;
    const d = Number(delta) || 0;
    const next = ((Number(learning3DState.historyBattleIndex) || 0) + d) % len;
    learning3DState.historyBattleIndex = next < 0 ? next + len : next;
    renderLearning3DHistoryPanel();
}

function resizeLearning3DCanvas() {
    const canvas = document.getElementById('learning3DCanvas');
    const wrap = document.getElementById('learning3DCanvasWrap');
    if (!canvas || !wrap) return;
    const rect = wrap.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(rect.width * dpr);
    canvas.height = Math.floor(rect.height * dpr);
    canvas.style.width = `${Math.floor(rect.width)}px`;
    canvas.style.height = `${Math.floor(rect.height)}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    learning3DState.ctx = ctx;
    learning3DState.width = rect.width;
    learning3DState.height = rect.height;
}

function clampLearning3DRotation(value) {
    return Math.max(LEARNING3D_ROTATION_MIN, Math.min(LEARNING3D_ROTATION_MAX, Number(value) || 0));
}

function clampLearning3DZoom(value) {
    return Math.max(LEARNING3D_ZOOM_MIN, Math.min(LEARNING3D_ZOOM_MAX, Number(value) || 1));
}

function syncLearning3DControls() {
    const rotationInput = document.getElementById('lab3DRotation');
    const zoomInput = document.getElementById('lab3DZoom');
    if (rotationInput) rotationInput.value = String(Math.round(learning3DState.rotationOffset));
    if (zoomInput) zoomInput.value = String(Math.round(learning3DState.zoom * 100));
}

function setLearning3DRotation(value) {
    learning3DState.rotationOffset = clampLearning3DRotation(value);
    syncLearning3DControls();
}

function setLearning3DZoom(value) {
    learning3DState.zoom = clampLearning3DZoom(value);
    syncLearning3DControls();
}

function getTouchDistance(touches) {
    if (!touches || touches.length < 2) return 0;
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.sqrt((dx * dx) + (dy * dy));
}

function bindLearning3DInteractions() {
    const canvas = document.getElementById('learning3DCanvas');
    if (!canvas || learning3DState.interactionBound) return;
    learning3DState.interactionBound = true;
    canvas.style.touchAction = 'none';

    const startDrag = (x, y) => {
        learning3DState.isDragging = true;
        learning3DState.lastPointerX = x;
        learning3DState.lastPointerY = y;
        canvas.style.cursor = 'grabbing';
    };

    const stopDrag = () => {
        learning3DState.isDragging = false;
        canvas.style.cursor = '';
    };

    canvas.addEventListener('pointerdown', (e) => {
        if (!isLearning3DOpen()) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        startDrag(e.clientX, e.clientY);
        try {
            canvas.setPointerCapture(e.pointerId);
        } catch {
            // ignore if browser does not support capture
        }
    });

    window.addEventListener('pointermove', (e) => {
        if (!learning3DState.isDragging || !isLearning3DOpen()) return;
        const dx = e.clientX - learning3DState.lastPointerX;
        const dy = e.clientY - learning3DState.lastPointerY;
        setLearning3DRotation(learning3DState.rotationOffset + (dx * 0.22));
        setLearning3DZoom(learning3DState.zoom - (dy * 0.0025));
        learning3DState.lastPointerX = e.clientX;
        learning3DState.lastPointerY = e.clientY;
    });

    window.addEventListener('pointerup', stopDrag);
    window.addEventListener('pointercancel', stopDrag);

    canvas.addEventListener('wheel', (e) => {
        if (!isLearning3DOpen()) return;
        e.preventDefault();
        setLearning3DZoom(learning3DState.zoom - (e.deltaY * 0.0016));
    }, { passive: false });

    canvas.addEventListener('touchstart', (e) => {
        if (!isLearning3DOpen()) return;
        if (e.touches.length === 1) {
            const t = e.touches[0];
            startDrag(t.clientX, t.clientY);
            learning3DState.touchDistance = 0;
        } else if (e.touches.length >= 2) {
            stopDrag();
            learning3DState.touchDistance = getTouchDistance(e.touches);
            learning3DState.baseZoom = learning3DState.zoom;
        }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
        if (!isLearning3DOpen()) return;
        if (e.touches.length === 1 && learning3DState.isDragging) {
            e.preventDefault();
            const t = e.touches[0];
            const dx = t.clientX - learning3DState.lastPointerX;
            const dy = t.clientY - learning3DState.lastPointerY;
            setLearning3DRotation(learning3DState.rotationOffset + (dx * 0.22));
            setLearning3DZoom(learning3DState.zoom - (dy * 0.0025));
            learning3DState.lastPointerX = t.clientX;
            learning3DState.lastPointerY = t.clientY;
        } else if (e.touches.length >= 2) {
            e.preventDefault();
            const distance = getTouchDistance(e.touches);
            if (!learning3DState.touchDistance) {
                learning3DState.touchDistance = distance;
                learning3DState.baseZoom = learning3DState.zoom;
            }
            const ratio = distance / learning3DState.touchDistance;
            setLearning3DZoom(learning3DState.baseZoom * ratio);
        }
    }, { passive: false });

    canvas.addEventListener('touchend', (e) => {
        if (e.touches.length === 0) {
            stopDrag();
            learning3DState.touchDistance = 0;
            return;
        }
        if (e.touches.length === 1) {
            const t = e.touches[0];
            startDrag(t.clientX, t.clientY);
            learning3DState.touchDistance = 0;
        }
    }, { passive: true });
}

function rotatePoint3D(point, yaw, pitch) {
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const cosX = Math.cos(pitch);
    const sinX = Math.sin(pitch);

    const x1 = point.x * cosY - point.z * sinY;
    const z1 = point.x * sinY + point.z * cosY;
    const y1 = point.y * cosX - z1 * sinX;
    const z2 = point.y * sinX + z1 * cosX;
    return { x: x1, y: y1, z: z2 };
}

function projectPoint3D(point, yaw, pitch, zoom, width, height, scaleBase = 190) {
    const p = rotatePoint3D(point, yaw, pitch);
    const depth = p.z + 5.5;
    const scale = (scaleBase * zoom) / depth;
    return {
        x: (width / 2) + (p.x * scale),
        y: (height / 2) + (p.y * scale),
        depth
    };
}

function drawPhysicsScene(ctx, width, height, ts, yawOffset, zoom) {
    const tSec = ts * 0.001;
    const yaw = tSec * 0.8 + yawOffset;
    const pitch = 0.45 + (Math.sin(tSec * 0.6) * 0.08);
    const verts = [
        { x: -1, y: -1, z: -1 }, { x: 1, y: -1, z: -1 }, { x: 1, y: 1, z: -1 }, { x: -1, y: 1, z: -1 },
        { x: -1, y: -1, z: 1 }, { x: 1, y: -1, z: 1 }, { x: 1, y: 1, z: 1 }, { x: -1, y: 1, z: 1 }
    ];
    const edges = [
        [0, 1], [1, 2], [2, 3], [3, 0],
        [4, 5], [5, 6], [6, 7], [7, 4],
        [0, 4], [1, 5], [2, 6], [3, 7]
    ];
    const projected = verts.map((v) => projectPoint3D(v, yaw, pitch, zoom, width, height));

    ctx.strokeStyle = 'rgba(96,165,250,0.95)';
    ctx.lineWidth = 1.8;
    edges.forEach(([a, b]) => {
        ctx.beginPath();
        ctx.moveTo(projected[a].x, projected[a].y);
        ctx.lineTo(projected[b].x, projected[b].y);
        ctx.stroke();
    });

    const pivot = projectPoint3D({ x: 0, y: -1.4, z: 0 }, yaw, pitch, zoom, width, height);
    const pendX = Math.sin(tSec * 2) * 1.5;
    const bob = projectPoint3D({ x: pendX, y: 1.35, z: 0 }, yaw, pitch, zoom, width, height);
    ctx.strokeStyle = 'rgba(196,181,253,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pivot.x, pivot.y);
    ctx.lineTo(bob.x, bob.y);
    ctx.stroke();
    ctx.fillStyle = '#a78bfa';
    ctx.beginPath();
    ctx.arc(bob.x, bob.y, 8, 0, Math.PI * 2);
    ctx.fill();
}

function drawBiologyScene(ctx, width, height, ts, yawOffset, zoom) {
    const tSec = ts * 0.001;
    const yaw = 0.45 + yawOffset + (tSec * 0.35);
    const pitch = 0.2;

    for (let i = -14; i <= 14; i += 1) {
        const y = i * 0.16;
        const angle = (i * 0.55) + (tSec * 2.1);
        const a = projectPoint3D({ x: Math.cos(angle) * 1.1, y, z: Math.sin(angle) * 1.1 }, yaw, pitch, zoom, width, height);
        const b = projectPoint3D({ x: Math.cos(angle + Math.PI) * 1.1, y, z: Math.sin(angle + Math.PI) * 1.1 }, yaw, pitch, zoom, width, height);

        ctx.strokeStyle = 'rgba(94,234,212,0.4)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        ctx.fillStyle = 'rgba(52,211,153,0.95)';
        ctx.beginPath();
        ctx.arc(a.x, a.y, 3.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(34,211,238,0.95)';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
    }

    const core = projectPoint3D({ x: 0, y: 0, z: 0 }, yaw, pitch, zoom, width, height);
    ctx.fillStyle = 'rgba(253,224,71,0.9)';
    ctx.beginPath();
    ctx.arc(core.x, core.y, 11, 0, Math.PI * 2);
    ctx.fill();
}

function drawHistoryScene(ctx, width, height, ts, yawOffset, zoom) {
    const tSec = ts * 0.001;
    // Camera slowly rotates to create a live battle-frame feel.
    const yaw = 0.78 + yawOffset + (tSec * 0.32);
    const pitch = 0.74 + (Math.sin(tSec * 0.45) * 0.04);
    const ringSegments = 28;

    function drawGroundRing(radius, color, y = 0.02) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        for (let i = 0; i <= ringSegments; i += 1) {
            const a = (i / ringSegments) * Math.PI * 2;
            const p = projectPoint3D(
                { x: Math.cos(a) * radius, y, z: Math.sin(a) * radius },
                yaw,
                pitch,
                zoom,
                width,
                height
            );
            if (i === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
    }

    // Battlefield rings and spokes
    drawGroundRing(2.8, 'rgba(148,163,184,0.14)');
    drawGroundRing(2.2, 'rgba(148,163,184,0.18)');
    drawGroundRing(1.6, 'rgba(251,191,36,0.24)');
    drawGroundRing(1.05, 'rgba(251,191,36,0.3)');

    ctx.strokeStyle = 'rgba(148,163,184,0.12)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2;
        const start = projectPoint3D({ x: Math.cos(a) * 0.8, y: 0.02, z: Math.sin(a) * 0.8 }, yaw, pitch, zoom, width, height);
        const end = projectPoint3D({ x: Math.cos(a) * 2.9, y: 0.02, z: Math.sin(a) * 2.9 }, yaw, pitch, zoom, width, height);
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
    }

    // Citadel walls in the middle
    const fort = [
        { x: -0.72, z: -0.72 },
        { x: 0.72, z: -0.72 },
        { x: 0.72, z: 0.72 },
        { x: -0.72, z: 0.72 }
    ];
    for (let i = 0; i < fort.length; i += 1) {
        const n = (i + 1) % fort.length;
        const b1 = projectPoint3D({ x: fort[i].x, y: 0.04, z: fort[i].z }, yaw, pitch, zoom, width, height);
        const b2 = projectPoint3D({ x: fort[n].x, y: 0.04, z: fort[n].z }, yaw, pitch, zoom, width, height);
        const t1 = projectPoint3D({ x: fort[i].x, y: 0.34, z: fort[i].z }, yaw, pitch, zoom, width, height);
        const t2 = projectPoint3D({ x: fort[n].x, y: 0.34, z: fort[n].z }, yaw, pitch, zoom, width, height);
        ctx.strokeStyle = 'rgba(203,213,225,0.44)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(b1.x, b1.y);
        ctx.lineTo(b2.x, b2.y);
        ctx.lineTo(t2.x, t2.y);
        ctx.lineTo(t1.x, t1.y);
        ctx.closePath();
        ctx.stroke();
    }

    function drawFlag(side) {
        const x = side === 'left' ? -0.96 : 0.96;
        const z = side === 'left' ? -0.86 : 0.86;
        const poleBottom = projectPoint3D({ x, y: 0.05, z }, yaw, pitch, zoom, width, height);
        const poleTop = projectPoint3D({ x, y: 0.92, z }, yaw, pitch, zoom, width, height);
        ctx.strokeStyle = 'rgba(226,232,240,0.62)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(poleBottom.x, poleBottom.y);
        ctx.lineTo(poleTop.x, poleTop.y);
        ctx.stroke();

        const flap = Math.sin(tSec * 4 + (side === 'left' ? 0 : Math.PI)) * 0.12;
        const f1 = projectPoint3D({ x, y: 0.88, z }, yaw, pitch, zoom, width, height);
        const f2 = projectPoint3D({ x: x + (side === 'left' ? -0.42 : 0.42), y: 0.80 + flap, z: z + 0.04 }, yaw, pitch, zoom, width, height);
        const f3 = projectPoint3D({ x: x + (side === 'left' ? -0.32 : 0.32), y: 0.65 - flap, z: z + 0.06 }, yaw, pitch, zoom, width, height);
        ctx.fillStyle = side === 'left' ? 'rgba(248,113,113,0.92)' : 'rgba(96,165,250,0.92)';
        ctx.beginPath();
        ctx.moveTo(f1.x, f1.y);
        ctx.lineTo(f2.x, f2.y);
        ctx.lineTo(f3.x, f3.y);
        ctx.closePath();
        ctx.fill();
    }

    drawFlag('left');
    drawFlag('right');

    const charge = (Math.sin(tSec * 1.3) + 1) * 0.5; // 0..1
    const frontShift = 1.62 * charge;
    const frontLineA = [];
    const frontLineB = [];

    // Two armies charging toward center
    for (let i = 0; i < 10; i += 1) {
        const spread = (i - 4.5) * 0.28;
        const jitter = Math.sin(tSec * 5 + i) * 0.05;
        const y = 0.08 + Math.abs(Math.sin(tSec * 8 + i)) * 0.03;

        const pa = projectPoint3D(
            { x: -2.25 + frontShift + jitter, y, z: spread + Math.cos(tSec * 1.2 + i) * 0.05 },
            yaw,
            pitch,
            zoom,
            width,
            height
        );
        const pb = projectPoint3D(
            { x: 2.25 - frontShift - jitter, y, z: -spread + Math.sin(tSec * 1.1 + i) * 0.05 },
            yaw,
            pitch,
            zoom,
            width,
            height
        );

        frontLineA.push(pa);
        frontLineB.push(pb);

        ctx.fillStyle = 'rgba(248,113,113,0.96)';
        ctx.beginPath();
        ctx.arc(pa.x, pa.y, 6.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(96,165,250,0.96)';
        ctx.beginPath();
        ctx.arc(pb.x, pb.y, 6.2, 0, Math.PI * 2);
        ctx.fill();
    }

    // Arrow volleys flying over battlefield
    for (let i = 0; i < 5; i += 1) {
        const p = ((tSec * 0.38) + (i * 0.18)) % 1;
        const x = -2 + (p * 4);
        const y = 0.35 + Math.sin(p * Math.PI) * 0.95;
        const z = (i - 2) * 0.25;
        const shot = projectPoint3D({ x, y, z }, yaw, pitch, zoom, width, height);
        const tail = projectPoint3D({ x: x - 0.18, y: y + 0.04, z }, yaw, pitch, zoom, width, height);
        ctx.strokeStyle = 'rgba(251,191,36,0.9)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(tail.x, tail.y);
        ctx.lineTo(shot.x, shot.y);
        ctx.stroke();
    }

    // Main clash effect in center
    const clashCenter = projectPoint3D(
        { x: Math.sin(tSec * 1.7) * 0.1, y: 0.16, z: Math.cos(tSec * 1.4) * 0.1 },
        yaw,
        pitch,
        zoom,
        width,
        height
    );
    const spark = 9 + Math.sin(tSec * 16) * 2;
    ctx.strokeStyle = 'rgba(253,224,71,0.95)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(clashCenter.x - spark, clashCenter.y - spark);
    ctx.lineTo(clashCenter.x + spark, clashCenter.y + spark);
    ctx.moveTo(clashCenter.x + spark, clashCenter.y - spark);
    ctx.lineTo(clashCenter.x - spark, clashCenter.y + spark);
    ctx.stroke();

    ctx.fillStyle = 'rgba(251,191,36,0.55)';
    ctx.beginPath();
    ctx.arc(clashCenter.x, clashCenter.y, 9 + Math.sin(tSec * 10) * 2, 0, Math.PI * 2);
    ctx.fill();

    // Front line indicators
    ctx.strokeStyle = 'rgba(251,191,36,0.55)';
    ctx.lineWidth = 1.2;
    if (frontLineA.length && frontLineB.length) {
        ctx.beginPath();
        ctx.moveTo(frontLineA[4].x, frontLineA[4].y);
        ctx.lineTo(clashCenter.x, clashCenter.y);
        ctx.lineTo(frontLineB[4].x, frontLineB[4].y);
        ctx.stroke();
    }
}

function drawLearning3DFrame(ts) {
    const ctx = learning3DState.ctx;
    if (!ctx || !learning3DState.width || !learning3DState.height) return;

    const width = learning3DState.width;
    const height = learning3DState.height;
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, '#111827');
    gradient.addColorStop(1, '#020617');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    const yawOffset = (learning3DState.rotationOffset * Math.PI) / 180;
    const zoom = learning3DState.zoom;
    if (learning3DState.scene === 'physics') {
        drawPhysicsScene(ctx, width, height, ts, yawOffset, zoom);
    } else if (learning3DState.scene === 'biology') {
        drawBiologyScene(ctx, width, height, ts, yawOffset, zoom);
    } else {
        drawHistoryScene(ctx, width, height, ts, yawOffset, zoom);
    }
}

function isLearning3DOpen() {
    const modal = document.getElementById('learning3DModal');
    return Boolean(modal?.classList.contains('active'));
}

function stopLearning3DLoop() {
    if (learning3DFrame) {
        cancelAnimationFrame(learning3DFrame);
        learning3DFrame = null;
    }
}

function startLearning3DLoop() {
    stopLearning3DLoop();
    const step = (ts) => {
        if (!isLearning3DOpen()) {
            stopLearning3DLoop();
            return;
        }
        drawLearning3DFrame(ts);
        learning3DFrame = requestAnimationFrame(step);
    };
    learning3DFrame = requestAnimationFrame(step);
}

function setLearning3DScene(scene) {
    learning3DState.scene = getLearning3DScene(scene);
    refreshLearning3DLabels();
}

function open3DLab(scene) {
    learning3DState.scene = getLearning3DScene(scene);
    openModal('learning3D');
    refreshLearning3DLabels();
    resizeLearning3DCanvas();
    syncLearning3DControls();
    startLearning3DLoop();
}

function closeLearning3D() {
    stopLearning3DLoop();
    closeModal('learning3D');
}

function initLearning3D() {
    const rotationInput = document.getElementById('lab3DRotation');
    const zoomInput = document.getElementById('lab3DZoom');
    if (rotationInput && !rotationInput.dataset.bound) {
        rotationInput.dataset.bound = '1';
        rotationInput.addEventListener('input', () => {
            setLearning3DRotation(Number(rotationInput.value) || 0);
        });
    }
    if (zoomInput && !zoomInput.dataset.bound) {
        zoomInput.dataset.bound = '1';
        zoomInput.addEventListener('input', () => {
            setLearning3DZoom((Number(zoomInput.value) || 100) / 100);
        });
    }

    if (!learning3DState.bound) {
        learning3DState.bound = true;
        window.addEventListener('resize', () => {
            if (isLearning3DOpen()) resizeLearning3DCanvas();
        });
    }
    bindLearning3DInteractions();
    syncLearning3DControls();
    refreshLearning3DLabels();
}

// ===== QUIZ PLAYER ENGINE =====
const QUIZ_RUNTIME_I18N = {
    uz: {
        loading_test: '"{name}" testi yuklanmoqda...',
        error_title: 'Xatolik yuz berdi',
        error_desc: "Internet aloqasini tekshiring va qayta urinib ko'ring.",
        back_btn: 'Orqaga',
        question_word: 'Savol',
        score_word: 'Ball',
        next_btn: 'Keyingi',
        results_btn: 'Natijalar',
        result_excellent: "A'lo natija!",
        result_good: 'Yaxshi natija!',
        result_average: "O'rtacha natija",
        result_poor: "Ko'proq mashq qiling",
        correct_answers: "To'g'ri javoblar",
        wrong_answers: "Noto'g'ri",
        spent_time: 'Sarflangan vaqt',
        home_btn: 'Bosh sahifa',
        retry_btn: 'Qayta topshirish',
        diff_easy: 'Oson',
        diff_medium: "O'rtacha",
        diff_hard: 'Qiyin'
    },
    en: {
        loading_test: 'Loading "{name}" quiz...',
        error_title: 'An error occurred',
        error_desc: 'Check your internet connection and try again.',
        back_btn: 'Back',
        question_word: 'Question',
        score_word: 'Score',
        next_btn: 'Next',
        results_btn: 'Results',
        result_excellent: 'Excellent result!',
        result_good: 'Great result!',
        result_average: 'Average result',
        result_poor: 'Practice more',
        correct_answers: 'Correct answers',
        wrong_answers: 'Wrong answers',
        spent_time: 'Time spent',
        home_btn: 'Home',
        retry_btn: 'Retry',
        diff_easy: 'Easy',
        diff_medium: 'Medium',
        diff_hard: 'Hard'
    },
    ru: {
        loading_test: 'Загрузка теста "{name}"...',
        error_title: 'Произошла ошибка',
        error_desc: 'Проверьте интернет и попробуйте снова.',
        back_btn: 'Назад',
        question_word: 'Вопрос',
        score_word: 'Баллы',
        next_btn: 'Далее',
        results_btn: 'Результаты',
        result_excellent: 'Отличный результат!',
        result_good: 'Хороший результат!',
        result_average: 'Средний результат',
        result_poor: 'Нужно больше практики',
        correct_answers: 'Правильные ответы',
        wrong_answers: 'Неправильные ответы',
        spent_time: 'Потраченное время',
        home_btn: 'Главная',
        retry_btn: 'Пройти снова',
        diff_easy: 'Легко',
        diff_medium: 'Средне',
        diff_hard: 'Сложно'
    },
    es: {
        loading_test: 'Cargando test "{name}"...',
        error_title: 'Ocurrio un error',
        error_desc: 'Revisa tu conexion a internet e intenta de nuevo.',
        back_btn: 'Atras',
        question_word: 'Pregunta',
        score_word: 'Puntuacion',
        next_btn: 'Siguiente',
        results_btn: 'Resultados',
        result_excellent: 'Resultado excelente!',
        result_good: 'Buen resultado!',
        result_average: 'Resultado medio',
        result_poor: 'Practica mas',
        correct_answers: 'Respuestas correctas',
        wrong_answers: 'Respuestas incorrectas',
        spent_time: 'Tiempo invertido',
        home_btn: 'Inicio',
        retry_btn: 'Repetir',
        diff_easy: 'Facil',
        diff_medium: 'Medio',
        diff_hard: 'Dificil'
    }
};

function quizText(key, vars = {}) {
    const lang = normalizeLang(getLang());
    const dict = QUIZ_RUNTIME_I18N[lang] || QUIZ_RUNTIME_I18N.uz;
    const template = dict[key] ?? QUIZ_RUNTIME_I18N.en[key] ?? QUIZ_RUNTIME_I18N.uz[key] ?? key;
    return String(template).replace(/\{(\w+)\}/g, (_m, name) => (vars[name] ?? `{${name}}`));
}

function quizDifficultyLabel(difficulty) {
    const key = `diff_${String(difficulty || '').toLowerCase()}`;
    return quizText(key);
}

let quizState = {
    questions: [],
    currentIndex: 0,
    score: 0,
    selectedAnswer: null,
    answered: false,
    timer: null,
    timeLeft: 0,
    totalTime: 0,
    startTime: 0
};

async function fetchQuestions(categoryId, difficulty, amount) {
    const url = `${TRIVIA_API_BASE}?amount=${amount}&category=${categoryId}&difficulty=${difficulty}&type=multiple`;
    try {
        const res = await fetch(url);
        const data = await res.json();
        if (data.response_code !== 0 || !data.results || data.results.length === 0) {
            // Fallback: try without difficulty filter
            const res2 = await fetch(`${TRIVIA_API_BASE}?amount=${amount}&category=${categoryId}&type=multiple`);
            const data2 = await res2.json();
            if (data2.response_code !== 0) throw new Error('API xatolik');
            return data2.results;
        }
        return data.results;
    } catch (err) {
        throw err;
    }
}

function decodeHTML(html) {
    const txt = document.createElement('textarea');
    txt.innerHTML = html;
    return txt.value;
}

function shuffleArray(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

async function startQuizFromCard(key, difficulty, amount) {
    const cat = QUIZ_CATEGORIES[key];
    const modal = document.getElementById('quizPlayerModal');
    const content = document.getElementById('quizPlayerContent');

    modal.classList.add('active');
    document.body.style.overflow = 'hidden';

    content.innerHTML = `
        <div class="quiz-loading">
            <div class="loading-spinner"></div>
            <p style="color: var(--text-secondary);">${quizText('loading_test', { name: cat.name })}</p>
        </div>
    `;

    try {
        const rawQuestions = await fetchQuestions(cat.id, difficulty, amount);
        quizState.questions = rawQuestions.map(q => {
            const correct = decodeHTML(q.correct_answer);
            const all = shuffleArray([correct, ...q.incorrect_answers.map(decodeHTML)]);
            return {
                question: decodeHTML(q.question),
                options: all,
                correctAnswer: correct,
                category: decodeHTML(q.category),
                difficulty: q.difficulty
            };
        });
        quizState.currentIndex = 0;
        quizState.score = 0;
        quizState.totalTime = amount * 30; // 30 seconds per question
        quizState.timeLeft = quizState.totalTime;
        quizState.startTime = Date.now();
        quizState.selectedAnswer = null;
        quizState.answered = false;

        startTimer();
        renderQuestion();
    } catch (err) {
        content.innerHTML = `
            <div style="text-align: center; padding: 40px;">
                <div style="font-size: 48px; margin-bottom: 16px;">😔</div>
                <h3 style="margin-bottom: 8px;">${quizText('error_title')}</h3>
                <p style="color: var(--text-secondary); margin-bottom: 20px;">
                    ${quizText('error_desc')}
                </p>
                <button class="btn btn-primary" onclick="closeQuiz()">
                    <i class="fas fa-arrow-left"></i> ${quizText('back_btn')}
                </button>
            </div>
        `;
    }
}

function startTimer() {
    clearInterval(quizState.timer);
    quizState.timer = setInterval(() => {
        quizState.timeLeft--;
        updateTimerDisplay();
        if (quizState.timeLeft <= 0) {
            clearInterval(quizState.timer);
            showResults();
        }
    }, 1000);
}

function updateTimerDisplay() {
    const el = document.getElementById('quizTimerDisplay');
    if (!el) return;
    const min = Math.floor(quizState.timeLeft / 60);
    const sec = quizState.timeLeft % 60;
    el.textContent = `${min}:${sec.toString().padStart(2, '0')}`;
    const timerEl = el.closest('.quiz-timer');
    if (timerEl) timerEl.classList.toggle('danger', quizState.timeLeft < 30);
}

function renderQuestion() {
    const content = document.getElementById('quizPlayerContent');
    const q = quizState.questions[quizState.currentIndex];
    const total = quizState.questions.length;
    const current = quizState.currentIndex + 1;
    const progress = (current / total) * 100;

    quizState.selectedAnswer = null;
    quizState.answered = false;

    const letters = ['A', 'B', 'C', 'D'];

    content.innerHTML = `
        <div class="quiz-player">
            <div class="quiz-player-header">
                <h4><i class="fas fa-brain"></i> ${quizText('question_word')} ${current} / ${total}</h4>
                <div class="quiz-timer">
                    <i class="fas fa-clock"></i>
                    <span id="quizTimerDisplay">--:--</span>
                </div>
            </div>

            <div class="quiz-progress-bar">
                <div class="quiz-progress-fill" style="width: ${progress}%"></div>
            </div>

            <div class="quiz-question-card">
                <span class="quiz-q-number">${quizDifficultyLabel(q.difficulty)} - #${current}</span>
                <p class="quiz-question-text">${q.question}</p>
                <div class="quiz-options" id="quizOptions">
                    ${q.options.map((opt, i) => `
                        <button class="quiz-option-btn" onclick="selectAnswer(${i})" id="opt-${i}">
                            <span class="opt-letter">${letters[i]}</span>
                            <span>${opt}</span>
                            <span class="opt-icon"></span>
                        </button>
                    `).join('')}
                </div>
            </div>

            <div class="quiz-footer">
                <div class="quiz-score-display">
                    <i class="fas fa-star"></i> ${quizText('score_word')}: <strong>${quizState.score} / ${total}</strong>
                </div>
                <button class="btn btn-primary" id="nextBtn" onclick="nextQuestion()" disabled>
                    ${current < total ? `${quizText('next_btn')} <i class="fas fa-arrow-right"></i>` : `${quizText('results_btn')} <i class="fas fa-trophy"></i>`}
                </button>
            </div>
        </div>
    `;

    updateTimerDisplay();
}

function selectAnswer(index) {
    if (quizState.answered) return;
    quizState.answered = true;
    quizState.selectedAnswer = index;

    const q = quizState.questions[quizState.currentIndex];
    const selected = q.options[index];
    const isCorrect = selected === q.correctAnswer;

    if (isCorrect) quizState.score++;

    // Highlight answers
    q.options.forEach((opt, i) => {
        const btn = document.getElementById(`opt-${i}`);
        btn.style.pointerEvents = 'none';

        if (opt === q.correctAnswer) {
            btn.classList.add('correct');
            btn.querySelector('.opt-icon').innerHTML = '<i class="fas fa-check-circle"></i>';
        } else if (i === index && !isCorrect) {
            btn.classList.add('wrong');
            btn.querySelector('.opt-icon').innerHTML = '<i class="fas fa-times-circle"></i>';
        }
    });

    // Enable next button
    document.getElementById('nextBtn').disabled = false;

    // Update score display
    const scoreDisp = document.querySelector('.quiz-score-display strong');
    if (scoreDisp) scoreDisp.textContent = `${quizState.score} / ${quizState.questions.length}`;
}

function nextQuestion() {
    if (!quizState.answered) return;

    quizState.currentIndex++;
    if (quizState.currentIndex >= quizState.questions.length) {
        clearInterval(quizState.timer);
        showResults();
    } else {
        renderQuestion();
    }
}

function showResults() {
    clearInterval(quizState.timer);
    const content = document.getElementById('quizPlayerContent');
    const total = quizState.questions.length;
    const score = quizState.score;
    const percent = Math.round((score / total) * 100);
    const elapsed = Math.round((Date.now() - quizState.startTime) / 1000);
    const min = Math.floor(elapsed / 60);
    const sec = elapsed % 60;

    let emoji, label, scoreClass;
    if (percent >= 90) { emoji = '🏆'; label = quizText('result_excellent'); scoreClass = 'excellent'; }
    else if (percent >= 70) { emoji = '🎉'; label = quizText('result_good'); scoreClass = 'good'; }
    else if (percent >= 50) { emoji = '💪'; label = quizText('result_average'); scoreClass = 'average'; }
    else { emoji = '📚'; label = quizText('result_poor'); scoreClass = 'poor'; }

    content.innerHTML = `
        <div class="quiz-results">
            <div class="results-icon">${emoji}</div>
            <div class="results-score ${scoreClass}">${percent}%</div>
            <div class="results-label">${label}</div>

            <div class="results-stats">
                <div class="results-stat stat-correct">
                    <span class="rs-value">${score}</span>
                    <span class="rs-label">${quizText('correct_answers')}</span>
                </div>
                <div class="results-stat stat-wrong">
                    <span class="rs-value">${total - score}</span>
                    <span class="rs-label">${quizText('wrong_answers')}</span>
                </div>
                <div class="results-stat stat-time">
                    <span class="rs-value">${min}:${sec.toString().padStart(2, '0')}</span>
                    <span class="rs-label">${quizText('spent_time')}</span>
                </div>
            </div>

            <div class="results-actions">
                <button class="btn btn-primary btn-large" onclick="closeQuiz()">
                    <i class="fas fa-home"></i> ${quizText('home_btn')}
                </button>
                <button class="btn btn-glass btn-large" onclick="restartQuiz()">
                    <i class="fas fa-redo"></i> ${quizText('retry_btn')}
                </button>
            </div>
        </div>
    `;

    // Save quiz result to history
    const user = getCurrentUser();
    saveQuizResult({
        date: new Date().toISOString(),
        user: user ? user.name : 'Mehmon',
        userEmail: user ? (user.email || '') : '',
        score: score,
        total: total,
        percent: percent,
        time: `${min}:${sec.toString().padStart(2, '0')}`,
        category: quizState.questions[0]?.category || 'Umumiy'
    });
}

function closeQuiz() {
    clearInterval(quizState.timer);
    const modal = document.getElementById('quizPlayerModal');
    modal.classList.remove('active');
    document.body.style.overflow = '';
}

function restartQuiz() {
    quizState.currentIndex = 0;
    quizState.score = 0;
    quizState.timeLeft = quizState.totalTime;
    quizState.startTime = Date.now();
    // Re-shuffle answers
    quizState.questions.forEach(q => {
        q.options = shuffleArray(q.options);
    });
    startTimer();
    renderQuestion();
}

// ===== MODALS =====
function openModal(type) {
    const modal = document.getElementById(type + 'Modal');
    if (modal) { modal.classList.add('active'); document.body.style.overflow = 'hidden'; }
}
function closeModal(type) {
    if (type === 'videoPlayer') {
        closeVideoPlayer();
        return;
    }
    if (type === 'learning3D') {
        stopLearning3DLoop();
    }
    const modal = document.getElementById(type + 'Modal');
    if (modal) { modal.classList.remove('active'); document.body.style.overflow = ''; }
}
function switchModal(from, to) {
    closeModal(from);
    setTimeout(() => openModal(to), 200);
}

document.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal-overlay')) {
        if (e.target.id === 'videoPlayerModal') {
            closeVideoPlayer();
            return;
        }
        if (e.target.id === 'learning3DModal') {
            stopLearning3DLoop();
        }
        e.target.classList.remove('active');
        document.body.style.overflow = '';
        clearInterval(quizState.timer); // Stop timer if quiz modal
    }
});
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        const videoModal = document.getElementById('videoPlayerModal');
        if (videoModal?.classList.contains('active')) {
            closeVideoPlayer();
        }
        const labModal = document.getElementById('learning3DModal');
        if (labModal?.classList.contains('active')) {
            stopLearning3DLoop();
        }
        document.querySelectorAll('.modal-overlay.active').forEach(m => m.classList.remove('active'));
        document.body.style.overflow = '';
        clearInterval(quizState.timer);
    }
});

// ===== FORM HANDLERS =====
function handleLogin(e) {
    e.preventDefault();
    const emailOrPhone = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    if (!emailOrPhone || !password) { showToast('Barcha maydonlarni to\'ldiring!', 'error'); return; }

    const key = emailOrPhone.toLowerCase();
    const users = getUsers();
    const user = users.find(u => (u.email === key || u.phone === emailOrPhone) && u.password === password);
    if (user) {
        setCurrentUser({ name: user.name, email: user.email, phone: user.phone, avatar: user.avatar || '' });
        trackEvent('login_success');
        closeModal('login');
        checkAuthState();
        showToast(`Xush kelibsiz, ${user.name}! 🎉`, 'success');
    } else {
        showToast('Email/telefon yoki parol noto\'g\'ri!', 'error');
    }
}

function handleRegister(e) {
    e.preventDefault();
    const name = document.getElementById('registerName').value.trim();
    const email = document.getElementById('registerEmail').value.trim().toLowerCase();
    const phone = document.getElementById('registerPhone').value.trim();
    const password = document.getElementById('registerPassword').value;

    if (!name || !email || !phone || !password) { showToast('Barcha maydonlarni to\'ldiring!', 'error'); return; }
    if (password.length < 6) { showToast('Parol kamida 6 ta belgi bo\'lishi kerak!', 'error'); return; }

    const users = getUsers();
    if (users.find(u => u.email === email)) {
        showToast('Bu email allaqachon ro\'yxatdan o\'tgan!', 'error');
        return;
    }

    users.push({ name, email, phone, password, avatar: '', registeredAt: new Date().toISOString() });
    saveUsers(users);
    setCurrentUser({ name, email, phone, avatar: '' });
    trackEvent('register_success');
    closeModal('register');
    checkAuthState();
    showToast(`Muvaffaqiyatli ro'yxatdan o'tdingiz, ${name}! 🎉`, 'success');

    // Clear form
    document.getElementById('registerForm').reset();
}

function handleLoginApi(e) {
    e.preventDefault();
    const emailOrPhone = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    if (!emailOrPhone || !password) { showToast('Barcha maydonlarni to\'ldiring!', 'error'); return; }

    apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ emailOrPhone, password })
    })
        .then(({ token, user }) => {
            setSession(token, user);
            trackEvent('login_success');
            closeModal('login');
            checkAuthState();
            showToast(`Xush kelibsiz, ${user.name}!`, 'success');
        })
        .catch((err) => {
            showToast(err.message || 'Email/telefon yoki parol noto\'g\'ri!', 'error');
        });
}

function handleRegisterApi(e) {
    e.preventDefault();
    const name = document.getElementById('registerName').value.trim();
    const email = document.getElementById('registerEmail').value.trim();
    const phone = document.getElementById('registerPhone').value.trim();
    const password = document.getElementById('registerPassword').value;

    if (!name || !email || !phone || !password) { showToast('Barcha maydonlarni to\'ldiring!', 'error'); return; }
    if (password.length < 6) { showToast('Parol kamida 6 ta belgi bo\'lishi kerak!', 'error'); return; }

    apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, phone, password })
    })
        .then(({ token, user }) => {
            setSession(token, user);
            trackEvent('register_success');
            closeModal('register');
            checkAuthState();
            showToast(`Muvaffaqiyatli ro'yxatdan o'tdingiz, ${name}!`, 'success');
            document.getElementById('registerForm').reset();
        })
        .catch((err) => {
            showToast(err.message || 'Xatolik yuz berdi', 'error');
        });
}

// ===== ADMIN REQUESTS =====
async function loadAdminRequests() {
    const container = document.getElementById('adminRequests');
    if (!container) return;
    try {
        const data = await apiFetch('/admin/requests');
        const items = data.items || [];
        if (!items.length) {
            container.innerHTML = `
                <div class="leaderboard-row">
                    <span class="rank">-</span>
                    <div class="user-info">
                        <div class="user-avatar-sm" style="background: var(--bg-glass);">?</div>
                        <span>Hozircha so'rovlar yo'q</span>
                    </div>
                    <span class="user-score">0</span>
                </div>
            `;
            return;
        }
        container.innerHTML = items.map((r, idx) => `
            <div class="leaderboard-row admin-row">
                <span class="rank">${idx + 1}</span>
                <div class="user-info">
                    <div class="user-avatar-sm" style="background: var(--gradient-main);">${getInitials(r.name)}</div>
                    <div class="admin-user">
                        <span>${r.name}</span>
                        <small>${r.email} ${r.phone ? ` | ${r.phone}` : ''}</small>
                    </div>
                </div>
                <span class="user-score">${r.plan.toUpperCase()}</span>
                <div class="admin-actions">
                    <button class="btn btn-primary btn-small" onclick="approvePlan(${r.user_id}, '${r.plan}')">Tasdiqlash</button>
                    <button class="btn btn-ghost btn-small" onclick="denyRequest(${r.id})">Rad etish</button>
                </div>
            </div>
        `).join('');
    } catch (err) {
        container.innerHTML = `
            <div class="leaderboard-row">
                <span class="rank">!</span>
                <div class="user-info">
                    <div class="user-avatar-sm" style="background: var(--danger);">!</div>
                    <span>${err.message || 'Xatolik yuz berdi'}</span>
                </div>
                <span class="user-score">0</span>
            </div>
        `;
    }
}

function approvePlan(userId, plan) {
    apiFetch('/admin/grant-plan', {
        method: 'POST',
        body: JSON.stringify({ userId, plan })
    })
        .then(() => {
            showToast('Tasdiqlandi', 'success');
            loadAdminRequests();
        })
        .catch((err) => showToast(err.message || 'Xatolik', 'error'));
}

function denyRequest(requestId) {
    apiFetch('/admin/deny-request', {
        method: 'POST',
        body: JSON.stringify({ requestId })
    })
        .then(() => {
            showToast('Rad etildi', 'info');
            loadAdminRequests();
        })
        .catch((err) => showToast(err.message || 'Xatolik', 'error'));
}

function togglePassword(inputId) {
    const input = document.getElementById(inputId);
    const icon = input.parentElement.querySelector('.toggle-password i');
    if (input.type === 'password') { input.type = 'text'; icon.classList.replace('fa-eye', 'fa-eye-slash'); }
    else { input.type = 'password'; icon.classList.replace('fa-eye-slash', 'fa-eye'); }
}

// ===== AI GENERATOR =====
function generateQuestionsLegacy() {
    const topic = document.getElementById('aiTopic').value;
    const difficulty = document.getElementById('aiDifficulty').value;
    const count = document.getElementById('aiCount').value;
    const resultDiv = document.getElementById('aiResult');

    if (!topic) { showToast('Iltimos, mavzuni kiriting!', 'error'); return; }

    resultDiv.classList.add('active');
    resultDiv.innerHTML = `
        <div style="text-align: center; padding: 30px;">
            <div class="loading-spinner" style="width:40px;height:40px;border:3px solid var(--border);border-top-color:var(--accent-1);border-radius:50%;animation:spin 1s linear infinite;margin:0 auto 16px;"></div>
            <p style="color: var(--text-secondary);">AI savollarni generatsiya qilmoqda...</p>
        </div>
    `;

    // Find best matching category
    const topicLower = topic.toLowerCase();
    let catKey = 'general';
    if (topicLower.includes('math') || topicLower.includes('algebra') || topicLower.includes('matematik')) catKey = 'math';
    else if (topicLower.includes('fizik') || topicLower.includes('science') || topicLower.includes('fan')) catKey = 'science';
    else if (topicLower.includes('tarix') || topicLower.includes('histor')) catKey = 'history';
    else if (topicLower.includes('kompyuter') || topicLower.includes('computer') || topicLower.includes('dastur')) catKey = 'computers';
    else if (topicLower.includes('geografiya') || topicLower.includes('geograph')) catKey = 'geography';
    else if (topicLower.includes('sport')) catKey = 'sports';
    else if (topicLower.includes('ingliz') || topicLower.includes('english')) catKey = 'english';
    else if (topicLower.includes('hayvon') || topicLower.includes('animal')) catKey = 'animals';

    // Actually fetch from the API
    const apiCount = Math.min(parseInt(count) || 10, 50);
    fetchQuestions(QUIZ_CATEGORIES[catKey].id, difficulty, apiCount)
        .then(questions => {
            const diffText = difficulty === 'easy' ? 'Oson' : difficulty === 'medium' ? "O'rtacha" : 'Qiyin';
            resultDiv.innerHTML = `
                <div style="text-align: center; padding: 20px;">
                    <div style="font-size: 48px; margin-bottom: 12px;">✅</div>
                    <h4 style="margin-bottom: 8px;">${questions.length} ta savol yaratildi!</h4>
                    <p style="color: var(--text-secondary); font-size: 14px; margin-bottom: 20px;">
                        Mavzu: <strong>${QUIZ_CATEGORIES[catKey].name}</strong> | Qiyinlik: <strong>${diffText}</strong>
                    </p>
                    <button class="btn btn-primary" onclick="closeModal('ai'); startQuizFromCard('${catKey}', '${difficulty}', ${apiCount})">
                        <i class="fas fa-play"></i> Testni boshlash
                    </button>
                </div>
            `;
        })
        .catch(() => {
            resultDiv.innerHTML = `
                <div style="text-align: center; padding: 20px;">
                    <div style="font-size: 48px; margin-bottom: 12px;">😔</div>
                    <h4>Xatolik yuz berdi</h4>
                    <p style="color: var(--text-secondary);">Internetni tekshiring va qayta urinib ko'ring.</p>
                </div>
            `;
        });
}

// ===== AI GENERATOR V2 =====
const AI_GENERATOR_I18N = {
    uz: {
        topic_required: "Iltimos, mavzuni kiriting!",
        generating: 'AI savollarni generatsiya qilmoqda...',
        generated: "{count} ta savol yaratildi!",
        meta: "Mavzu: {topic} | Qiyinlik: {difficulty}",
        start_test: 'Testni boshlash',
        generation_error: "Savollarni yaratib bo'lmadi. Qayta urinib ko'ring.",
        quiz_not_ready: "Yaratilgan savollar topilmadi. Qayta yarating.",
        fallback_notice: "Serverdan aniq javob kelmadi, lokal AI savollar yaratildi."
    },
    en: {
        topic_required: 'Please enter a topic!',
        generating: 'AI is generating topic-based questions...',
        generated: '{count} questions generated!',
        meta: 'Topic: {topic} | Difficulty: {difficulty}',
        start_test: 'Start test',
        generation_error: 'Failed to generate questions. Please try again.',
        quiz_not_ready: 'Generated questions not found. Generate again.',
        fallback_notice: 'No structured server response. Local AI fallback questions were generated.'
    },
    ru: {
        topic_required: 'Пожалуйста, введите тему!',
        generating: 'AI генерирует вопросы по теме...',
        generated: 'Создано вопросов: {count}',
        meta: 'Тема: {topic} | Сложность: {difficulty}',
        start_test: 'Начать тест',
        generation_error: 'Не удалось создать вопросы. Попробуйте снова.',
        quiz_not_ready: 'Сгенерированные вопросы не найдены. Сгенерируйте снова.',
        fallback_notice: 'С сервера не пришел структурированный ответ. Использован локальный AI fallback.'
    },
    es: {
        topic_required: 'Por favor, escribe un tema!',
        generating: 'La IA esta generando preguntas por tema...',
        generated: 'Preguntas generadas: {count}',
        meta: 'Tema: {topic} | Dificultad: {difficulty}',
        start_test: 'Iniciar test',
        generation_error: 'No se pudieron generar preguntas. Intenta de nuevo.',
        quiz_not_ready: 'No se encontraron preguntas generadas. Genera de nuevo.',
        fallback_notice: 'No llego respuesta estructurada del servidor. Se uso fallback local de IA.'
    }
};

let aiGeneratedQuizDraft = null;

function aiGeneratorText(key, vars = {}) {
    const lang = normalizeLang(getLang());
    const dict = AI_GENERATOR_I18N[lang] || AI_GENERATOR_I18N.uz;
    const template = dict[key] ?? AI_GENERATOR_I18N.en[key] ?? AI_GENERATOR_I18N.uz[key] ?? key;
    return String(template).replace(/\{(\w+)\}/g, (_m, name) => (vars[name] ?? `{${name}}`));
}

function aiPromptLangName(lang) {
    const map = {
        uz: 'Uzbek',
        en: 'English',
        ru: 'Russian',
        es: 'Spanish'
    };
    return map[normalizeLang(lang)] || 'Uzbek';
}

function aiDifficultyText(difficulty) {
    if (difficulty === 'easy') return quizText('diff_easy');
    if (difficulty === 'hard') return quizText('diff_hard');
    return quizText('diff_medium');
}

function buildAiQuizPrompt({ topic, difficulty, count, lang }) {
    return [
        'You are SmartQuiz AI Test Generator.',
        `Generate exactly ${count} multiple-choice questions.`,
        `Topic: "${topic}".`,
        `Difficulty: ${difficulty}.`,
        `Output language: ${aiPromptLangName(lang)}.`,
        'Return ONLY valid JSON without markdown.',
        'JSON schema:',
        '{"questions":[{"question":"...","correctAnswer":"...","incorrectAnswers":["...","...","..."]}]}',
        'Rules:',
        '- Every question must match the topic.',
        '- 4 options total (1 correct + 3 incorrect).',
        '- Keep answers concise and unique.',
        '- Do not include explanations.'
    ].join('\n');
}

function extractJsonObjectFromText(text) {
    const raw = String(text || '').trim();
    if (!raw) return '';
    const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const source = fenced ? fenced[1].trim() : raw;
    const start = source.indexOf('{');
    const end = source.lastIndexOf('}');
    if (start === -1 || end === -1 || end <= start) return '';
    return source.slice(start, end + 1);
}

function parseAiQuestionPayload(text) {
    const jsonText = extractJsonObjectFromText(text);
    if (!jsonText) return null;
    try {
        const parsed = JSON.parse(jsonText);
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.questions)) return null;
        return parsed.questions;
    } catch {
        return null;
    }
}

function buildLocalFallbackQuestions({ topic, difficulty, count, lang }) {
    const localTexts = {
        uz: {
            q: (n) => `"${topic}" mavzusida ${n}-savol: qaysi javob eng to'g'ri?`,
            correct: (n) => `${topic} bo'yicha asosiy tushunchaning to'g'ri izohi ${n}`,
            wrongA: (n) => `${topic}ga aloqasiz umumiy fikr ${n}`,
            wrongB: (n) => `${topic} bo'yicha noto'g'ri ta'rif ${n}`,
            wrongC: (n) => `Dalilsiz taxmin va xato xulosa ${n}`
        },
        en: {
            q: (n) => `Question ${n} on "${topic}": which option is most accurate?`,
            correct: (n) => `Correct core concept of ${topic} ${n}`,
            wrongA: (n) => `Unrelated statement about ${topic} ${n}`,
            wrongB: (n) => `Incorrect definition of ${topic} ${n}`,
            wrongC: (n) => `Weak assumption without evidence ${n}`
        },
        ru: {
            q: (n) => `Вопрос ${n} по теме "${topic}": какой вариант наиболее верный?`,
            correct: (n) => `Верное базовое понятие по теме ${topic} ${n}`,
            wrongA: (n) => `Не связанное с темой утверждение ${n}`,
            wrongB: (n) => `Неверное определение темы ${topic} ${n}`,
            wrongC: (n) => `Предположение без фактов ${n}`
        },
        es: {
            q: (n) => `Pregunta ${n} sobre "${topic}": que opcion es la mas correcta?`,
            correct: (n) => `Concepto clave correcto de ${topic} ${n}`,
            wrongA: (n) => `Afirmacion no relacionada con ${topic} ${n}`,
            wrongB: (n) => `Definicion incorrecta de ${topic} ${n}`,
            wrongC: (n) => `Suposicion sin evidencia ${n}`
        }
    };
    const dict = localTexts[normalizeLang(lang)] || localTexts.uz;
    return Array.from({ length: count }).map((_, idx) => {
        const n = idx + 1;
        const correctAnswer = dict.correct(n);
        const incorrectAnswers = [dict.wrongA(n), dict.wrongB(n), dict.wrongC(n)];
        return {
            question: dict.q(n),
            options: shuffleArray([correctAnswer, ...incorrectAnswers]),
            correctAnswer,
            category: topic,
            difficulty
        };
    });
}

function normalizeAiGeneratedQuestions(rawQuestions, { topic, difficulty, count, lang }) {
    if (!Array.isArray(rawQuestions)) return [];
    const normalized = [];

    for (const item of rawQuestions) {
        if (!item || typeof item !== 'object') continue;
        const question = normalizeAiText(item.question || item.prompt || item.text);
        const correctAnswer = normalizeAiText(item.correctAnswer || item.correct || item.answer);
        const incorrectRaw = Array.isArray(item.incorrectAnswers)
            ? item.incorrectAnswers
            : (Array.isArray(item.wrongAnswers) ? item.wrongAnswers : []);

        const incorrectAnswers = [...new Set(
            incorrectRaw
                .map((v) => normalizeAiText(v))
                .filter((v) => v && v.toLowerCase() !== correctAnswer.toLowerCase())
        )].slice(0, 3);

        if (!question || !correctAnswer || incorrectAnswers.length < 3) continue;
        normalized.push({
            question,
            options: shuffleArray([correctAnswer, ...incorrectAnswers]),
            correctAnswer,
            category: topic,
            difficulty
        });
        if (normalized.length >= count) break;
    }

    if (normalized.length >= count) return normalized.slice(0, count);
    const fallback = buildLocalFallbackQuestions({ topic, difficulty, count: count - normalized.length, lang });
    return [...normalized, ...fallback];
}

async function fetchAiGeneratedQuestionsFromBackend({ topic, difficulty, count, lang }) {
    const prompt = buildAiQuizPrompt({ topic, difficulty, count, lang });
    const endpoints = getRealAiEndpoints();

    for (const endpoint of endpoints) {
        try {
            const res = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: prompt,
                    lang,
                    history: []
                })
            });
            if (!res.ok) continue;
            const data = await res.json();
            const reply = normalizeAiText(data?.reply);
            if (!reply) continue;
            const parsed = parseAiQuestionPayload(reply);
            if (parsed && parsed.length) return parsed;
        } catch {
            // Try next endpoint
        }
    }
    return null;
}

function openQuizWithPreparedQuestions(preparedQuestions) {
    if (!Array.isArray(preparedQuestions) || !preparedQuestions.length) return;
    const modal = document.getElementById('quizPlayerModal');
    if (!modal) return;

    quizState.questions = preparedQuestions;
    quizState.currentIndex = 0;
    quizState.score = 0;
    quizState.totalTime = preparedQuestions.length * 30;
    quizState.timeLeft = quizState.totalTime;
    quizState.startTime = Date.now();
    quizState.selectedAnswer = null;
    quizState.answered = false;

    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
    startTimer();
    renderQuestion();
}

function startAiGeneratedQuiz() {
    if (!aiGeneratedQuizDraft || !Array.isArray(aiGeneratedQuizDraft.questions) || !aiGeneratedQuizDraft.questions.length) {
        showToast(aiGeneratorText('quiz_not_ready'), 'error');
        return;
    }
    closeModal('ai');
    openQuizWithPreparedQuestions(aiGeneratedQuizDraft.questions);
}

async function generateQuestions() {
    const topic = document.getElementById('aiTopic').value;
    const difficulty = document.getElementById('aiDifficulty').value;
    const count = document.getElementById('aiCount').value;
    const resultDiv = document.getElementById('aiResult');
    const lang = normalizeLang(getLang());
    const topicClean = normalizeAiText(topic);
    const safeCount = Math.max(1, Math.min(20, parseInt(count, 10) || 10));

    if (!topicClean) {
        showToast(aiGeneratorText('topic_required'), 'error');
        return;
    }

    resultDiv.classList.add('active');
    resultDiv.innerHTML = `
        <div style="text-align: center; padding: 30px;">
            <div class="loading-spinner" style="width:40px;height:40px;border:3px solid var(--border);border-top-color:var(--accent-1);border-radius:50%;animation:spin 1s linear infinite;margin:0 auto 16px;"></div>
            <p style="color: var(--text-secondary);">${aiGeneratorText('generating')}</p>
        </div>
    `;

    try {
        const fromBackend = await fetchAiGeneratedQuestionsFromBackend({
            topic: topicClean,
            difficulty,
            count: safeCount,
            lang
        });
        const prepared = normalizeAiGeneratedQuestions(fromBackend || [], {
            topic: topicClean,
            difficulty,
            count: safeCount,
            lang
        });

        aiGeneratedQuizDraft = {
            topic: topicClean,
            difficulty,
            lang,
            questions: prepared
        };

        const diffText = aiDifficultyText(difficulty);
        const fallbackNote = fromBackend
            ? ''
            : `<p style="color: var(--text-secondary); font-size: 13px; margin-top: 12px;">${aiGeneratorText('fallback_notice')}</p>`;

        resultDiv.innerHTML = `
            <div style="text-align: center; padding: 20px;">
                <div style="font-size: 48px; margin-bottom: 12px;">✅</div>
                <h4 style="margin-bottom: 8px;">${aiGeneratorText('generated', { count: prepared.length })}</h4>
                <p style="color: var(--text-secondary); font-size: 14px; margin-bottom: 20px;">
                    ${aiGeneratorText('meta', { topic: escapeHtml(topicClean), difficulty: diffText })}
                </p>
                <button class="btn btn-primary" onclick="startAiGeneratedQuiz()">
                    <i class="fas fa-play"></i> ${aiGeneratorText('start_test')}
                </button>
                ${fallbackNote}
            </div>
        `;
    } catch {
        resultDiv.innerHTML = `
            <div style="text-align: center; padding: 20px;">
                <div style="font-size: 48px; margin-bottom: 12px;">:(</div>
                <h4>${quizText('error_title')}</h4>
                <p style="color: var(--text-secondary);">${aiGeneratorText('generation_error')}</p>
            </div>
        `;
    }
}

// ===== LOCAL AI CHAT =====
function initLocalAI() {
    const input = document.getElementById('aiUserInput');
    if (input) input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            const form = document.getElementById('aiChatForm');
            if (form) form.requestSubmit();
        }
    });
    const hwForm = document.getElementById('aiHomeworkForm');
    if (hwForm && !hwForm.dataset.bound) {
        hwForm.dataset.bound = '1';
        hwForm.addEventListener('submit', submitHomeworkCheck);
    }
    const explainForm = document.getElementById('aiExplainForm');
    if (explainForm && !explainForm.dataset.bound) {
        explainForm.dataset.bound = '1';
        explainForm.addEventListener('submit', submitStepExplain);
    }
    loadAiHistory();
}

function sendAiMessage(e) {
    if (e) e.preventDefault();
    const input = document.getElementById('aiUserInput');
    if (!input) return;

    const text = input.value.trim();
    if (!text) return;

    trackEvent('ai_message_sent', { chars: text.length });
    appendAiMessage(text, 'user');
    input.value = '';

    const typingRow = appendAiTypingRow();
    getSmartAiReply(text)
        .then((reply) => {
            typingRow.remove();
            appendAiMessage(reply, 'bot');
        })
        .catch(() => {
            typingRow.remove();
            appendAiMessage(t('ai_error'), 'bot');
        });
}

function appendAiTypingRow() {
    const list = document.getElementById('aiChatMessages');
    if (!list) {
        return { remove() {} };
    }
    const row = document.createElement('div');
    row.className = 'ai-message ai-message-bot';
    row.innerHTML = `<div class="ai-bubble">${escapeHtml(t('ai_loading'))}</div>`;
    list.appendChild(row);
    list.scrollTop = list.scrollHeight;
    return row;
}

function normalizeAiText(text) {
    return String(text || '').replace(/\s+/g, ' ').trim();
}

function withSource(text, source) {
    const cleaned = normalizeAiText(text);
    if (!cleaned) return '';
    if (!source) return cleaned;
    return `${cleaned}\n\n${t('ai_source_label')}: ${source}`;
}

function extractDuckTopicUrl(topic) {
    if (topic.FirstURL) return topic.FirstURL;
    if (Array.isArray(topic.Topics)) {
        for (const sub of topic.Topics) {
            if (sub.FirstURL) return sub.FirstURL;
        }
    }
    return '';
}

function extractDuckTopicText(topic) {
    if (topic.Text) return topic.Text;
    if (Array.isArray(topic.Topics)) {
        for (const sub of topic.Topics) {
            if (sub.Text) return sub.Text;
        }
    }
    return '';
}

async function fetchDuckAnswer(prompt) {
    try {
        const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(prompt)}&format=json&no_html=1&skip_disambig=1`;
        const res = await fetch(url);
        if (!res.ok) return null;
        const data = await res.json();
        if (data.AbstractText) {
            return withSource(data.AbstractText, data.AbstractURL || `https://duckduckgo.com/?q=${encodeURIComponent(prompt)}`);
        }
        if (data.Answer) {
            return withSource(data.Answer, data.AnswerType ? `DuckDuckGo (${data.AnswerType})` : `https://duckduckgo.com/?q=${encodeURIComponent(prompt)}`);
        }
        if (Array.isArray(data.RelatedTopics) && data.RelatedTopics.length) {
            const first = data.RelatedTopics[0];
            const topicText = extractDuckTopicText(first);
            if (topicText) {
                return withSource(topicText, extractDuckTopicUrl(first) || `https://duckduckgo.com/?q=${encodeURIComponent(prompt)}`);
            }
        }
        return null;
    } catch {
        return null;
    }
}

async function fetchWikipediaAnswer(prompt) {
    try {
        const searchUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(prompt)}&limit=1&namespace=0&format=json&origin=*`;
        const searchRes = await fetch(searchUrl);
        if (!searchRes.ok) return null;
        const searchData = await searchRes.json();
        const title = searchData?.[1]?.[0];
        const source = searchData?.[3]?.[0];
        if (!title) return null;

        const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
        const summaryRes = await fetch(summaryUrl);
        if (!summaryRes.ok) return null;
        const summaryData = await summaryRes.json();
        if (!summaryData?.extract) return null;
        return withSource(summaryData.extract, source || summaryData?.content_urls?.desktop?.page || '');
    } catch {
        return null;
    }
}

async function fetchTrustedBrowserAnswer(prompt) {
    const duck = await fetchDuckAnswer(prompt);
    if (duck) return duck;
    return fetchWikipediaAnswer(prompt);
}

function getTrustedAiEndpoints() {
    const sameOrigin = `${window.location.origin}/api/ai/trusted-ask`;
    const localNode = 'http://localhost:3000/api/ai/trusted-ask';
    const localIp = 'http://127.0.0.1:3000/api/ai/trusted-ask';
    if (window.location.origin.includes('localhost:3000') || window.location.origin.includes('127.0.0.1:3000')) return [sameOrigin];
    return [...new Set([sameOrigin, localNode, localIp])];
}

function formatTrustedSources(sources) {
    if (!Array.isArray(sources) || !sources.length) return '';
    return sources.slice(0, 3).map((item, idx) => {
        if (typeof item === 'string') return `${idx + 1}) ${item}`;
        const title = normalizeAiText(item?.title || item?.domain || '').trim();
        const url = normalizeAiText(item?.url || '').trim();
        if (title && url) return `${idx + 1}) ${title} - ${url}`;
        if (url) return `${idx + 1}) ${url}`;
        return `${idx + 1}) ${title || 'Source'}`;
    }).join('\n');
}

async function fetchTrustedBackendAnswer(prompt) {
    const endpoints = getTrustedAiEndpoints();
    for (const endpoint of endpoints) {
        try {
            const res = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: prompt, lang: getLang() })
            });
            if (!res.ok) continue;
            const data = await res.json();
            const reply = normalizeAiText(data?.reply);
            if (!reply) continue;
            const formattedSources = formatTrustedSources(data?.sources);
            if (formattedSources) return withSource(reply, formattedSources);
            return reply;
        } catch {
            // Try next endpoint
        }
    }
    return null;
}

function getRealAiEndpoints() {
    const sameOrigin = `${window.location.origin}/api/ai/chat`;
    const localNode = 'http://localhost:3000/api/ai/chat';
    const localIp = 'http://127.0.0.1:3000/api/ai/chat';
    if (window.location.origin.includes('localhost:3000') || window.location.origin.includes('127.0.0.1:3000')) return [sameOrigin];
    return [...new Set([sameOrigin, localNode, localIp])];
}

function getAiContextHistory(limit = 10) {
    const history = readAiHistory();
    return history
        .filter((item) => item && item.role && normalizeAiText(item.text))
        .slice(-limit)
        .map((item) => ({
            role: item.role === 'bot' ? 'assistant' : 'user',
            content: normalizeAiText(item.text)
        }));
}

async function fetchRealAiBackendAnswer(prompt) {
    const endpoints = getRealAiEndpoints();
    const history = getAiContextHistory(10);
    if (history.length) {
        const last = history[history.length - 1];
        if (last.role === 'user' && normalizeAiText(last.content) === normalizeAiText(prompt)) {
            history.pop();
        }
    }
    let hasReachError = false;
    let hasConfigError = false;
    for (const endpoint of endpoints) {
        try {
            const res = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: prompt,
                    lang: getLang(),
                    history
                })
            });
            if (!res.ok) {
                if (res.status === 503) hasConfigError = true;
                if (res.status >= 500 || res.status === 404) hasReachError = true;
                continue;
            }
            const data = await res.json();
            const reply = normalizeAiText(data?.reply);
            const sources = Array.isArray(data?.sources) ? data.sources : [];
            if (reply) return { reply, sources };
        } catch {
            hasReachError = true;
        }
    }
    if (hasConfigError) return { error: 'config' };
    if (hasReachError) return { error: 'unreachable' };
    return { error: 'unknown' };
}

function needsFactualLookup(prompt) {
    const p = prompt.toLowerCase();
    const chitChat = ['salom', 'rahmat', 'hello', 'hi'];
    if (chitChat.some(w => p.includes(w)) && p.split(' ').length < 4) return false;
    return true;
}

const AI_SUBJECT_KEYWORDS = [
    'fan', 'fanlar', 'subject', 'dars', 'lesson', 'mavzu', 'test', 'quiz', 'imtihon', 'exam', 'sat', 'ielts', 'cefr',
    'matem', 'math', 'algebra', 'geometry', 'geometri', 'trigon', 'calculus', 'integral', 'derivative',
    'fizik', 'physics', 'kimyo', 'chemistry', 'biolog', 'biology', 'science', 'astronomy', 'geograf', 'geography',
    'tarix', 'history', 'adabiyot', 'literature', 'gramm', 'grammar', 'english', 'ingliz', 'til', 'language',
    'it', 'kompyuter', 'computer', 'coding', 'code', 'kod', 'dastur', 'programming', 'algorithm', 'algoritm',
    'sql', 'database', 'python', 'javascript', 'java', 'c++', 'c#', 'html', 'css', 'react', 'node', 'api',
    'machine learning', 'suniy intellekt', "sun'iy intellekt", 'ai', 'tag', 'teg', 'p teg', 'poytaxt', 'capital',
    'universitet', 'university', 'otm'
];

function isSubjectScopedPrompt(prompt) {
    const p = normalizeAiText(prompt).toLowerCase();
    if (!p) return false;
    if (/\d+\s*[\+\-*/=]\s*\d+/.test(p)) return true;
    return AI_SUBJECT_KEYWORDS.some((kw) => p.includes(kw));
}

async function getSmartAiReply(prompt) {
    if (!isSubjectScopedPrompt(prompt)) return t('ai_subject_only');

    const realAiResult = await fetchRealAiBackendAnswer(prompt);
    if (realAiResult?.reply) {
        const src = formatTrustedSources(realAiResult.sources || []);
        return src ? withSource(realAiResult.reply, src) : realAiResult.reply;
    }
    const trustedReply = await fetchTrustedBackendAnswer(prompt);
    if (trustedReply) return trustedReply;
    if (needsFactualLookup(prompt)) {
        const browserTrusted = await fetchTrustedBrowserAnswer(prompt);
        if (browserTrusted) return browserTrusted;
    }
    const localReply = generateAiReply(prompt, { strict: true });
    if (localReply) return localReply;
    if (realAiResult?.error === 'config') return t('ai_real_config_error');
    return t('ai_real_unreachable');
}

function askAiSuggestion(text) {
    const input = document.getElementById('aiUserInput');
    if (!input) return;
    input.value = text;
    sendAiMessage();
}

function submitHomeworkCheck(e) {
    if (e) e.preventDefault();
    const input = document.getElementById('aiHomeworkInput');
    if (!input) return;
    const text = input.value.trim();
    if (!text) return;

    const prompt = `${t('ai_hw_prompt')}\n\n${text}`;
    appendAiMessage(`${t('ai_hw_title')}: ${text}`, 'user');
    input.value = '';
    const typingRow = appendAiTypingRow();
    getSmartAiReply(prompt)
        .then((reply) => {
            typingRow.remove();
            appendAiMessage(reply, 'bot');
        })
        .catch(() => {
            typingRow.remove();
            appendAiMessage(t('ai_error'), 'bot');
        });
}

function submitStepExplain(e) {
    if (e) e.preventDefault();
    const input = document.getElementById('aiExplainInput');
    if (!input) return;
    const text = input.value.trim();
    if (!text) return;

    const prompt = `${t('ai_step_prompt')}\n\n${text}`;
    appendAiMessage(`${t('ai_step_title')}: ${text}`, 'user');
    input.value = '';
    const typingRow = appendAiTypingRow();
    getSmartAiReply(prompt)
        .then((reply) => {
            typingRow.remove();
            appendAiMessage(reply, 'bot');
        })
        .catch(() => {
            typingRow.remove();
            appendAiMessage(t('ai_error'), 'bot');
        });
}

function escapeHtml(value) {
    return String(value || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function appendAiMessage(text, role, options = {}) {
    const list = document.getElementById('aiChatMessages');
    if (!list) return;

    const row = document.createElement('div');
    row.className = `ai-message ${role === 'user' ? 'ai-message-user' : 'ai-message-bot'}`;
    row.innerHTML = `<div class="ai-bubble">${escapeHtml(text).replace(/\n/g, '<br>')}</div>`;
    list.appendChild(row);
    list.scrollTop = list.scrollHeight;
    if (!options.skipSave) addAiHistory(role, text);
}

function getAiHistoryKey() {
    const user = getCurrentUser();
    const id = user?.email || user?.phone || 'guest';
    return `smartquiz_ai_history_${id}`;
}

function getAiArchiveKey() {
    const user = getCurrentUser();
    const id = user?.email || user?.phone || 'guest';
    return `smartquiz_ai_archive_${id}`;
}

function readAiHistory() {
    const key = getAiHistoryKey();
    try {
        return JSON.parse(localStorage.getItem(key) || '[]');
    } catch {
        return [];
    }
}

function writeAiHistory(items) {
    const key = getAiHistoryKey();
    localStorage.setItem(key, JSON.stringify(items));
}

function readAiArchive() {
    const key = getAiArchiveKey();
    try {
        const parsed = JSON.parse(localStorage.getItem(key) || '[]');
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function writeAiArchive(items) {
    const key = getAiArchiveKey();
    localStorage.setItem(key, JSON.stringify(items));
}

function getDefaultAiHistory() {
    return [{ role: 'bot', text: t('ai_welcome'), ts: new Date().toISOString() }];
}

function getAiArchiveTitle(history) {
    const firstUser = history.find((item) => item.role === 'user' && normalizeAiText(item.text));
    if (firstUser) {
        const title = normalizeAiText(firstUser.text);
        return title.length > 42 ? `${title.slice(0, 42)}...` : title;
    }
    return new Date().toLocaleString();
}

function refreshAiHistoryPanel() {
    const panel = document.getElementById('aiHistoryList');
    if (!panel) return;

    const archive = readAiArchive();
    if (!archive.length) {
        panel.innerHTML = `<div class="ai-history-empty">${escapeHtml(t('ai_history_empty'))}</div>`;
        return;
    }

    panel.innerHTML = archive.map((chat) => `
        <button class="ai-history-item" type="button" onclick="openAiHistorySession('${chat.id}')">
            ${escapeHtml(chat.title || new Date(chat.createdAt || Date.now()).toLocaleString())}
        </button>
    `).join('');
}

function toggleAiHistoryPanel(force) {
    const wrap = document.getElementById('aiHistoryWrap');
    if (!wrap) return;
    const shouldOpen = typeof force === 'boolean' ? force : wrap.classList.contains('collapsed');
    wrap.classList.toggle('collapsed', !shouldOpen);
}

function archiveCurrentAiChat() {
    const history = readAiHistory();
    const hasUserMessages = history.some((item) => item.role === 'user' && normalizeAiText(item.text));
    if (!hasUserMessages) return;

    const archive = readAiArchive();
    archive.unshift({
        id: `chat_${Date.now()}`,
        createdAt: new Date().toISOString(),
        title: getAiArchiveTitle(history),
        messages: history
    });
    if (archive.length > 40) archive.splice(40);
    writeAiArchive(archive);
}

function startNewAiChat() {
    archiveCurrentAiChat();
    writeAiHistory(getDefaultAiHistory());
    loadAiHistory();
}

function openAiHistorySession(chatId) {
    const archive = readAiArchive();
    const selected = archive.find((chat) => chat.id === chatId);
    if (!selected || !Array.isArray(selected.messages) || !selected.messages.length) return;
    writeAiHistory(selected.messages);
    loadAiHistory();
    toggleAiHistoryPanel(false);
}

function addAiHistory(role, text) {
    const history = readAiHistory();
    history.push({ role, text, ts: new Date().toISOString() });
    if (history.length > 200) history.splice(0, history.length - 200);
    writeAiHistory(history);
}

function loadAiHistory() {
    const list = document.getElementById('aiChatMessages');
    if (!list) return;
    let history = readAiHistory();
    if (!history.length) {
        const existingRows = Array.from(list.querySelectorAll('.ai-message'));
        if (existingRows.length) {
            history = existingRows.map((row) => {
                const role = row.classList.contains('ai-message-user') ? 'user' : 'bot';
                const text = row.querySelector('.ai-bubble')?.textContent?.trim() || '';
                return { role, text };
            }).filter(h => h.text);
        } else {
            history = getDefaultAiHistory();
        }
        writeAiHistory(history);
    }
    list.innerHTML = '';
    history.forEach(h => appendAiMessage(h.text, h.role, { skipSave: true }));
    list.scrollTop = list.scrollHeight;
    refreshAiHistoryPanel();
}

function buildPlatformStrategyReply() {
    const lines = [t('ai_strategy_intro')];
    for (let i = 1; i <= 8; i += 1) {
        lines.push(`${i}) ${t(`global_${i}_title`)}: ${t(`global_${i}_desc`)}`);
    }
    lines.push(t('ai_strategy_outro'));
    return lines.join('\n');
}

function buildUniversityTrackReply(track) {
    const t = track || 'general';
    const map = {
        it: [
            "IT yo'nalishi bo'yicha mos OTMlar:",
            "- TATU: Software Engineering, Cybersecurity, Telecom, AI/ML",
            "- INHA Tashkent: Computer Science, Software Engineering, Data Science",
            "- Amity Tashkent: IT, Computer Engineering",
            "- New Uzbekistan University: Engineering va tech research",
            "Eslatma: IT tanlanganda tibbiyot yo'nalishlari chiqmaydi."
        ],
        math: [
            "Matematika yo'nalishi bo'yicha mos OTMlar:",
            "- O'zMU: Matematika, Amaliy matematika",
            "- Turin Polytechnic Tashkent: Engineering bazasi uchun kuchli matematika",
            "- TATU: Data/AI yo'nalishlari uchun kuchli matematik tayyorgarlik"
        ],
        science: [
            "Fanlar (fizika/kimyo/biologiya) bo'yicha mos OTMlar:",
            "- O'zMU: Fizika, Kimyo, Biologiya",
            "- Toshkent Tibbiyot Akademiyasi: tibbiyot yo'nalishlari",
            "- TDTU: texnik va muhandislik yo'nalishlari"
        ],
        language: [
            "Tillar yo'nalishi bo'yicha mos OTMlar:",
            "- UWED: xalqaro munosabatlar va diplomatiya",
            "- WIUT: Business, Economics, Law (English-medium)",
            "- UzSWLU: filologiya va tarjima yo'nalishlari"
        ],
        general: [
            "Yo'nalishni aniq yozing (IT, matematika, fanlar yoki tillar), men mos OTMlarni chiqaraman.",
            "Masalan: 'IT bo'yicha universitetlar' deb yozing."
        ]
    };
    return (map[t] || map.general).join('\n');
}

function buildAdvancedModulesReply() {
    const lines = ['SmartQuiz next-phase modullar (code backlog):'];
    ADVANCED_PRODUCT_BACKLOG.forEach((item, idx) => {
        lines.push(`${idx + 1}) ${item.label} - ${item.status}`);
    });
    lines.push('Tavsiya: 1) Portfolio Builder 2) AI Exam Simulator 3) Mentor Booking ketma-ketligi bilan productionga chiqarish.');
    return lines.join('\n');
}

function generateAiReply(prompt, options = {}) {
    const strict = Boolean(options?.strict);
    const p = prompt.toLowerCase();
    const user = getCurrentUser();
    const history = getQuizHistory();
    const myName = user ? user.name : 'Do\'stim';
    const myHistory = history.filter(h => user ? h.user === user.name : h.user === 'Mehmon');
    const avg = myHistory.length
        ? Math.round(myHistory.reduce((a, b) => a + (b.percent || 0), 0) / myHistory.length)
        : 0;

    if (p.includes('salom') || p.includes('assalomu')) {
        return `Salom, ${myName}! Savolingizni yozing, birga yechamiz.`;
    }
    if (p.includes('stat') || p.includes('natija') || p.includes('progress')) {
        if (!myHistory.length) return 'Hali test ishlanmagan. Avval 2-3 ta test ishlang, keyin aniq tahlil beraman.';
        return `Siz ${myHistory.length} ta test ishlagansiz. O'rtacha natija: ${avg}%. Tavsiya: 70% dan past fanlarda har kuni 25 daqiqa mashq qiling.`;
    }
    if (p.includes('matem') || p.includes('algebra')) {
        return 'Matematika uchun: 1) Nazariya 20 daqiqa 2) 15 ta test 3) Xatolarni daftar qiling 4) Ertasi kuni faqat xato savollarni qayta ishlang.';
    }
    if (p.includes('ingliz') || p.includes('english')) {
        return 'Ingliz tili strategiyasi: grammar (25 daqiqa), vocabulary (20 ta so\'z), reading (1 matn), keyin 10-15 ta test. Har kuni takrorlang.';
    }
    if (p.includes('reja') || p.includes('plan') || p.includes('bugun')) {
        return 'Bugungi mini-reja: 45 daqiqa asosiy fan, 20 daqiqa zaif mavzu, 1 ta timed test, 10 daqiqa xatolar tahlili.';
    }
    if (
        p.includes('strateg') ||
        p.includes('growth') ||
        p.includes('monet') ||
        p.includes('khan') ||
        p.includes('global') ||
        p.includes('bozor') ||
        p.includes('market') ||
        p.includes('xalqaro') ||
        p.includes('dunyo') ||
        p.includes('international')
    ) {
        return buildPlatformStrategyReply();
    }
    if (
        p.includes('portfolio') ||
        p.includes('microlearning') ||
        p.includes('exam simulator') ||
        p.includes('mentor booking') ||
        p.includes('community') ||
        p.includes('offline mode') ||
        p.includes('vr classroom')
    ) {
        return buildAdvancedModulesReply();
    }
    if (p.includes('universitet') || p.includes('unversitet') || p.includes('otm')) {
        if (p.includes('it') || p.includes('dastur') || p.includes('software')) return buildUniversityTrackReply('it');
        if (p.includes('matem') || p.includes('algebra')) return buildUniversityTrackReply('math');
        if (p.includes('fan') || p.includes('fizik') || p.includes('kimyo') || p.includes('biolog')) return buildUniversityTrackReply('science');
        if (p.includes('til') || p.includes('ingliz') || p.includes('ielts')) return buildUniversityTrackReply('language');
        return buildUniversityTrackReply('general');
    }
    if (p.includes('ai') || p.includes('suniy') || p.includes('sun\'iy')) {
        return 'Men lokal Smart AI yordamchiman: tez tavsiya, o\'qish rejasi va test bo\'yicha yordam beraman.';
    }

    if (strict) return null;
    return 'Savolingiz yaxshi. Qisqa yechim: mavzuni 3 qismga bo\'ling, har qismdan test ishlang, xatolarni tahlil qiling. Istasangiz aniq fan nomini yozing, to\'liq plan beraman.';
}

// ===== TOAST =====
function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icons = { success: 'fa-check-circle', error: 'fa-exclamation-circle', info: 'fa-info-circle' };
    toast.innerHTML = `<i class="fas ${icons[type] || icons.info}"></i><span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(100%)';
        toast.style.transition = 'all 0.3s';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// ===== SCROLL TO TOP =====
function scrollToTop() { window.scrollTo({ top: 0, behavior: 'smooth' }); }

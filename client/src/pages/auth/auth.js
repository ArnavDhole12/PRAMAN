const apiBaseUrl = window.localStorage.getItem('apiBaseUrl') || '/api';

function qs(s){ return document.querySelector(s); }
function setStatus(id, msg){ const el = qs(id); if (el) el.textContent = msg || ''; }

async function fetchJson(url, options={}){
    const resp = await fetch(url, { ...options, headers: { 'Content-Type':'application/json', ...(options.headers||{}) } });
    const text = await resp.text();
    const data = text ? JSON.parse(text) : {};
    if (!resp.ok) throw new Error(data?.message || `HTTP ${resp.status}`);
    return data;
}

async function onLogin(e){
    if (!qs('#loginForm')) return;
    e.preventDefault();
    try{
        setStatus('#loginStatus','Signing in...');
        const email = qs('#email').value.trim();
        const password = qs('#password').value;
        const data = await fetchJson(`${apiBaseUrl}/auth/login`, { method:'POST', body: JSON.stringify({ email, password }) });
        localStorage.setItem('accessToken', data.token);
        localStorage.setItem('userId', data.user.id);
        if (data.user.role === 'student') localStorage.setItem('studentId', data.user.studentId || data.user.id);
        setStatus('#loginStatus','Success. Redirecting...');
        window.location.href = '/pages/dashboard/dashboard.html';
    }catch(err){ setStatus('#loginStatus', err.message); }
}

async function onRegister(e){
    if (!qs('#registerForm')) return;
    e.preventDefault();
    try{
        setStatus('#registerStatus','Creating account...');
        const name = qs('#name').value.trim();
        const email = qs('#email').value.trim();
        const roll = qs('#roll').value.trim();
        const department = qs('#department').value.trim();
        const year = Number(qs('#year').value);
        const password = qs('#password').value;
        const data = await fetchJson(`${apiBaseUrl}/auth/register`, { method:'POST', body: JSON.stringify({ name, email, roll, department, year, password }) });
        setStatus('#registerStatus','Account created. Signing in...');
        // Auto-login
        const login = await fetchJson(`${apiBaseUrl}/auth/login`, { method:'POST', body: JSON.stringify({ email, password }) });
        localStorage.setItem('accessToken', login.token);
        localStorage.setItem('userId', login.user.id);
        localStorage.setItem('studentId', login.user.studentId || login.user.id);
        window.location.href = '/pages/dashboard/dashboard.html';
    }catch(err){ setStatus('#registerStatus', err.message); }
}

if (qs('#loginForm')) qs('#loginForm').addEventListener('submit', onLogin);
if (qs('#registerForm')) qs('#registerForm').addEventListener('submit', onRegister);


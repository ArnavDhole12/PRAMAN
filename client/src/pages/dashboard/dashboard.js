const apiBaseUrl = window.localStorage.getItem('apiBaseUrl') || '/api';
const accessToken = window.localStorage.getItem('accessToken');
const studentId = window.localStorage.getItem('studentId');

function authHeaders() {
    return accessToken ? { 'Authorization': `Bearer ${accessToken}` } : {};
}

async function fetchJson(url, options = {}) {
    const resp = await fetch(url, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...authHeaders(),
            ...(options.headers || {})
        }
    });
    if (!resp.ok) {
        const text = await resp.text();
        throw new Error(`HTTP ${resp.status}: ${text}`);
    }
    return resp.json();
}

function qs(sel) { return document.querySelector(sel); }
function ce(tag, cls) { const el = document.createElement(tag); if (cls) el.className = cls; return el; }

async function loadDashboard() {
    if (!studentId) {
        console.warn('No studentId in localStorage');
        return;
    }
    const [profile, activities] = await Promise.all([
        fetchJson(`${apiBaseUrl}/students/${studentId}/profile`),
        fetchJson(`${apiBaseUrl}/students/${studentId}/activities?limit=20`)
    ]);
    renderSummary(profile);
    renderActivities(activities.items || []);
    renderChart(activities.items || []);
}

function renderSummary(profile) {
    qs('#gpaValue').textContent = profile.gpa ?? '-';
    qs('#creditsValue').textContent = profile.credits ?? '-';
    qs('#attendanceValue').textContent = profile.attendancePct ?? '-';
    qs('#verifiedCount').textContent = profile.verifiedCount ?? '0';
    qs('#pendingCount').textContent = profile.pendingCount ?? '0';
}

function renderActivities(items) {
    const list = qs('#activityList');
    list.innerHTML = '';
    if (!items.length) {
        const empty = ce('div', 'desc');
        empty.textContent = 'No recent activities.';
        list.appendChild(empty);
        return;
    }
    for (const item of items) {
        const card = ce('div', 'activity-card');
        const thumb = ce('div', 'thumb');
        if (item.thumbnailUrl) {
            const img = ce('img');
            img.src = item.thumbnailUrl;
            img.alt = 'Activity thumbnail';
            thumb.appendChild(img);
        } else {
            thumb.textContent = item.fileType?.includes('pdf') ? 'PDF' : 'IMG';
        }
        const meta = ce('div', 'meta');
        const titleRow = ce('div', 'title-row');
        const title = ce('div', 'activity-title');
        title.textContent = `${item.title} · ${formatDate(item.date)}`;
        const status = ce('span', `status ${item.status}`);
        status.textContent = item.status;
        titleRow.appendChild(title);
        titleRow.appendChild(status);
        const desc = ce('div', 'desc');
        desc.textContent = item.description || '';
        const links = ce('div', 'links');
        if (item.proofUrl) {
            const a = ce('a', 'link');
            a.href = item.proofUrl;
            a.target = '_blank';
            a.rel = 'noopener';
            a.textContent = 'Open proof';
            links.appendChild(a);
        }
        meta.appendChild(titleRow);
        meta.appendChild(desc);
        meta.appendChild(links);
        card.appendChild(thumb);
        card.appendChild(meta);
        list.appendChild(card);
    }
}

function renderChart(items) {
    const byType = items.reduce((acc, it) => {
        const key = it.type || 'other';
        acc[key] = (acc[key] || 0) + 1;
        return acc;
    }, {});
    const labels = Object.keys(byType);
    const data = Object.values(byType);
    const canvas = qs('#activityChart');
    const fallback = qs('#chartFallback');
    const list = qs('#categoryList');
    if (window.Chart && canvas) {
        // eslint-disable-next-line no-undef
        new Chart(canvas.getContext('2d'), {
            type: 'bar',
            data: {
                labels,
                datasets: [{
                    label: 'Activities',
                    data,
                    backgroundColor: '#2563eb'
                }]
            },
            options: {
                responsive: true,
                plugins: { legend: { display: false } },
                scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
            }
        });
        fallback.hidden = true;
    } else {
        list.innerHTML = '';
        for (let i = 0; i < labels.length; i++) {
            const li = ce('li');
            const l = ce('span'); l.textContent = labels[i];
            const v = ce('span'); v.textContent = data[i];
            li.appendChild(l); li.appendChild(v);
            list.appendChild(li);
        }
        fallback.hidden = false;
    }
}

function formatDate(d) {
    if (!d) return '';
    const dt = new Date(d);
    if (Number.isNaN(dt.getTime())) return '';
    return dt.toLocaleDateString();
}

function openModal() {
    const modal = document.getElementById('uploadModal');
    modal.setAttribute('open', '');
    modal.setAttribute('aria-hidden', 'false');
}

function closeModal() {
    const modal = document.getElementById('uploadModal');
    modal.removeAttribute('open');
    modal.setAttribute('aria-hidden', 'true');
}

function setUploadStatus(message) {
    qs('#uploadStatus').textContent = message || '';
}

async function handleUploadSubmit(evt) {
    evt.preventDefault();
    try {
        setUploadStatus('Uploading...');
        const file = document.getElementById('activityFile').files[0];
        if (!file) throw new Error('Select a file');
        const title = document.getElementById('activityTitle').value.trim();
        const type = document.getElementById('activityType').value;
        const date = document.getElementById('activityDate').value;
        const description = document.getElementById('activityDescription').value;
        const credits = parseFloat(document.getElementById('activityCredits').value || '0');

        const form = new FormData();
        form.append('title', title);
        form.append('type', type);
        form.append('date', date);
        form.append('description', description);
        form.append('credits', String(credits));
        form.append('file', file, file.name);

        const resp = await fetch(`${apiBaseUrl}/students/${studentId}/activities`, {
            method: 'POST',
            headers: { ...authHeaders() },
            body: form
        });
        if (!resp.ok) throw new Error(`Upload failed: ${resp.status}`);
        await resp.json();

        setUploadStatus('Done. Refreshing list...');
        closeModal();
        await loadDashboard();
    } catch (err) {
        console.error(err);
        setUploadStatus(err.message || 'Upload failed');
    }
}

async function handleDownloadPortfolio() {
    if (!studentId) return;
    try {
        const resp = await fetchJson(`${apiBaseUrl}/students/${studentId}/portfolio`, { method: 'POST' });
        if (resp?.url) {
            window.open(resp.url, '_blank', 'noopener');
        }
    } catch (e) {
        console.error(e);
        alert('Failed to generate portfolio');
    }
}

function bindEvents() {
    qs('#btnNewActivity').addEventListener('click', openModal);
    qs('#closeModal').addEventListener('click', closeModal);
    qs('#btnUploadCancel').addEventListener('click', closeModal);
    qs('#uploadForm').addEventListener('submit', handleUploadSubmit);
    qs('#btnDownloadPortfolio').addEventListener('click', handleDownloadPortfolio);
}

bindEvents();
loadDashboard().catch(err => console.error(err));


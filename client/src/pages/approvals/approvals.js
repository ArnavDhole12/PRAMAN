const apiBaseUrl = window.localStorage.getItem('apiBaseUrl') || '/api';
const accessToken = window.localStorage.getItem('accessToken');

function authHeaders() { return accessToken ? { 'Authorization': `Bearer ${accessToken}` } : {}; }
async function fetchJson(url, options = {}) {
    const resp = await fetch(url, { ...options, headers: { 'Content-Type': 'application/json', ...authHeaders(), ...(options.headers || {}) } });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return resp.json();
}
function qs(s) { return document.querySelector(s); }
function ce(t, c) { const el = document.createElement(t); if (c) el.className = c; return el; }

let currentItems = [];
let selectedIds = new Set();
let pendingAction = null; // 'approve'|'reject'|'request-changes'

async function loadPending() {
    const dept = qs('#fDept').value.trim();
    const type = qs('#fType').value;
    const from = qs('#fFrom').value;
    const to = qs('#fTo').value;
    const params = new URLSearchParams();
    if (dept) params.set('department', dept);
    if (type) params.set('type', type);
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    const data = await fetchJson(`${apiBaseUrl}/approvals/pending?${params.toString()}`);
    currentItems = data.items || [];
    selectedIds = new Set();
    renderList();
}

function renderList() {
    const list = qs('#approvalsList');
    list.innerHTML = '';
    if (!currentItems.length) {
        const empty = ce('div', 'meta'); empty.textContent = 'No pending activities.'; list.appendChild(empty); return;
    }
    for (const it of currentItems) {
        const card = ce('div', 'approval-card');
        const sel = ce('div', 'select-box');
        const cb = ce('input');
        cb.type = 'checkbox'; cb.setAttribute('aria-label', `Select ${it.title}`);
        cb.addEventListener('change', () => { if (cb.checked) selectedIds.add(String(it._id)); else selectedIds.delete(String(it._id)); });
        sel.appendChild(cb);

        const thumb = ce('div', 'thumb');
        thumb.textContent = it.fileType?.includes('pdf') ? 'PDF' : 'IMG';

        const meta = ce('div', 'meta');
        const t = ce('div', 'title'); t.textContent = `${it.title} • ${new Date(it.date).toLocaleDateString()} • ${it.type}`;
        const sub = ce('div', 'sub'); sub.textContent = `${it.student.name} (${it.student.roll}) • ${it.student.department} • Year ${it.student.year}`;
        const desc = ce('div', 'desc'); desc.textContent = it.description || '';
        const links = ce('div');
        const a = ce('a', 'link'); a.href = '#'; a.textContent = 'Preview'; a.addEventListener('click', async (e) => {
            e.preventDefault();
            // Optional: call a proof URL endpoint if needed. For now, try to use signedUrl if provided.
            if (it.proofUrl) window.open(it.proofUrl, '_blank', 'noopener');
        });
        links.appendChild(a);
        const st = ce('span', 'status pending'); st.textContent = it.status;
        meta.appendChild(t); meta.appendChild(sub); meta.appendChild(desc); meta.appendChild(links); meta.appendChild(st);

        const actions = ce('div', 'actions-col');
        const btnA = ce('button', 'btn btn-primary'); btnA.textContent = 'Approve'; btnA.accessKey = 'a'; btnA.addEventListener('click', () => openNotesModal(it._id, 'approve'));
        const btnR = ce('button', 'btn'); btnR.textContent = 'Reject'; btnR.accessKey = 'r'; btnR.addEventListener('click', () => openNotesModal(it._id, 'reject'));
        const btnC = ce('button', 'btn'); btnC.textContent = 'Request Changes'; btnC.accessKey = 'c'; btnC.addEventListener('click', () => openNotesModal(it._id, 'request-changes'));
        actions.appendChild(btnA); actions.appendChild(btnR); actions.appendChild(btnC);

        card.appendChild(sel);
        card.appendChild(thumb);
        card.appendChild(meta);
        card.appendChild(actions);
        list.appendChild(card);
    }
}

function openNotesModal(activityId, action) {
    pendingAction = action;
    qs('#notesActivityId').value = activityId;
    qs('#notesModal').setAttribute('open', '');
    qs('#notesModal').setAttribute('aria-hidden', 'false');
    qs('#notesText').focus();
}
function closeNotesModal() {
    qs('#notesModal').removeAttribute('open');
    qs('#notesModal').setAttribute('aria-hidden', 'true');
    pendingAction = null;
    qs('#notesActivityId').value = '';
    qs('#notesText').value = '';
}

async function submitNotes(evt) {
    evt.preventDefault();
    const id = qs('#notesActivityId').value;
    const note = qs('#notesText').value;
    if (!id || !pendingAction) return;
    let path = '';
    let body = {};
    if (pendingAction === 'approve') { path = `/approvals/${id}/approve`; body = { note }; }
    if (pendingAction === 'reject') { path = `/approvals/${id}/reject`; body = { reason: note }; }
    if (pendingAction === 'request-changes') { path = `/approvals/${id}/request-changes`; body = { comments: note }; }
    await fetchJson(`${apiBaseUrl}${path}`, { method: 'POST', body: JSON.stringify(body) });
    closeNotesModal();
    await loadPending();
}

async function bulkApproveReject(kind) {
    const ids = Array.from(selectedIds);
    for (const id of ids) {
        if (kind === 'approve') await fetchJson(`${apiBaseUrl}/approvals/${id}/approve`, { method: 'POST', body: JSON.stringify({}) });
        if (kind === 'reject') await fetchJson(`${apiBaseUrl}/approvals/${id}/reject`, { method: 'POST', body: JSON.stringify({ reason: 'Bulk reject' }) });
    }
    await loadPending();
}

function bindEvents() {
    qs('#btnSearch').addEventListener('click', loadPending);
    qs('#btnClear').addEventListener('click', () => { qs('#fDept').value=''; qs('#fType').value=''; qs('#fFrom').value=''; qs('#fTo').value=''; loadPending(); });
    qs('#selectAll').addEventListener('change', (e) => {
        const checked = e.target.checked; selectedIds = new Set();
        document.querySelectorAll('#approvalsList input[type="checkbox"]').forEach(cb => { cb.checked = checked; if (checked) { const idx = findItemIdFromCard(cb); if (idx) selectedIds.add(idx); } });
    });
    qs('#btnBulkApprove').addEventListener('click', () => bulkApproveReject('approve'));
    qs('#btnBulkReject').addEventListener('click', () => bulkApproveReject('reject'));
    qs('#notesForm').addEventListener('submit', submitNotes);
    qs('#btnNotesCancel').addEventListener('click', closeNotesModal);
    qs('#closeNotesModal').addEventListener('click', closeNotesModal);
}

function findItemIdFromCard(cb) {
    // Find the index of the card to map back to item id.
    const card = cb.closest('.approval-card');
    if (!card) return null;
    const index = Array.from(document.querySelectorAll('.approval-card')).indexOf(card);
    const it = currentItems[index];
    return it?._id ? String(it._id) : null;
}

bindEvents();
loadPending().catch(console.error);


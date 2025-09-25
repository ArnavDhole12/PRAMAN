const apiBaseUrl = window.localStorage.getItem('apiBaseUrl') || '/api';
const accessToken = window.localStorage.getItem('accessToken');
function authHeaders(){ return accessToken ? { 'Authorization': `Bearer ${accessToken}` } : {}; }
async function fetchJson(url, options={}){
    const resp = await fetch(url, { ...options, headers: { 'Content-Type':'application/json', ...authHeaders(), ...(options.headers||{}) } });
    if(!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return resp.json();
}
function qs(s){ return document.querySelector(s); }
function ce(t,c){ const el=document.createElement(t); if(c) el.className=c; return el; }

function buildParams(){
    const p = new URLSearchParams();
    const dept = qs('#rDept').value.trim(); if (dept) p.set('department', dept);
    const year = qs('#rYear').value.trim(); if (year) p.set('year', year);
    const from = qs('#rFrom').value; if (from) p.set('from', from);
    const to = qs('#rTo').value; if (to) p.set('to', to);
    return p.toString();
}

async function runReports(){
    const params = buildParams();
    const overview = await fetchJson(`${apiBaseUrl}/reports/overview?${params}`);
    // pending approvals estimate: total activities minus approved - rejected - changes_requested (optional extra query)
    const kpiPending = await fetchJson(`${apiBaseUrl}/reports/export?scope=activities&format=json&${params}`)
        .then(r => Array.isArray(r.records) ? r.records.filter(x=>x.status==='pending').length : 0)
        .catch(()=>0);
    qs('#kpiStudents').textContent = overview.totalStudents;
    qs('#kpiVerified').textContent = overview.verifiedCount;
    qs('#kpiPending').textContent = kpiPending;
    renderByType(overview.activitiesByType);
    renderParticipation(overview.participation);
}

function renderByType(rows){
    const labels = rows.map(r=>r.type);
    const data = rows.map(r=>r.count);
    const c = qs('#chartByType');
    const fb = qs('#byTypeFallback');
    if (window.Chart && c) {
        // eslint-disable-next-line no-undef
        new Chart(c.getContext('2d'), { type:'bar', data:{ labels, datasets:[{ label:'Count', data, backgroundColor:'#2563eb' }] }, options:{ plugins:{ legend:{ display:false } }, scales:{ y:{ beginAtZero:true, ticks:{ precision:0 } } } } });
        fb.hidden = true;
    } else {
        fb.innerHTML = '';
        rows.forEach(r=>{ const li=ce('li'); li.textContent=`${r.type}: ${r.count}`; fb.appendChild(li); });
        fb.hidden = false;
    }
}

function renderParticipation(rows){
    const labels = rows.map(r=>`${r.department} Y${r.year}`);
    const data = rows.map(r=>r.participants);
    const c = qs('#chartParticipation');
    const fb = qs('#participationFallback');
    if (window.Chart && c) {
        // eslint-disable-next-line no-undef
        new Chart(c.getContext('2d'), { type:'bar', data:{ labels, datasets:[{ label:'Participants', data, backgroundColor:'#10b981' }] }, options:{ plugins:{ legend:{ display:false } }, scales:{ y:{ beginAtZero:true, ticks:{ precision:0 } } } } });
        fb.hidden = true;
    } else {
        fb.innerHTML = '';
        rows.forEach(r=>{ const li=ce('li'); li.textContent=`${r.department} Y${r.year}: ${r.participants}`; fb.appendChild(li); });
        fb.hidden = false;
    }
}

function exportCsv(){
    const params = buildParams();
    window.open(`${apiBaseUrl}/reports/export?scope=activities&format=csv&${params}`, '_blank', 'noopener');
}
async function exportJson(){
    const params = buildParams();
    const data = await fetchJson(`${apiBaseUrl}/reports/export?scope=activities&format=json&${params}`);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'reports.json'; a.click(); URL.revokeObjectURL(url);
}

async function exportPdf(){
    // If server has a PDF endpoint, call it. For now, export overview JSON then rely on server-side PDF later.
    const params = buildParams();
    const data = await fetchJson(`${apiBaseUrl}/reports/overview?${params}`);
    alert('Server-side PDF export can render this payload. See reportController for integration.');
    console.log('Overview', data);
}

function bind(){
    qs('#btnRun').addEventListener('click', runReports);
    qs('#btnClear').addEventListener('click', ()=>{ qs('#rDept').value=''; qs('#rYear').value=''; qs('#rFrom').value=''; qs('#rTo').value=''; runReports(); });
    qs('#btnExportCSV').addEventListener('click', exportCsv);
    qs('#btnExportJSON').addEventListener('click', exportJson);
    qs('#btnExportPDF').addEventListener('click', exportPdf);
}

bind();
runReports().catch(console.error);


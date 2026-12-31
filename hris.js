/**
 * ============================================================================
 * RKLC CLOUD STAFF HRIS — FRONTEND LOGIC
 * HR Main Backend Admin + Geo-Tagged Faculty/Staff Portal
 * Zero Dummy Records • 100% Google Drive Cloud Operated
 * ============================================================================
 */

const HRIS_STORAGE = {
    GAS_URL: 'rklc_hris_gas_url',
    SESSION: 'rklc_hris_session',
    THEME: 'theme'
};

const HRIS_STATE = {
    session: null,
    driveInfo: null,
    geoConfig: Object.assign({}, window.RKLC_HRIS_CONFIG.DEFAULT_CAMPUS_GEO),
    currentGeo: null,
    staff: [],
    myProfile: null,
    geoLogs: [],
    leaves: [],
    payrollRuns: [],
    activePayrollRun: null,
    users: [],
    auditLog: [],
    pendingPhoto: null,
    pendingDocs: []
};

/* --------------------------------------------------------------------------
   1. INITIALIZATION, THEME & CLOUD URL
   -------------------------------------------------------------------------- */
document.addEventListener('DOMContentLoaded', () => {
    initHrisTheme();
    populateDesignationSuggestions();
    updateHrisCloudPill();
    fetchPublicGeoConfig().finally(() => captureLoginGeo(false));
    restoreHrisSession();
});

function initHrisTheme() {
    const t = localStorage.getItem(HRIS_STORAGE.THEME) || 'dark';
    document.documentElement.setAttribute('data-theme', t);
    const icon = document.querySelector('#hris-theme-btn i');
    if (icon) icon.className = t === 'light' ? 'fas fa-sun' : 'fas fa-moon';
}

window.toggleHrisTheme = function () {
    const cur = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(HRIS_STORAGE.THEME, next);
    const icon = document.querySelector('#hris-theme-btn i');
    if (icon) icon.className = next === 'light' ? 'fas fa-sun' : 'fas fa-moon';
};

window.toggleHrisPw = function (id) {
    const el = document.getElementById(id);
    if (el) el.type = el.type === 'password' ? 'text' : 'password';
};

function populateDesignationSuggestions() {
    const dl = document.getElementById('designation-suggestions');
    if (!dl) return;
    dl.innerHTML = (window.RKLC_HRIS_CONFIG.DESIGNATIONS || []).map(d => `<option value="${escapeHris(d)}">`).join('');
}

function getHrisGasUrl() {
    const ov = localStorage.getItem(HRIS_STORAGE.GAS_URL);
    if (ov && ov.trim()) return ov.trim();
    return (window.RKLC_HRIS_CONFIG && window.RKLC_HRIS_CONFIG.HRIS_GAS_WEB_APP_URL)
        ? window.RKLC_HRIS_CONFIG.HRIS_GAS_WEB_APP_URL.trim()
        : '';
}

function updateHrisCloudPill() {
    const pill = document.getElementById('hris-cloud-pill');
    if (!pill) return;
    if (getHrisGasUrl()) {
        pill.className = 'sms-cloud-pill connected';
        pill.innerHTML = '<i class="fas fa-cloud"></i> <span>HRIS Google Drive Linked</span>';
    } else {
        pill.className = 'sms-cloud-pill disconnected';
        pill.innerHTML = '<i class="fas fa-cloud-exclamation"></i> <span>HRIS Drive URL Setup Needed</span>';
    }
}

async function fetchPublicGeoConfig() {
    const url = getHrisGasUrl();
    if (!url) return;
    try {
        const res = await callHrisApi('ping', {});
        if (res.geoConfig) HRIS_STATE.geoConfig = res.geoConfig;
    } catch (_) {}
}

async function callHrisApi(action, payload = {}) {
    const url = getHrisGasUrl();
    if (!url) throw new Error('HRIS Google Drive Web App URL is not configured yet.');
    const token = HRIS_STATE.session ? HRIS_STATE.session.token : '';
    const wireAction = action.startsWith('hris_') ? action : ('hris_' + action);
    const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: wireAction, token, payload })
    });
    const text = await resp.text();
    let data;
    try { data = JSON.parse(text); } catch (_) {
        throw new Error('Invalid response from HRIS Apps Script. Ensure Web App is deployed with "Anyone" access.');
    }
    if (!data.ok) {
        if (data.code === 'UNAUTHORIZED') clearHrisSession();
        throw new Error(data.error || 'HRIS cloud operation failed.');
    }
    return data;
}

window.openHrisCloudSetupModal = function () {
    document.getElementById('hris-setup-url').value = getHrisGasUrl();
    document.getElementById('hris-setup-status').innerHTML = '';
    document.getElementById('hris-cloud-modal').classList.add('open');
};

window.closeHrisCloudSetupModal = function () {
    document.getElementById('hris-cloud-modal').classList.remove('open');
};

window.testAndSaveHrisUrl = async function () {
    const url = document.getElementById('hris-setup-url').value.trim();
    const st = document.getElementById('hris-setup-status');
    if (!url.startsWith('https://script.google.com/')) {
        st.innerHTML = '<span style="color:#ef4444;">Please enter a valid https://script.google.com/macros/s/.../exec URL.</span>';
        return;
    }
    st.innerHTML = '<span style="color:#38bdf8;"><i class="fas fa-spinner fa-spin"></i> Testing HRIS Google Drive connection...</span>';
    try {
        const r = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action: 'hris_ping', payload: {} })
        });
        const data = await r.json();
        if (!data.ok) throw new Error(data.error || 'Ping failed');
        localStorage.setItem(HRIS_STORAGE.GAS_URL, url);
        if (data.geoConfig) HRIS_STATE.geoConfig = data.geoConfig;
        updateHrisCloudPill();
        captureLoginGeo(false);
        st.innerHTML = `<span style="color:#10b981;"><i class="fas fa-circle-check"></i> Connected to <strong>${escapeHris(data.driveFolderName || 'RKLC_Staff_HRIS_Cloud')}</strong>!</span>`;
        showHrisToast('HRIS Google Drive connected!', 'success');
    } catch (err) {
        st.innerHTML = `<span style="color:#ef4444;">Connection failed: ${escapeHris(err.message)}</span>`;
    }
};

window.clearSavedHrisUrl = function () {
    localStorage.removeItem(HRIS_STORAGE.GAS_URL);
    document.getElementById('hris-setup-url').value = getHrisGasUrl();
    updateHrisCloudPill();
    document.getElementById('hris-setup-status').innerHTML = '<span style="color:#f59e0b;">Reset to hris-config.js default URL.</span>';
};

/* --------------------------------------------------------------------------
   2. HIGH-ACCURACY GEOLOCATION ENGINE
   -------------------------------------------------------------------------- */
function getFreshPosition() {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
            return reject(new Error('GPS Geolocation is not supported by this browser/device.'));
        }
        navigator.geolocation.getCurrentPosition(
            pos => {
                resolve({
                    latitude: pos.coords.latitude,
                    longitude: pos.coords.longitude,
                    accuracy: Math.round(pos.coords.accuracy || 0),
                    capturedAt: new Date().toISOString()
                });
            },
            err => {
                let msg = 'Unable to get GPS location.';
                if (err.code === 1) msg = 'Location permission denied. Please allow Location access in your browser.';
                else if (err.code === 2) msg = 'GPS position unavailable. Turn on device Location / Wi-Fi.';
                else if (err.code === 3) msg = 'GPS request timed out. Please retry.';
                reject(new Error(msg));
            },
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
        );
    });
}

window.captureLoginGeo = async function (showFeedback = true) {
    const card = document.getElementById('login-geo-card');
    const ring = document.getElementById('login-geo-ring');
    const title = document.getElementById('login-geo-title');
    const detail = document.getElementById('login-geo-detail');
    const mapLink = document.getElementById('login-geo-map-link');

    if (title) title.textContent = 'Capturing live GPS coordinates...';
    try {
        const geo = await getFreshPosition();
        HRIS_STATE.currentGeo = geo;
        const cfg = HRIS_STATE.geoConfig || window.RKLC_HRIS_CONFIG.DEFAULT_CAMPUS_GEO;
        const dist = hrisHaversineMeters(geo.latitude, geo.longitude, cfg.latitude, cfg.longitude);
        const inside = dist <= Number(cfg.radius_meters || 250);

        if (card) card.className = `geo-status-card ${inside ? 'inside' : 'outside'}`;
        if (ring) ring.className = `geo-radar-ring ${inside ? 'inside' : 'outside'}`;
        if (title) {
            title.innerHTML = inside
                ? `<span style="color:#10b981;"><i class="fas fa-circle-check"></i> Inside College Geo-Fence (${dist}m from campus)</span>`
                : `<span style="color:#f87171;"><i class="fas fa-triangle-exclamation"></i> Outside Campus Radius (${dist}m away, limit ${cfg.radius_meters}m)</span>`;
        }
        if (detail) {
            detail.textContent = `GPS: ${geo.latitude.toFixed(6)}, ${geo.longitude.toFixed(6)} (±${geo.accuracy}m accuracy)`;
        }
        if (mapLink) {
            mapLink.href = `https://www.google.com/maps?q=${geo.latitude},${geo.longitude}`;
            mapLink.style.display = 'inline-flex';
        }
        if (showFeedback) showHrisToast('GPS Geo-Tag captured!', 'success');
        return geo;
    } catch (err) {
        HRIS_STATE.currentGeo = null;
        if (card) card.className = 'geo-status-card outside';
        if (ring) ring.className = 'geo-radar-ring outside';
        if (title) title.innerHTML = '<span style="color:#f87171;"><i class="fas fa-location-slash"></i> Location Permission Required</span>';
        if (detail) detail.textContent = err.message;
        if (mapLink) mapLink.style.display = 'none';
        if (showFeedback) showHrisToast(err.message, 'error');
        return null;
    }
};

/* --------------------------------------------------------------------------
   3. AUTHENTICATION & ROLE ROUTING (HR_ADMIN vs STAFF)
   -------------------------------------------------------------------------- */
function isHrAdmin() {
    return Boolean(HRIS_STATE.session && HRIS_STATE.session.role === 'HR_ADMIN');
}

function isPrincipalHris() {
    return Boolean(HRIS_STATE.session && HRIS_STATE.session.role === 'PRINCIPAL');
}

function isHrOrPrincipal() {
    return isHrAdmin() || isPrincipalHris();
}

function restoreHrisSession() {
    const raw = sessionStorage.getItem(HRIS_STORAGE.SESSION);
    if (!raw || !getHrisGasUrl()) return;
    try {
        const s = JSON.parse(raw);
        if (s && s.token) {
            HRIS_STATE.session = s;
            syncHrisFromCloud();
        }
    } catch (_) {
        sessionStorage.removeItem(HRIS_STORAGE.SESSION);
    }
}

window.handleHrisLogin = async function (event) {
    event.preventDefault();
    const username = document.getElementById('hris-username').value.trim();
    const password = document.getElementById('hris-password').value;
    const errEl = document.getElementById('hris-login-error');
    const btn = document.getElementById('hris-login-btn');

    errEl.style.display = 'none';

    if (!getHrisGasUrl()) {
        errEl.textContent = 'Connect your HRIS Google Drive Web App URL first using the button below.';
        errEl.style.display = 'block';
        return;
    }

    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Verifying Geo-Tag &amp; Credentials...';

    try {
        // Attempt fresh GPS capture if not yet captured
        let geo = HRIS_STATE.currentGeo;
        if (!geo) {
            geo = await captureLoginGeo(false);
        }

        const deviceInfo = `${navigator.platform || 'Web'} | ${navigator.userAgent.slice(0, 90)}`;
        const res = await callHrisApi('login', { username, password, geo, deviceInfo });
        HRIS_STATE.session = res.session;
        sessionStorage.setItem(HRIS_STORAGE.SESSION, JSON.stringify(res.session));
        await syncHrisFromCloud();
        showHrisToast(`Signed in as ${res.session.role}`, 'success');
    } catch (err) {
        errEl.textContent = err.message;
        errEl.style.display = 'block';
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-fingerprint" style="margin-right:6px;"></i> Geo-Tagged Sign In';
    }
};

window.syncHrisFromCloud = async function () {
    try {
        const data = await callHrisApi('getHrisBootstrap', {});
        HRIS_STATE.driveInfo = data.driveInfo || null;
        if (data.geoConfig) HRIS_STATE.geoConfig = data.geoConfig;

        if (data.role === 'HR_ADMIN' || data.role === 'PRINCIPAL') {
            HRIS_STATE.staff = data.staff || [];
            HRIS_STATE.geoLogs = data.geoLogs || [];
            HRIS_STATE.leaves = data.leaves || [];
            HRIS_STATE.payrollRuns = data.payrollRuns || [];
            HRIS_STATE.users = data.users || [];
            HRIS_STATE.auditLog = data.auditLog || [];
        } else {
            HRIS_STATE.myProfile = data.myProfile || null;
            HRIS_STATE.geoLogs = data.geoLogs || [];
            HRIS_STATE.leaves = data.leaves || [];
        }

        enterHrisWorkspace();
    } catch (err) {
        showHrisToast('HRIS sync failed: ' + err.message, 'error');
    }
};

function enterHrisWorkspace() {
    document.getElementById('hris-login-screen').style.display = 'none';
    document.getElementById('hris-workspace').style.display = 'grid';

    const badge = document.getElementById('hris-role-badge');
    const roleTxt = document.getElementById('hris-role-text');
    const syncBtn = document.getElementById('hris-sync-btn');
    const outBtn = document.getElementById('hris-logout-btn');
    const driveBtn = document.getElementById('hris-drive-link');
    const hrNav = document.getElementById('hr-admin-nav');
    const principalNav = document.getElementById('principal-hris-nav');
    const staffNav = document.getElementById('staff-portal-nav');
    const ovActions = document.getElementById('hr-overview-actions');

    badge.style.display = 'inline-flex';
    syncBtn.style.display = 'inline-flex';
    outBtn.style.display = 'inline-flex';

    if (isHrAdmin()) {
        badge.className = 'sms-role-badge principal';
        roleTxt.textContent = `HR ADMIN (${HRIS_STATE.session.username})`;
        hrNav.style.display = 'block';
        principalNav.style.display = 'none';
        staffNav.style.display = 'none';
        if (ovActions) ovActions.style.display = 'flex';
        if (HRIS_STATE.driveInfo && HRIS_STATE.driveInfo.rootFolderUrl) {
            driveBtn.href = HRIS_STATE.driveInfo.rootFolderUrl;
            driveBtn.style.display = 'inline-flex';
        }
        renderHrAdminAllViews();
        switchHrisView('view-hr-overview');
    } else if (isPrincipalHris()) {
        badge.className = 'sms-role-badge principal';
        roleTxt.textContent = `PRINCIPAL (${HRIS_STATE.session.username})`;
        hrNav.style.display = 'none';
        principalNav.style.display = 'block';
        staffNav.style.display = 'none';
        if (ovActions) ovActions.style.display = 'none';
        driveBtn.style.display = 'none';
        renderHrAdminAllViews();
        switchHrisView('view-hr-leaves');
    } else {
        badge.className = 'sms-role-badge admin';
        roleTxt.textContent = `STAFF (${HRIS_STATE.session.empId || HRIS_STATE.session.username})`;
        hrNav.style.display = 'none';
        principalNav.style.display = 'none';
        staffNav.style.display = 'block';
        driveBtn.style.display = 'none';
        renderStaffSelfServiceViews();
        switchHrisView('view-staff-attendance');
    }
}

window.logoutHris = async function () {
    if (!confirm('Sign out of the Staff HRIS Portal?')) return;
    try { await callHrisApi('logout', {}); } catch (_) {}
    clearHrisSession();
};

function clearHrisSession() {
    HRIS_STATE.session = null;
    sessionStorage.removeItem(HRIS_STORAGE.SESSION);
    document.getElementById('hris-workspace').style.display = 'none';
    document.getElementById('hris-login-screen').style.display = 'flex';
    document.getElementById('hris-role-badge').style.display = 'none';
    document.getElementById('hris-sync-btn').style.display = 'none';
    document.getElementById('hris-logout-btn').style.display = 'none';
    document.getElementById('hris-drive-link').style.display = 'none';
    document.getElementById('hris-password').value = '';
}

window.switchHrisView = function (viewId, btnEl) {
    const hrAdminOnlyViews = [
        'view-hr-staff-form', 'view-hr-users', 'view-hr-geosettings'
    ];
    const oversightViews = [
        'view-hr-overview', 'view-hr-directory', 'view-hr-geologs', 'view-hr-leaves', 'view-hr-payroll', 'view-hr-audit', 'view-hris-password'
    ];
    if (hrAdminOnlyViews.includes(viewId) && !isHrAdmin()) {
        showHrisToast('Access Denied: HR Admin privileges required.', 'error');
        return;
    }
    if (oversightViews.includes(viewId) && !isHrOrPrincipal()) {
        showHrisToast('Access Denied: Principal or HR Admin privileges required.', 'error');
        return;
    }
    document.querySelectorAll('.sms-view').forEach(v => v.classList.remove('active'));
    const el = document.getElementById(viewId);
    if (el) el.classList.add('active');

    document.querySelectorAll('.sms-nav-btn').forEach(b => b.classList.remove('active'));
    const navBtn = btnEl || document.querySelector(`.sms-nav-btn[data-view="${viewId}"]`);
    if (navBtn) navBtn.classList.add('active');

    if (viewId === 'view-hr-payroll') calculateHrPayrollFromGps();
    if (viewId === 'view-hr-idcards') renderFacultyIdCardsView();
};

/* --------------------------------------------------------------------------
   4. HR ADMIN CONSOLE: OVERVIEW, STAFF FORM, DIRECTORY, GEO LOGS, SETTINGS
   -------------------------------------------------------------------------- */
function renderHrAdminAllViews() {
    renderHrOverview();
    renderHrDirectoryTable();
    renderHrGeoLogsTable();
    renderHrLeavesTable();
    renderHrUsersTable();
    renderGeoSettingsForm();
    renderHrAuditTable();
    initHrPayrollDefaults();
    calculateHrPayrollFromGps();
    renderFacultyIdCardsView();
}

function renderHrOverview() {
    const active = HRIS_STATE.staff.filter(s => s.employment_status === 'ACTIVE');
    const teaching = active.filter(s => s.staff_type === 'Teaching Faculty').length;
    const nonTeaching = active.length - teaching;
    const payroll = active.reduce((acc, s) => acc + Number(s.net_salary || 0), 0);

    const todayStr = hrisFormatDMY(new Date());
    const todayGeo = HRIS_STATE.geoLogs.filter(g => hrisFormatDMY(g.date_dmy) === todayStr);
    const todayInside = todayGeo.filter(g => g.geo_status === 'INSIDE_CAMPUS').length;
    const pendingLeaves = HRIS_STATE.leaves.filter(l => l.status === 'PENDING').length;

    document.getElementById('hr-stat-total').textContent = active.length;
    document.getElementById('hr-stat-split').textContent = `${teaching} Teaching / ${nonTeaching} Non-Teaching`;
    document.getElementById('hr-stat-today-geo').textContent = todayGeo.length;
    document.getElementById('hr-stat-campus-sub').textContent = `${todayInside} Inside Campus Today`;
    document.getElementById('hr-stat-payroll').textContent = formatInrHris(payroll);
    document.getElementById('hr-stat-leaves').textContent = pendingLeaves;

    const latest = HRIS_STATE.geoLogs.slice(0, 8).map(g => `
        <tr>
            <td>${escapeHris(hrisFormatDMY(g.date_dmy))} &bull; ${escapeHris(g.time_ist)}</td>
            <td><strong>${escapeHris(g.staff_name)}</strong> (${escapeHris(g.emp_id || g.username)})</td>
            <td><span class="badge badge-info">${escapeHris(g.event_type)}</span></td>
            <td>${escapeHris(String(g.distance_m || 0))}m</td>
            <td><span class="${g.geo_status === 'INSIDE_CAMPUS' ? 'hris-badge-inside' : 'hris-badge-outside'}">${escapeHris(g.geo_status)}</span></td>
            <td>${g.map_url ? `<a href="${escapeHris(g.map_url)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent-cyan);text-decoration:underline;">Open Map</a>` : '—'}</td>
        </tr>
    `).join('');

    document.getElementById('hr-overview-geo-table').innerHTML = `
        <table class="sms-data-table">
            <thead><tr><th>Date &amp; Time</th><th>Staff</th><th>Event</th><th>Distance</th><th>Status</th><th>Map</th></tr></thead>
            <tbody>${latest || '<tr><td colspan="6" style="text-align:center;padding:18px;color:var(--text-secondary);">No geo-tagged logins or punches recorded yet.</td></tr>'}</tbody>
        </table>
    `;
}

window.openNewStaffForm = function () {
    if (!isHrAdmin()) return;
    document.getElementById('hr-staff-form').reset();
    document.getElementById('emp-is-edit').value = '';
    document.getElementById('emp-id').readOnly = false;
    document.getElementById('hr-form-heading').textContent = 'Add New Faculty / Staff Profile';
    document.getElementById('emp-photo-preview').innerHTML = '<i class="fas fa-user-tie" style="font-size:2rem;margin-bottom:6px;"></i><span>Staff Photo</span>';
    document.getElementById('emp-docs-queued').textContent = '';
    document.getElementById('emp-login-fields').style.display = 'none';
    HRIS_STATE.pendingPhoto = null;
    HRIS_STATE.pendingDocs = [];
    recalcHrSalary();
    switchHrisView('view-hr-staff-form');
};

window.recalcHrSalary = function () {
    const basic = Number(document.getElementById('emp-basic').value || 0);
    const allow = Number(document.getElementById('emp-allow').value || 0);
    const pf = Number(document.getElementById('emp-pf-ded').value || 0);
    const esi = Number(document.getElementById('emp-esi-ded').value || 0);
    const pt = Number(document.getElementById('emp-pt-ded').value || 0);
    const gross = basic + allow;
    const ded = pf + esi + pt;
    const net = Math.max(0, gross - ded);
    document.getElementById('emp-gross-display').textContent = formatInrHris(gross);
    document.getElementById('emp-ded-display').textContent = formatInrHris(ded);
    document.getElementById('emp-net-display').textContent = formatInrHris(net);
};

window.handleHrisPhotoSelect = function (event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            const scale = Math.min(1, 420 / img.width);
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
            HRIS_STATE.pendingPhoto = { mimeType: 'image/jpeg', base64: dataUrl.split(',')[1] };
            document.getElementById('emp-photo-preview').innerHTML = `<img src="${dataUrl}" alt="Staff Photo">`;
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
};

window.handleHrisDocsSelect = async function (event) {
    const files = Array.from(event.target.files || []);
    HRIS_STATE.pendingDocs = [];
    const out = document.getElementById('emp-docs-queued');
    for (const f of files) {
        if (f.size > 8 * 1024 * 1024) {
            showHrisToast(`"${f.name}" exceeds 8 MB limit.`, 'error');
            continue;
        }
        const b64 = await new Promise((res, rej) => {
            const r = new FileReader();
            r.onload = () => res(String(r.result).split(',')[1]);
            r.onerror = rej;
            r.readAsDataURL(f);
        });
        HRIS_STATE.pendingDocs.push({ label: f.name, fileName: f.name, mimeType: f.type || 'application/pdf', base64: b64 });
    }
    out.textContent = HRIS_STATE.pendingDocs.length ? `${HRIS_STATE.pendingDocs.length} document(s) ready for Google Drive.` : '';
};

window.submitHrStaffForm = async function (event) {
    event.preventDefault();
    if (!isHrAdmin()) return showHrisToast('Only HR Admin can save staff records.', 'error');

    const doj = document.getElementById('emp-doj').value.trim();
    if (!hrisIsValidDmy(doj)) return showHrisToast('Enter valid Date of Joining (DD/MM/YYYY).', 'error');

    const dob = document.getElementById('emp-dob').value.trim();
    if (dob && !hrisIsValidDmy(dob)) return showHrisToast('Enter valid Date of Birth (DD/MM/YYYY).', 'error');

    const pan = document.getElementById('emp-pan').value.trim().toUpperCase();
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) {
        return showHrisToast('Enter valid 10-character PAN (e.g. ABCDE1234F).', 'error');
    }

    const ifsc = document.getElementById('emp-bank-ifsc').value.trim().toUpperCase();
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
        return showHrisToast('Enter valid 11-character Bank IFSC (e.g. SBIN0001234).', 'error');
    }

    const createLogin = document.getElementById('emp-create-login').checked;
    const loginPassword = document.getElementById('emp-login-password').value;
    if (createLogin && loginPassword.length < 6) {
        return showHrisToast('Staff login password must be at least 6 characters.', 'error');
    }

    const staff = {
        emp_id: document.getElementById('emp-id').value.trim().toUpperCase(),
        full_name: document.getElementById('emp-fullname').value.trim(),
        staff_type: document.getElementById('emp-type').value,
        designation: document.getElementById('emp-designation').value.trim(),
        department: document.getElementById('emp-dept').value.trim(),
        qualification: document.getElementById('emp-qual').value.trim(),
        experience_years: document.getElementById('emp-exp').value.trim(),
        bar_council_no: document.getElementById('emp-bci').value.trim(),
        kslu_approval_ref: document.getElementById('emp-kslu-ref').value.trim(),
        doj: hrisFormatDMY(doj),
        dob: dob ? hrisFormatDMY(dob) : '',
        gender: document.getElementById('emp-gender').value,
        blood_group: document.getElementById('emp-blood').value.trim(),
        marital_status: document.getElementById('emp-marital').value,
        employment_status: document.getElementById('emp-status').value,
        official_email: document.getElementById('emp-official-email').value.trim(),
        personal_email: document.getElementById('emp-personal-email').value.trim(),
        mobile: document.getElementById('emp-mobile').value.trim(),
        emergency_contact_name: document.getElementById('emp-emerg-name').value.trim(),
        emergency_contact_phone: document.getElementById('emp-emerg-phone').value.trim(),
        present_address: document.getElementById('emp-pres-addr').value.trim(),
        permanent_address: document.getElementById('emp-perm-addr').value.trim(),
        pan_number: pan,
        aadhaar_number: document.getElementById('emp-aadhaar').value.trim(),
        pf_uan_number: document.getElementById('emp-pf-uan').value.trim(),
        esi_number: document.getElementById('emp-esi').value.trim(),
        pt_applicable: document.getElementById('emp-pt').value,
        bank_name: document.getElementById('emp-bank-name').value.trim(),
        bank_branch: document.getElementById('emp-bank-branch').value.trim(),
        bank_account_no: document.getElementById('emp-bank-acc').value.trim(),
        bank_ifsc: ifsc,
        bank_account_type: document.getElementById('emp-bank-type').value,
        pay_scale: document.getElementById('emp-pay-scale').value.trim(),
        basic_pay: Number(document.getElementById('emp-basic').value || 0),
        da_hra_allowances: Number(document.getElementById('emp-allow').value || 0),
        pf_deduction: Number(document.getElementById('emp-pf-ded').value || 0),
        esi_deduction: Number(document.getElementById('emp-esi-ded').value || 0),
        pt_tds_deduction: Number(document.getElementById('emp-pt-ded').value || 0),
        hr_remarks: document.getElementById('emp-remarks').value.trim()
    };

    const btn = document.getElementById('emp-submit-btn');
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving to Google Drive...';

    try {
        await callHrisApi('saveStaffProfile', {
            staff,
            photoUpload: HRIS_STATE.pendingPhoto,
            docUploads: HRIS_STATE.pendingDocs,
            createLogin,
            loginUsername: document.getElementById('emp-login-username').value.trim(),
            loginPassword
        });
        await syncHrisFromCloud();
        showHrisToast('Faculty / Staff profile saved in Google Drive!', 'success');
        switchHrisView('view-hr-directory');
    } catch (err) {
        showHrisToast(err.message, 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-cloud-arrow-up" style="margin-right:8px;"></i> Save Faculty / Staff Record to Google Drive';
    }
};

window.editStaffByHr = function (empId) {
    if (!isHrAdmin()) return;
    const s = HRIS_STATE.staff.find(x => x.emp_id === empId);
    if (!s) return;

    switchHrisView('view-hr-staff-form');
    document.getElementById('emp-is-edit').value = s.emp_id;
    document.getElementById('emp-id').value = s.emp_id;
    document.getElementById('emp-id').readOnly = true;
    document.getElementById('hr-form-heading').textContent = `HR Update: ${s.full_name} (${s.emp_id})`;

    document.getElementById('emp-fullname').value = s.full_name || '';
    document.getElementById('emp-type').value = s.staff_type || 'Teaching Faculty';
    document.getElementById('emp-designation').value = s.designation || '';
    document.getElementById('emp-dept').value = s.department || '';
    document.getElementById('emp-qual').value = s.qualification || '';
    document.getElementById('emp-exp').value = s.experience_years || '';
    document.getElementById('emp-bci').value = s.bar_council_no || '';
    document.getElementById('emp-kslu-ref').value = s.kslu_approval_ref || '';
    document.getElementById('emp-doj').value = hrisFormatDMY(s.doj);
    document.getElementById('emp-dob').value = hrisFormatDMY(s.dob);
    document.getElementById('emp-gender').value = s.gender || 'Male';
    document.getElementById('emp-blood').value = s.blood_group || '';
    document.getElementById('emp-marital').value = s.marital_status || 'Unmarried';
    document.getElementById('emp-status').value = s.employment_status || 'ACTIVE';
    document.getElementById('emp-official-email').value = s.official_email || '';
    document.getElementById('emp-personal-email').value = s.personal_email || '';
    document.getElementById('emp-mobile').value = s.mobile || '';
    document.getElementById('emp-emerg-name').value = s.emergency_contact_name || '';
    document.getElementById('emp-emerg-phone').value = s.emergency_contact_phone || '';
    document.getElementById('emp-pres-addr').value = s.present_address || '';
    document.getElementById('emp-perm-addr').value = s.permanent_address || '';
    document.getElementById('emp-pan').value = s.pan_number || '';
    document.getElementById('emp-aadhaar').value = s.aadhaar_number || '';
    document.getElementById('emp-pf-uan').value = s.pf_uan_number || '';
    document.getElementById('emp-esi').value = s.esi_number || '';
    document.getElementById('emp-pt').value = s.pt_applicable || 'Yes';
    document.getElementById('emp-bank-name').value = s.bank_name || '';
    document.getElementById('emp-bank-branch').value = s.bank_branch || '';
    document.getElementById('emp-bank-acc').value = s.bank_account_no || '';
    document.getElementById('emp-bank-ifsc').value = s.bank_ifsc || '';
    document.getElementById('emp-bank-type').value = s.bank_account_type || 'Salary';
    document.getElementById('emp-pay-scale').value = s.pay_scale || '';
    document.getElementById('emp-basic').value = s.basic_pay || 0;
    document.getElementById('emp-allow').value = s.da_hra_allowances || 0;
    document.getElementById('emp-pf-ded').value = s.pf_deduction || 0;
    document.getElementById('emp-esi-ded').value = s.esi_deduction || 0;
    document.getElementById('emp-pt-ded').value = s.pt_tds_deduction || 0;
    document.getElementById('emp-remarks').value = s.hr_remarks || '';
    document.getElementById('emp-create-login').checked = false;
    document.getElementById('emp-login-fields').style.display = 'none';

    const photoSrc = s.photo_drive_id
        ? `https://drive.google.com/thumbnail?id=${escapeHris(s.photo_drive_id)}&sz=w300`
        : '';
    document.getElementById('emp-photo-preview').innerHTML = photoSrc
        ? `<img src="${photoSrc}" alt="Staff Photo">`
        : '<i class="fas fa-user-tie" style="font-size:2rem;margin-bottom:6px;"></i><span>Staff Photo</span>';

    HRIS_STATE.pendingPhoto = null;
    HRIS_STATE.pendingDocs = [];
    recalcHrSalary();
};

function getFilteredHrStaff() {
    const q = (document.getElementById('hr-dir-search').value || '').toLowerCase().trim();
    const type = document.getElementById('hr-dir-type').value;
    const status = document.getElementById('hr-dir-status').value;
    return HRIS_STATE.staff.filter(s => {
        if (type !== 'ALL' && s.staff_type !== type) return false;
        if (status !== 'ALL' && s.employment_status !== status) return false;
        if (q) {
            const hay = `${s.emp_id} ${s.full_name} ${s.designation} ${s.pan_number} ${s.official_email} ${s.mobile}`.toLowerCase();
            if (!hay.includes(q)) return false;
        }
        return true;
    });
}

window.renderHrDirectoryTable = function () {
    const tbody = document.getElementById('hr-directory-tbody');
    if (!tbody) return;
    const list = getFilteredHrStaff();
    if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:24px;color:var(--text-secondary);">No faculty or staff records yet. Click "Add / Update Faculty" to add real staff records.</td></tr>';
        return;
    }
    tbody.innerHTML = list.map(s => `
        <tr>
            <td><strong>${escapeHris(s.emp_id)}</strong></td>
            <td><strong>${escapeHris(s.full_name)}</strong><div style="font-size:0.74rem;color:var(--text-secondary);">${escapeHris(s.staff_type)}</div></td>
            <td>${escapeHris(s.designation)}<div style="font-size:0.74rem;color:var(--text-secondary);">DOJ: ${escapeHris(hrisFormatDMY(s.doj))}</div></td>
            <td style="font-size:0.8rem;">${escapeHris(s.official_email)}<br>${escapeHris(s.mobile)}</td>
            <td style="font-size:0.76rem;">PAN: <strong>${escapeHris(s.pan_number)}</strong><br>UAN: ${escapeHris(s.pf_uan_number || '—')} | ESI: ${escapeHris(s.esi_number || '—')}</td>
            <td style="font-size:0.76rem;">${escapeHris(s.bank_name)} (${escapeHris(s.bank_ifsc)})<br><strong>Net: ${formatInrHris(s.net_salary)}</strong></td>
            <td><span class="badge ${s.employment_status === 'ACTIVE' ? 'badge-success' : 'badge-warning'}">${escapeHris(s.employment_status)}</span></td>
            <td>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <button class="btn btn-primary sms-btn-sm" onclick="openHrisDossier('${escapeHris(s.emp_id)}')"><i class="fas fa-eye"></i></button>
                    ${isHrAdmin() ? `<button class="btn btn-outline sms-btn-sm" onclick="editStaffByHr('${escapeHris(s.emp_id)}')"><i class="fas fa-pen"></i> Edit</button>` : ''}
                </div>
            </td>
        </tr>
    `).join('');
};

window.openHrisDossier = function (empId) {
    const s = HRIS_STATE.staff.find(x => x.emp_id === empId);
    if (!s) return;
    document.getElementById('hris-dossier-title').textContent = `${s.full_name} (${s.emp_id})`;
    document.getElementById('hris-dossier-body').innerHTML = renderStaffDossierHtml(s, false) + `
        <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:16px;">
            <button class="btn btn-outline sms-btn-sm" onclick="printPayslipForStaff('${escapeHris(s.emp_id)}')"><i class="fas fa-print"></i> Print Payslip</button>
            ${isHrAdmin() ? `<button class="btn btn-primary sms-btn-sm" onclick="closeHrisDossierModal();editStaffByHr('${escapeHris(s.emp_id)}')"><i class="fas fa-pen"></i> HR Edit Profile</button>` : ''}
        </div>
    `;
    document.getElementById('hris-dossier-modal').classList.add('open');
};

window.closeHrisDossierModal = function () {
    document.getElementById('hris-dossier-modal').classList.remove('open');
};

window.exportHrDirectoryCSV = function () {
    const list = getFilteredHrStaff();
    if (!list.length) return showHrisToast('No staff records to export.', 'error');
    const hdr = ['Emp ID', 'Name', 'Category', 'Designation', 'Department', 'Qualification', 'DOJ', 'DOB', 'Email', 'Mobile', 'PAN', 'Aadhaar', 'PF/UAN', 'ESI', 'Bank', 'Branch', 'Account No', 'IFSC', 'Gross', 'Net', 'Status'];
    const csv = [hdr.join(',')].concat(list.map(s => [
        s.emp_id, s.full_name, s.staff_type, s.designation, s.department, s.qualification,
        hrisFormatDMY(s.doj), hrisFormatDMY(s.dob), s.official_email, s.mobile, s.pan_number,
        s.aadhaar_number, s.pf_uan_number, s.esi_number, s.bank_name, s.bank_branch,
        s.bank_account_no, s.bank_ifsc, s.gross_salary, s.net_salary, s.employment_status
    ].map(v => `"${String(v || '').replace(/"/g, '""')}"`).join(',')));
    downloadHrisBlob('\ufeff' + csv.join('\n'), `RKLC_Staff_Master_${hrisFormatDMY(new Date()).replace(/\//g, '-')}.csv`, 'text/csv;charset=utf-8;');
};

window.renderHrGeoLogsTable = function () {
    const tbody = document.getElementById('hr-geologs-tbody');
    if (!tbody) return;
    const q = (document.getElementById('geo-filter-search').value || '').toLowerCase().trim();
    const dt = (document.getElementById('geo-filter-date').value || '').trim();
    const st = document.getElementById('geo-filter-status').value;

    const list = HRIS_STATE.geoLogs.filter(g => {
        if (st !== 'ALL' && g.geo_status !== st) return false;
        if (dt && hrisFormatDMY(g.date_dmy) !== dt) return false;
        if (q && !`${g.emp_id} ${g.staff_name} ${g.username} ${g.event_type}`.toLowerCase().includes(q)) return false;
        return true;
    });

    if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--text-secondary);">No matching geo-tagged attendance logs.</td></tr>';
        return;
    }

    tbody.innerHTML = list.map(g => `
        <tr>
            <td><strong>${escapeHris(hrisFormatDMY(g.date_dmy))}</strong><div style="font-size:0.75rem;color:var(--text-secondary);">${escapeHris(g.time_ist)}</div></td>
            <td><strong>${escapeHris(g.staff_name)}</strong><div style="font-size:0.75rem;color:var(--text-secondary);">${escapeHris(g.emp_id || g.username)}</div></td>
            <td><span class="badge badge-info">${escapeHris(g.event_type)}</span></td>
            <td style="font-size:0.78rem;">${Number(g.latitude || 0).toFixed(6)}, ${Number(g.longitude || 0).toFixed(6)}<div style="color:var(--text-secondary);">±${escapeHris(String(g.accuracy_m || 0))}m</div></td>
            <td><strong>${escapeHris(String(g.distance_m || 0))} m</strong></td>
            <td><span class="${g.geo_status === 'INSIDE_CAMPUS' ? 'hris-badge-inside' : 'hris-badge-outside'}">${escapeHris(g.geo_status)}</span></td>
            <td style="font-size:0.74rem;">
                ${g.map_url ? `<a href="${escapeHris(g.map_url)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent-cyan);text-decoration:underline;">View Map</a>` : ''}
                <div style="color:var(--text-secondary);max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${escapeHris(g.device_info)}">${escapeHris(g.remarks || g.device_info || '')}</div>
            </td>
        </tr>
    `).join('');
};

window.exportGeoLogsCSV = function () {
    const list = HRIS_STATE.geoLogs;
    if (!list.length) return showHrisToast('No geo logs to export.', 'error');
    const hdr = ['Date', 'Time', 'Emp ID', 'Staff Name', 'Event', 'Latitude', 'Longitude', 'Accuracy(m)', 'Distance(m)', 'Status', 'Map URL', 'Remarks'];
    const csv = [hdr.join(',')].concat(list.map(g => [
        hrisFormatDMY(g.date_dmy), g.time_ist, g.emp_id || g.username, g.staff_name, g.event_type,
        g.latitude, g.longitude, g.accuracy_m, g.distance_m, g.geo_status, g.map_url, g.remarks
    ].map(v => `"${String(v || '').replace(/"/g, '""')}"`).join(',')));
    downloadHrisBlob('\ufeff' + csv.join('\n'), `RKLC_Geo_Attendance_${hrisFormatDMY(new Date()).replace(/\//g, '-')}.csv`, 'text/csv;charset=utf-8;');
};

function renderHrLeavesTable() {
    const tbody = document.getElementById('hr-leaves-tbody');
    if (!tbody) return;
    const list = HRIS_STATE.leaves;
    if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:20px;color:var(--text-secondary);">No leave applications yet.</td></tr>';
        return;
    }
    tbody.innerHTML = list.map(l => `
        <tr>
            <td><strong>${escapeHris(l.leave_id)}</strong></td>
            <td><strong>${escapeHris(l.staff_name)}</strong><div style="font-size:0.74rem;color:var(--text-secondary);">${escapeHris(l.emp_id)}</div></td>
            <td>${escapeHris(l.leave_type)}<div style="font-size:0.75rem;">${escapeHris(hrisFormatDMY(l.from_date))} to ${escapeHris(hrisFormatDMY(l.to_date))}</div></td>
            <td>${escapeHris(String(l.days_count))}</td>
            <td style="font-size:0.8rem;">${escapeHris(l.reason)}</td>
            <td><span class="badge ${l.status === 'APPROVED' ? 'badge-success' : (l.status === 'REJECTED' ? 'badge-warning' : 'badge-info')}">${escapeHris(l.status)}</span></td>
            <td>
                ${l.status === 'PENDING' ? `
                    <button class="btn btn-primary sms-btn-sm" onclick="reviewLeave('${escapeHris(l.leave_id)}','APPROVED')">Approve</button>
                    <button class="btn btn-outline sms-btn-sm" style="color:#ef4444;" onclick="reviewLeave('${escapeHris(l.leave_id)}','REJECTED')">Reject</button>
                ` : `<span style="font-size:0.76rem;color:var(--text-secondary);">${escapeHris(l.reviewed_by || '')}: ${escapeHris(l.hr_comment || '')}</span>`}
            </td>
        </tr>
    `).join('');
}

window.reviewLeave = async function (leaveId, status) {
    if (!isHrOrPrincipal()) return;
    const label = isPrincipalHris() ? 'Principal' : 'HR';
    const comment = prompt(`Enter ${label} remark for ${status}:`) || '';
    try {
        await callHrisApi('reviewLeaveRequest', { leave_id: leaveId, status, hr_comment: comment });
        await syncHrisFromCloud();
        showHrisToast(`Leave ${status}.`, 'success');
    } catch (err) {
        showHrisToast(err.message, 'error');
    }
};

function renderHrUsersTable() {
    const tbody = document.getElementById('hr-users-tbody');
    if (!tbody) return;
    tbody.innerHTML = HRIS_STATE.users.map(u => `
        <tr>
            <td><strong>${escapeHris(u.username)}</strong></td>
            <td>${escapeHris(u.emp_id || '—')}</td>
            <td>${escapeHris(u.full_name)}</td>
            <td><span class="sms-role-badge ${u.role === 'HR_ADMIN' ? 'principal' : 'admin'}">${escapeHris(u.role)}</span></td>
            <td>${escapeHris(u.status)}</td>
            <td style="font-size:0.74rem;">${escapeHris(u.last_login || 'Never')}<br>${escapeHris(u.last_login_geo || '')}</td>
            <td><button class="btn btn-outline sms-btn-sm" onclick="prefillHrUser('${escapeHris(u.username)}','${escapeHris(u.emp_id || '')}','${escapeHris(u.full_name)}','${escapeHris(u.role)}','${escapeHris(u.status)}')">Edit / Reset</button></td>
        </tr>
    `).join('');
}

window.prefillHrUser = function (u, emp, name, role, status) {
    document.getElementById('husr-username').value = u;
    document.getElementById('husr-empid').value = emp;
    document.getElementById('husr-fullname').value = name;
    document.getElementById('husr-role').value = role;
    document.getElementById('husr-status').value = status;
    document.getElementById('husr-pw').value = '';
};

window.saveHrUserAccount = async function (event) {
    event.preventDefault();
    if (!isHrAdmin()) return;
    try {
        const res = await callHrisApi('saveUserAccount', {
            username: document.getElementById('husr-username').value.trim(),
            empId: document.getElementById('husr-empid').value.trim().toUpperCase(),
            fullName: document.getElementById('husr-fullname').value.trim(),
            role: document.getElementById('husr-role').value,
            status: document.getElementById('husr-status').value,
            password: document.getElementById('husr-pw').value
        });
        HRIS_STATE.users = res.users || [];
        renderHrUsersTable();
        document.getElementById('husr-pw').value = '';
        showHrisToast('User account saved in Google Drive.', 'success');
    } catch (err) {
        showHrisToast(err.message, 'error');
    }
};

function renderGeoSettingsForm() {
    const g = HRIS_STATE.geoConfig || window.RKLC_HRIS_CONFIG.DEFAULT_CAMPUS_GEO;
    document.getElementById('geo-set-name').value = g.campus_name || '';
    document.getElementById('geo-set-lat').value = g.latitude || '';
    document.getElementById('geo-set-lng').value = g.longitude || '';
    document.getElementById('geo-set-radius').value = g.radius_meters || 250;
    document.getElementById('geo-set-strict').value = String(g.strict_campus_lock_for_staff !== false);
    document.getElementById('geo-set-start').value = g.shift_start || '09:00';
    document.getElementById('geo-set-end').value = g.shift_end || '16:00';
}

window.useCurrentGpsAsCampus = async function () {
    try {
        const pos = await getFreshPosition();
        document.getElementById('geo-set-lat').value = pos.latitude;
        document.getElementById('geo-set-lng').value = pos.longitude;
        showHrisToast(`Campus coordinates updated from GPS (±${pos.accuracy}m). Click Save.`, 'info');
    } catch (err) {
        showHrisToast(err.message, 'error');
    }
};

window.saveGeoSettings = async function (event) {
    event.preventDefault();
    if (!isHrAdmin()) return;
    try {
        const res = await callHrisApi('updateGeoSettings', {
            campus_name: document.getElementById('geo-set-name').value.trim(),
            latitude: Number(document.getElementById('geo-set-lat').value),
            longitude: Number(document.getElementById('geo-set-lng').value),
            radius_meters: Number(document.getElementById('geo-set-radius').value),
            strict_campus_lock_for_staff: document.getElementById('geo-set-strict').value === 'true',
            shift_start: document.getElementById('geo-set-start').value,
            shift_end: document.getElementById('geo-set-end').value
        });
        HRIS_STATE.geoConfig = res.geoConfig;
        showHrisToast('Campus Geo-Fence settings saved to Google Drive.', 'success');
    } catch (err) {
        showHrisToast(err.message, 'error');
    }
};

function renderHrAuditTable() {
    const tbody = document.getElementById('hr-audit-tbody');
    if (!tbody) return;
    tbody.innerHTML = HRIS_STATE.auditLog.length
        ? HRIS_STATE.auditLog.map(a => `<tr><td>${escapeHris(hrisFormatDMY(a.date_dmy))} ${escapeHris(a.time_ist)}</td><td><strong>${escapeHris(a.actor_username)}</strong></td><td>${escapeHris(a.actor_role)}</td><td><span class="badge badge-info">${escapeHris(a.action)}</span></td><td>${escapeHris(a.target_id)}</td><td>${escapeHris(a.summary)}</td><td style="font-size:0.74rem;">${escapeHris(a.geo_snapshot)}</td></tr>`).join('')
        : '<tr><td colspan="7" style="text-align:center;color:var(--text-secondary);">No audit logs yet.</td></tr>';
}

window.triggerHrisBackup = async function () {
    if (!isHrAdmin()) return;
    try {
        const res = await callHrisApi('saveHrisCloudBackup', {});
        showHrisToast(`Backup "${res.fileName}" saved in Google Drive!`, 'success');
    } catch (err) {
        showHrisToast(err.message, 'error');
    }
};

/* --------------------------------------------------------------------------
   5. STAFF SELF-SERVICE PORTAL (ONLY REQUIRED ITEMS VISIBLE)
   -------------------------------------------------------------------------- */
function renderStaffSelfServiceViews() {
    const p = HRIS_STATE.myProfile;
    const sub = document.getElementById('staff-welcome-sub');
    if (sub) {
        sub.textContent = p
            ? `${p.full_name} (${p.emp_id}) — ${p.designation} • Campus Geo-Fence: ${HRIS_STATE.geoConfig.radius_meters}m`
            : `Signed in as ${HRIS_STATE.session.fullName}`;
    }

    // Update live geo banner on Staff Attendance tab
    if (HRIS_STATE.session && HRIS_STATE.session.loginGeo) {
        const lg = HRIS_STATE.session.loginGeo;
        const card = document.getElementById('staff-live-geo-card');
        const ring = document.getElementById('staff-geo-ring');
        const inside = lg.geoStatus === 'INSIDE_CAMPUS';
        card.className = `geo-status-card ${inside ? 'inside' : 'outside'}`;
        ring.className = `geo-radar-ring ${inside ? 'inside' : 'outside'}`;
        document.getElementById('staff-geo-title').textContent = inside
            ? `Geo-Verified Inside Campus (${lg.distanceM}m from RKLC)`
            : `Outside Campus (${lg.distanceM}m away)`;
        document.getElementById('staff-geo-detail').textContent = `Last GPS: ${Number(lg.latitude).toFixed(6)}, ${Number(lg.longitude).toFixed(6)} (±${lg.accuracy || 0}m)`;
    }

    // My Geo Attendance Table
    const geoTbody = document.getElementById('staff-my-geologs-tbody');
    if (geoTbody) {
        geoTbody.innerHTML = HRIS_STATE.geoLogs.length
            ? HRIS_STATE.geoLogs.map(g => `
                <tr>
                    <td><strong>${escapeHris(hrisFormatDMY(g.date_dmy))}</strong></td>
                    <td>${escapeHris(g.time_ist)}</td>
                    <td><span class="badge badge-info">${escapeHris(g.event_type)}</span></td>
                    <td style="font-size:0.78rem;">${Number(g.latitude || 0).toFixed(6)}, ${Number(g.longitude || 0).toFixed(6)}</td>
                    <td>${escapeHris(String(g.distance_m || 0))} m</td>
                    <td><span class="${g.geo_status === 'INSIDE_CAMPUS' ? 'hris-badge-inside' : 'hris-badge-outside'}">${escapeHris(g.geo_status)}</span></td>
                    <td>${g.map_url ? `<a href="${escapeHris(g.map_url)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent-cyan);text-decoration:underline;">Map</a>` : '—'}</td>
                </tr>`).join('')
            : '<tr><td colspan="7" style="text-align:center;padding:20px;color:var(--text-secondary);">No attendance records yet.</td></tr>';
    }

    // My HR Profile & Statutory Card (Read-Only)
    const profContainer = document.getElementById('staff-my-profile-container');
    if (profContainer) {
        profContainer.innerHTML = p
            ? renderStaffDossierHtml(p, true)
            : '<div class="sms-panel">Your Employee Profile has not been linked by HR Admin yet. Please contact College HR.</div>';
    }

    // My Salary Card
    const salContainer = document.getElementById('staff-my-salary-container');
    renderFacultyIdCardsView();
    if (salContainer) {
        if (!p) {
            salContainer.innerHTML = '<div class="sms-panel">Salary details not configured yet. Contact HR Admin.</div>';
        } else {
            salContainer.innerHTML = `
                <div class="sms-panel">
                    <div class="hris-profile-grid">
                        <div class="hris-kv"><div class="hris-kv-label">Pay Scale</div><div class="hris-kv-val">${escapeHris(p.pay_scale || '—')}</div></div>
                        <div class="hris-kv"><div class="hris-kv-label">Bank &amp; Branch</div><div class="hris-kv-val">${escapeHris(p.bank_name)} (${escapeHris(p.bank_branch || '')})</div></div>
                        <div class="hris-kv"><div class="hris-kv-label">Account No.</div><div class="hris-kv-val">${escapeHris(hrisMaskSecret(p.bank_account_no, 4))}</div></div>
                        <div class="hris-kv"><div class="hris-kv-label">IFSC Code</div><div class="hris-kv-val">${escapeHris(p.bank_ifsc)}</div></div>
                    </div>
                    <div class="hris-salary-bar">
                        <div><div class="hris-kv-label">Basic Pay</div><div class="hris-kv-val">${formatInrHris(p.basic_pay)}</div></div>
                        <div><div class="hris-kv-label">DA / HRA / Allowances</div><div class="hris-kv-val">${formatInrHris(p.da_hra_allowances)}</div></div>
                        <div><div class="hris-kv-label">Gross Pay</div><div class="hris-kv-val">${formatInrHris(p.gross_salary)}</div></div>
                        <div><div class="hris-kv-label">PF / ESI / PT Deductions</div><div class="hris-kv-val" style="color:#f59e0b;">${formatInrHris(Number(p.pf_deduction || 0) + Number(p.esi_deduction || 0) + Number(p.pt_tds_deduction || 0))}</div></div>
                        <div><div class="hris-kv-label" style="color:#10b981;">Net Monthly Salary</div><div class="hris-kv-val" style="color:#10b981;font-size:1.25rem;">${formatInrHris(p.net_salary)}</div></div>
                    </div>
                </div>
            `;
        }
    }

    // My Leave History
    const lvTbody = document.getElementById('staff-my-leaves-tbody');
    if (lvTbody) {
        lvTbody.innerHTML = HRIS_STATE.leaves.length
            ? HRIS_STATE.leaves.map(l => `
                <tr>
                    <td><strong>${escapeHris(l.leave_id)}</strong></td>
                    <td>${escapeHris(l.leave_type)}</td>
                    <td>${escapeHris(hrisFormatDMY(l.from_date))} to ${escapeHris(hrisFormatDMY(l.to_date))}</td>
                    <td>${escapeHris(String(l.days_count))}</td>
                    <td><span class="badge ${l.status === 'APPROVED' ? 'badge-success' : (l.status === 'REJECTED' ? 'badge-warning' : 'badge-info')}">${escapeHris(l.status)}</span></td>
                    <td>${escapeHris(l.hr_comment || '—')}</td>
                </tr>`).join('')
            : '<tr><td colspan="6" style="text-align:center;padding:18px;color:var(--text-secondary);">No leave requests submitted yet.</td></tr>';
    }
}

window.submitStaffGeoPunch = async function (eventType) {
    try {
        showHrisToast('Capturing fresh GPS location...', 'info');
        const geo = await getFreshPosition();
        const deviceInfo = `${navigator.platform || 'Web'} | ${navigator.userAgent.slice(0, 90)}`;
        const remarks = document.getElementById('staff-punch-remark').value.trim();
        await callHrisApi('recordGeoAttendance', { eventType, geo, deviceInfo, remarks });
        document.getElementById('staff-punch-remark').value = '';
        await syncHrisFromCloud();
        showHrisToast(`${eventType === 'CHECK_IN' ? 'Geo Check-In' : 'Geo Check-Out'} recorded!`, 'success');
    } catch (err) {
        showHrisToast(err.message, 'error');
    }
};

window.submitStaffLeave = async function (event) {
    event.preventDefault();
    const fromD = document.getElementById('lv-from').value.trim();
    const toD = document.getElementById('lv-to').value.trim();
    if (!hrisIsValidDmy(fromD) || !hrisIsValidDmy(toD)) {
        return showHrisToast('Enter valid From and To dates in DD/MM/YYYY format.', 'error');
    }
    try {
        await callHrisApi('submitLeaveRequest', {
            leave_type: document.getElementById('lv-type').value,
            from_date: hrisFormatDMY(fromD),
            to_date: hrisFormatDMY(toD),
            days_count: Number(document.getElementById('lv-days').value || 1),
            reason: document.getElementById('lv-reason').value.trim()
        });
        event.target.reset();
        await syncHrisFromCloud();
        showHrisToast('Leave request submitted to HR.', 'success');
    } catch (err) {
        showHrisToast(err.message, 'error');
    }
};

window.changeStaffPassword = async function (event) {
    event.preventDefault();
    try {
        await callHrisApi('changeMyPassword', {
            currentPassword: document.getElementById('pw-cur').value,
            newPassword: document.getElementById('pw-new').value
        });
        event.target.reset();
        showHrisToast('Password updated successfully!', 'success');
    } catch (err) {
        showHrisToast(err.message, 'error');
    }
};

window.changeHrisAnyPassword = async function (event) {
    event.preventDefault();
    try {
        await callHrisApi('changeMyPassword', {
            currentPassword: document.getElementById('apw-cur').value,
            newPassword: document.getElementById('apw-new').value
        });
        event.target.reset();
        showHrisToast('Password updated successfully!', 'success');
    } catch (err) {
        showHrisToast(err.message, 'error');
    }
};

/* --------------------------------------------------------------------------
   6. SHARED DOSSIER RENDERER & PAYSLIP PRINT
   -------------------------------------------------------------------------- */
function renderStaffDossierHtml(s, isStaffSelfView) {
    let docs = [];
    try { docs = JSON.parse(s.documents_json || '[]'); } catch (_) {}
    const photoSrc = s.photo_drive_id ? `https://drive.google.com/thumbnail?id=${escapeHris(s.photo_drive_id)}&sz=w300` : '';
    const docsHtml = docs.length
        ? docs.map(d => `<li><a href="${escapeHris(d.driveUrl)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent-cyan);text-decoration:underline;"><i class="fab fa-google-drive"></i> ${escapeHris(d.label || d.fileName)}</a></li>`).join('')
        : '<li style="color:var(--text-secondary);">No documents uploaded.</li>';

    return `
        <div class="sms-panel">
            <div style="display:flex;gap:18px;flex-wrap:wrap;align-items:center;margin-bottom:16px;">
                ${photoSrc ? `<img src="${photoSrc}" alt="Photo" style="width:105px;height:130px;object-fit:cover;border-radius:12px;border:1px solid var(--border-color);" onerror="this.style.display='none'">` : ''}
                <div>
                    <h3 style="margin:0;font-family:var(--font-heading);">${escapeHris(s.full_name)}</h3>
                    <div style="color:var(--accent-cyan);font-weight:700;">${escapeHris(s.designation)} &bull; ${escapeHris(s.staff_type)}</div>
                    <div style="font-size:0.84rem;color:var(--text-secondary);">Emp ID: <strong>${escapeHris(s.emp_id)}</strong> | DOJ: ${escapeHris(hrisFormatDMY(s.doj))} | DOB: ${escapeHris(hrisFormatDMY(s.dob) || '—')}</div>
                    <div style="font-size:0.84rem;color:var(--text-secondary);">Qualification: ${escapeHris(s.qualification || '—')} | Exp: ${escapeHris(s.experience_years || '—')}</div>
                </div>
            </div>
            <div class="hris-profile-grid">
                <div class="hris-kv"><div class="hris-kv-label">Official Email</div><div class="hris-kv-val">${escapeHris(s.official_email)}</div></div>
                <div class="hris-kv"><div class="hris-kv-label">Mobile</div><div class="hris-kv-val">${escapeHris(s.mobile)}</div></div>
                <div class="hris-kv"><div class="hris-kv-label">PAN Number</div><div class="hris-kv-val">${escapeHris(s.pan_number)}</div></div>
                <div class="hris-kv"><div class="hris-kv-label">Aadhaar Number</div><div class="hris-kv-val">${isStaffSelfView ? escapeHris(hrisMaskSecret(s.aadhaar_number, 4)) : escapeHris(s.aadhaar_number || '—')}</div></div>
                <div class="hris-kv"><div class="hris-kv-label">PF / UAN Number</div><div class="hris-kv-val">${escapeHris(s.pf_uan_number || '—')}</div></div>
                <div class="hris-kv"><div class="hris-kv-label">ESI Number</div><div class="hris-kv-val">${escapeHris(s.esi_number || '—')}</div></div>
                <div class="hris-kv"><div class="hris-kv-label">Bank &amp; IFSC</div><div class="hris-kv-val">${escapeHris(s.bank_name)} (${escapeHris(s.bank_ifsc)})</div></div>
                <div class="hris-kv"><div class="hris-kv-label">Bank Account No.</div><div class="hris-kv-val">${isStaffSelfView ? escapeHris(hrisMaskSecret(s.bank_account_no, 4)) : escapeHris(s.bank_account_no)}</div></div>
            </div>
            <div style="margin-top:14px;">
                <div style="font-weight:700;font-size:0.86rem;margin-bottom:6px;">Google Drive Staff Documents</div>
                <ul style="padding-left:18px;font-size:0.84rem;">${docsHtml}</ul>
            </div>
        </div>
    `;
}

window.printMyPayslip = function () {
    if (!HRIS_STATE.myProfile) return;
    openPayslipPrintWindow(HRIS_STATE.myProfile);
};

window.printPayslipForStaff = function (empId) {
    const s = HRIS_STATE.staff.find(x => x.emp_id === empId);
    if (s) openPayslipPrintWindow(s);
};

function openPayslipPrintWindow(s) {
    const totalDed = Number(s.pf_deduction || 0) + Number(s.esi_deduction || 0) + Number(s.pt_tds_deduction || 0);
    const html = `<!DOCTYPE html><html><head><title>Salary Slip - ${escapeHris(s.emp_id)}</title>
    <style>body{font-family:Arial,sans-serif;padding:24px;color:#000;}table{width:100%;border-collapse:collapse;margin:14px 0;}th,td{border:1px solid #000;padding:6px 8px;font-size:13px;}</style></head><body>
    <h2 style="margin:0;text-align:center;">RASHTRAKAVI KUVEMPU COLLEGE OF LAW</h2>
    <p style="text-align:center;margin:2px 0 14px;">Staff Salary &amp; Statutory Statement (${hrisFormatDMY(new Date())})</p>
    <p><strong>Employee ID:</strong> ${escapeHris(s.emp_id)} &nbsp;|&nbsp; <strong>Name:</strong> ${escapeHris(s.full_name)} &nbsp;|&nbsp; <strong>Designation:</strong> ${escapeHris(s.designation)}</p>
    <p><strong>PAN:</strong> ${escapeHris(s.pan_number)} &nbsp;|&nbsp; <strong>PF/UAN:</strong> ${escapeHris(s.pf_uan_number || '—')} &nbsp;|&nbsp; <strong>ESI:</strong> ${escapeHris(s.esi_number || '—')}</p>
    <p><strong>Bank:</strong> ${escapeHris(s.bank_name)} (${escapeHris(s.bank_ifsc)}) &nbsp;|&nbsp; <strong>A/C:</strong> ${escapeHris(hrisMaskSecret(s.bank_account_no, 4))}</p>
    <table>
        <thead><tr><th>Earnings</th><th style="text-align:right;">Amount (Rs.)</th><th>Deductions</th><th style="text-align:right;">Amount (Rs.)</th></tr></thead>
        <tbody>
            <tr><td>Basic Pay</td><td style="text-align:right;">${Number(s.basic_pay || 0).toFixed(2)}</td><td>PF Deduction</td><td style="text-align:right;">${Number(s.pf_deduction || 0).toFixed(2)}</td></tr>
            <tr><td>DA / HRA / Allowances</td><td style="text-align:right;">${Number(s.da_hra_allowances || 0).toFixed(2)}</td><td>ESI Deduction</td><td style="text-align:right;">${Number(s.esi_deduction || 0).toFixed(2)}</td></tr>
            <tr><td></td><td></td><td>PT / TDS</td><td style="text-align:right;">${Number(s.pt_tds_deduction || 0).toFixed(2)}</td></tr>
            <tr><th>Gross Earnings</th><th style="text-align:right;">${Number(s.gross_salary || 0).toFixed(2)}</th><th>Total Deductions</th><th style="text-align:right;">${totalDed.toFixed(2)}</th></tr>
            <tr><th colspan="3" style="text-align:right;">Net Payable Salary</th><th style="text-align:right;">Rs. ${Number(s.net_salary || 0).toFixed(2)}</th></tr>
        </tbody>
    </table>
    <p style="margin-top:34px;text-align:right;"><strong>HR Manager / Principal</strong></p>
    <script>window.onload = () => setTimeout(() => window.print(), 250);<\/script></body></html>`;
    const w = window.open('', '_blank');
    w.document.write(html);
    w.document.close();
}

function formatInrHris(n) {
    return 'Rs. ' + Number(n || 0).toLocaleString('en-IN');
}

function escapeHris(text) {
    return String(text || '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

function downloadHrisBlob(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function showHrisToast(msg, type = 'info') {
    const el = document.createElement('div');
    el.className = `sms-toast ${type}`;
    const icon = type === 'success' ? 'fa-circle-check' : (type === 'error' ? 'fa-circle-exclamation' : 'fa-circle-info');
    el.innerHTML = `<i class="fas ${icon}"></i> <span>${escapeHris(msg)}</span>`;
    document.body.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 300); }, 3800);
}

/* --------------------------------------------------------------------------
   7. GPS-DRIVEN HR PAYROLL & BANK PAYMENT SYSTEM (STORED IN GOOGLE DRIVE)
   -------------------------------------------------------------------------- */
let HRIS_PREVIEW_FAC_ID = null;

function initHrPayrollDefaults() {
    const monthEl = document.getElementById('hr-pay-month');
    if (monthEl && !monthEl.value) {
        const now = new Date();
        monthEl.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    }
}

function dmyToYearMonth(dmy) {
    const m = String(dmy || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    return m ? `${m[3]}-${m[2]}` : '';
}

function dmyToIso(dmy) {
    const m = String(dmy || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
}

window.calculateHrPayrollFromGps = function () {
    const tbody = document.getElementById('hr-payroll-tbody');
    if (!tbody) return;
    initHrPayrollDefaults();

    const payMonth = document.getElementById('hr-pay-month')?.value || '2026-12';
    const workingDays = Math.max(1, Number(document.getElementById('hr-pay-working-days')?.value || 26));
    const mode = document.getElementById('hr-pay-mode')?.value || 'STRICT_GPS';

    // Check if an already saved/disbursed payroll run exists in Google Drive (or local backup)
    const savedRun = (HRIS_STATE.payrollRuns || []).find(r => String(r.pay_month) === payMonth);
    const activeStaff = (HRIS_STATE.staff || []).filter(s => s.employment_status === 'ACTIVE');

    const items = activeStaff.map(s => {
        // Count unique days with INSIDE_CAMPUS geo punches in payMonth
        const gpsDates = new Set();
        (HRIS_STATE.geoLogs || []).forEach(g => {
            if (String(g.emp_id) === String(s.emp_id) && g.geo_status === 'INSIDE_CAMPUS') {
                const ym = dmyToYearMonth(hrisFormatDMY(g.date_dmy));
                if (ym === payMonth) gpsDates.add(hrisFormatDMY(g.date_dmy));
            }
        });

        // Count approved paid leaves in payMonth
        let paidLeaves = 0;
        (HRIS_STATE.leaves || []).forEach(lv => {
            if (String(lv.emp_id) === String(s.emp_id) && lv.status === 'APPROVED' && lv.leave_type !== 'LOP') {
                const fromYm = dmyToYearMonth(hrisFormatDMY(lv.from_date));
                if (fromYm === payMonth) paidLeaves += Number(lv.days_count || 0);
            }
        });

        const gpsDays = gpsDates.size;
        const payableDays = mode === 'FULL_PRESENT'
            ? workingDays
            : Math.min(workingDays, gpsDays + paidLeaves);
        const lopDays = Math.max(0, workingDays - payableDays);
        const ratio = payableDays / workingDays;

        const fullGross = Number(s.gross_salary || (Number(s.basic_pay || 0) + Number(s.da_hra_allowances || 0)));
        const grossEarned = Math.round(fullGross * ratio);
        const pfDed = Math.round(Number(s.pf_deduction || 0) * ratio);
        const esiDed = Math.round(Number(s.esi_deduction || 0) * ratio);
        const ptTdsDed = grossEarned >= 15000 ? Number(s.pt_tds_deduction || 0) : 0;
        const totalDed = pfDed + esiDed + ptTdsDed;
        const netPay = Math.max(0, grossEarned - totalDed);
        const lopAmount = Math.max(0, fullGross - grossEarned);

        const utr = savedRun && savedRun.status === 'DISBURSED'
            ? `UTR${payMonth.replace('-', '')}${String(s.emp_id).replace(/[^A-Z0-9]/gi, '')}`
            : '';

        return {
            emp_id: s.emp_id,
            full_name: s.full_name,
            designation: s.designation,
            bank_name: s.bank_name || '',
            bank_account_no: s.bank_account_no || '',
            bank_ifsc: s.bank_ifsc || '',
            gps_days: gpsDays,
            paid_leaves: paidLeaves,
            lop_days: lopDays,
            payable_days: payableDays,
            working_days: workingDays,
            gross_pay: grossEarned,
            pf_deduction: pfDed,
            esi_deduction: esiDed,
            pt_tds_deduction: ptTdsDed,
            lop_deduction: lopAmount,
            total_deductions: totalDed,
            net_pay: netPay,
            utr
        };
    });

    const totalGross = items.reduce((a, b) => a + b.gross_pay, 0);
    const totalDed = items.reduce((a, b) => a + b.total_deductions, 0);
    const totalNet = items.reduce((a, b) => a + b.net_pay, 0);

    HRIS_STATE.activePayrollRun = {
        pay_month: payMonth,
        working_days: workingDays,
        status: savedRun ? savedRun.status : 'DRAFT',
        payment_batch_ref: savedRun ? savedRun.payment_batch_ref : '',
        disbursed_at: savedRun ? savedRun.disbursed_at : '',
        total_gross: totalGross,
        total_deductions: totalDed,
        total_net: totalNet,
        items
    };

    document.getElementById('hr-pay-stat-status').textContent = HRIS_STATE.activePayrollRun.status;
    document.getElementById('hr-pay-stat-batch').textContent = savedRun && savedRun.payment_batch_ref
        ? `${savedRun.payment_batch_ref} (${savedRun.disbursed_at || ''})`
        : `Working Days: ${workingDays} (${mode === 'STRICT_GPS' ? 'GPS-Linked' : 'Full Override'})`;
    document.getElementById('hr-pay-stat-gross').textContent = formatInrHris(totalGross);
    document.getElementById('hr-pay-stat-count').textContent = `${items.length} active staff`;
    document.getElementById('hr-pay-stat-ded').textContent = formatInrHris(totalDed);
    document.getElementById('hr-pay-stat-net').textContent = formatInrHris(totalNet);

    tbody.innerHTML = items.length
        ? items.map(it => `
            <tr>
                <td><strong>${escapeHris(it.emp_id)}</strong><br>${escapeHris(it.full_name)}</td>
                <td><span class="hris-badge-inside">${it.gps_days}</span></td>
                <td>${it.paid_leaves}</td>
                <td style="color:${it.lop_days > 0 ? '#ef4444' : 'inherit'};font-weight:${it.lop_days > 0 ? '700' : '400'};">${it.lop_days}</td>
                <td><strong>${it.payable_days}/${it.working_days}</strong></td>
                <td>${formatInrHris(it.gross_pay)}</td>
                <td>${formatInrHris(it.total_deductions)}</td>
                <td><strong style="color:#10b981;">${formatInrHris(it.net_pay)}</strong></td>
                <td style="font-size:0.75rem;">${escapeHris(it.bank_name)} (${escapeHris(it.bank_ifsc)})<br>${it.utr ? `<span style="color:#10b981;font-weight:700;">${escapeHris(it.utr)}</span>` : '<span style="color:var(--text-secondary);">Pending</span>'}</td>
                <td><button class="btn btn-outline sms-btn-sm" onclick="printGpsPayslipForStaff('${escapeHris(it.emp_id)}')"><i class="fas fa-print"></i></button></td>
            </tr>`).join('')
        : '<tr><td colspan="10" style="text-align:center;padding:24px;color:var(--text-secondary);">No active staff in Google Drive Staff_Master yet.</td></tr>';
};

window.saveAndDisburseHrPayroll = async function (targetStatus = 'DISBURSED') {
    if (!HRIS_STATE.activePayrollRun || HRIS_STATE.activePayrollRun.items.length === 0) {
        return showHrisToast('Calculate payroll with at least 1 active staff member first.', 'error');
    }
    const run = HRIS_STATE.activePayrollRun;
    const batchRef = run.payment_batch_ref || `RKLC-NEFT-${run.pay_month.replace('-', '')}-001`;
    const payload = {
        pay_month: run.pay_month,
        working_days: run.working_days,
        status: targetStatus,
        total_gross: run.total_gross,
        total_deductions: run.total_deductions,
        total_net: run.total_net,
        payment_batch_ref: batchRef,
        payment_mode: 'NEFT / PFMS Treasury',
        items: run.items
    };

    try {
        const res = await callHrisApi('savePayrollRun', payload);
        HRIS_STATE.payrollRuns = res.payrollRuns || [res.run];
        calculateHrPayrollFromGps();
        showHrisToast(`Payroll for ${run.pay_month} saved & marked ${targetStatus} in Google Drive (${batchRef})!`, 'success');
    } catch (err) {
        showHrisToast('Google Drive save failed: ' + err.message + ' (Re-deploy updated Code.gs to persist Payroll_Ledger)', 'error');
    }
};

window.exportHrPayrollBankCsv = function () {
    const run = HRIS_STATE.activePayrollRun;
    if (!run || !run.items.length) return showHrisToast('No payroll items to export.', 'error');
    const hdr = ['Emp ID', 'Name', 'Pay Month', 'GPS Days', 'Paid Leaves', 'LOP Days', 'Payable Days', 'Bank Name', 'Account No', 'IFSC', 'Gross (INR)', 'Deductions (INR)', 'Net Pay (INR)', 'Status', 'UTR'];
    const lines = [hdr.join(',')].concat(run.items.map(it => [
        `"${it.emp_id}"`, `"${it.full_name}"`, run.pay_month,
        it.gps_days, it.paid_leaves, it.lop_days, it.payable_days,
        `"${it.bank_name}"`, `="${it.bank_account_no}"`, it.bank_ifsc,
        it.gross_pay, it.total_deductions, it.net_pay, run.status, it.utr || ''
    ].join(',')));
    downloadHrisBlob(lines.join('\n'), `RKLC-GPS-Payroll-NEFT-${run.pay_month}.csv`, 'text/csv;charset=utf-8;');
};

window.printGpsPayslipForStaff = function (empId) {
    const run = HRIS_STATE.activePayrollRun;
    const staff = HRIS_STATE.staff.find(x => x.emp_id === empId);
    const it = run ? run.items.find(x => x.emp_id === empId) : null;
    if (!staff || !it) return printPayslipForStaff(empId);

    const html = `<!DOCTYPE html><html><head><title>GPS Salary Slip - ${escapeHris(staff.emp_id)}</title>
    <style>body{font-family:Arial,sans-serif;padding:24px;color:#000;}table{width:100%;border-collapse:collapse;margin:14px 0;}th,td{border:1px solid #000;padding:6px 8px;font-size:13px;}.box{background:#f8fafc;border:1px solid #cbd5e1;padding:10px;border-radius:6px;margin:10px 0;font-size:12.5px;}</style></head><body>
    <h2 style="margin:0;text-align:center;">RASHTRAKAVI KUVEMPU COLLEGE OF LAW</h2>
    <p style="text-align:center;margin:2px 0 14px;">Monthly Salary &amp; GPS Attendance Statement — <strong>${escapeHris(run.pay_month)}</strong></p>
    <p><strong>Employee ID:</strong> ${escapeHris(staff.emp_id)} &nbsp;|&nbsp; <strong>Name:</strong> ${escapeHris(staff.full_name)} &nbsp;|&nbsp; <strong>Designation:</strong> ${escapeHris(staff.designation)}</p>
    <p><strong>PAN:</strong> ${escapeHris(staff.pan_number || '—')} &nbsp;|&nbsp; <strong>Bank:</strong> ${escapeHris(staff.bank_name)} (${escapeHris(staff.bank_ifsc)}) &nbsp;|&nbsp; <strong>A/C:</strong> ${escapeHris(hrisMaskSecret(staff.bank_account_no, 4))}</p>
    <div class="box"><strong>GPS Attendance Audit:</strong> Working Days: ${it.working_days} | GPS Verified Days: ${it.gps_days} | Approved Leaves: ${it.paid_leaves} | LOP Days: ${it.lop_days} | <strong>Payable Days: ${it.payable_days}</strong> ${it.utr ? '| UTR: ' + escapeHris(it.utr) : ''}</div>
    <table>
        <thead><tr><th>Earnings</th><th style="text-align:right;">Amount (Rs.)</th><th>Deductions</th><th style="text-align:right;">Amount (Rs.)</th></tr></thead>
        <tbody>
            <tr><td>Pro-Rated Gross Earnings (${it.payable_days}/${it.working_days} days)</td><td style="text-align:right;">${it.gross_pay.toFixed(2)}</td><td>PF Deduction</td><td style="text-align:right;">${it.pf_deduction.toFixed(2)}</td></tr>
            <tr><td>LOP Adjustment (Memo)</td><td style="text-align:right;">-${it.lop_deduction.toFixed(2)}</td><td>ESI + PT / TDS</td><td style="text-align:right;">${(it.esi_deduction + it.pt_tds_deduction).toFixed(2)}</td></tr>
            <tr><th>Net Earnings</th><th style="text-align:right;">${it.gross_pay.toFixed(2)}</th><th>Total Deductions</th><th style="text-align:right;">${it.total_deductions.toFixed(2)}</th></tr>
            <tr><th colspan="3" style="text-align:right;">Net Payable Salary</th><th style="text-align:right;">Rs. ${it.net_pay.toFixed(2)}</th></tr>
        </tbody>
    </table>
    <p style="margin-top:34px;text-align:right;"><strong>HR Manager / Principal</strong></p>
    <script>window.onload = () => setTimeout(() => window.print(), 250);<\/script></body></html>`;
    const w = window.open('', '_blank');
    w.document.write(html);
    w.document.close();
};

/* --------------------------------------------------------------------------
   8. FACULTY & STAFF IDENTITY CARD GENERATOR (CODE 128 BARCODE)
   -------------------------------------------------------------------------- */
function getFilteredIdFaculty() {
    if (!isHrOrPrincipal()) {
        return HRIS_STATE.myProfile ? [HRIS_STATE.myProfile] : [];
    }
    const q = String(document.getElementById('fac-id-search')?.value || '').trim().toLowerCase();
    return (HRIS_STATE.staff || []).filter(s => {
        if (!q) return true;
        return String(s.full_name || '').toLowerCase().includes(q)
            || String(s.emp_id || '').toLowerCase().includes(q)
            || String(s.designation || '').toLowerCase().includes(q);
    });
}

window.renderFacultyIdCardsView = function () {
    const tbody = document.getElementById('fac-idcards-tbody');
    const previewBox = document.getElementById('fac-idcard-preview-box');
    const listPanel = document.getElementById('fac-id-list-panel');
    const batchBtn = document.getElementById('fac-batch-print-btn');
    if (!previewBox || !window.RklcIdCard) return;

    const list = getFilteredIdFaculty();
    const barcodeMode = document.getElementById('fac-id-barcode-mode')?.value || 'FULL';
    const validTill = document.getElementById('fac-id-valid-till')?.value || '31/07/2029';

    if (!isHrOrPrincipal()) {
        if (listPanel) listPanel.style.display = 'none';
        if (batchBtn) batchBtn.style.display = 'none';
    } else {
        if (listPanel) listPanel.style.display = 'block';
        if (batchBtn) batchBtn.style.display = 'inline-flex';
    }

    if (!HRIS_PREVIEW_FAC_ID && list.length > 0) {
        HRIS_PREVIEW_FAC_ID = list[0].emp_id;
    }

    if (tbody) {
        tbody.innerHTML = list.length
            ? list.map(s => `
                <tr>
                    <td><input type="checkbox" class="fac-id-chk" value="${escapeHris(s.emp_id)}"></td>
                    <td><strong>${escapeHris(s.emp_id)}</strong></td>
                    <td>${escapeHris(s.full_name)}</td>
                    <td>${escapeHris(s.designation)}</td>
                    <td><button class="btn btn-outline sms-btn-sm" onclick="previewFacultyIdCard('${escapeHris(s.emp_id)}')">Preview</button></td>
                </tr>`).join('')
            : '<tr><td colspan="5" style="text-align:center;padding:20px;color:var(--text-secondary);">No faculty/staff found in Google Drive ledger.</td></tr>';
    }

    const active = list.find(s => String(s.emp_id) === String(HRIS_PREVIEW_FAC_ID)) || list[0];
    previewBox.innerHTML = active
        ? window.RklcIdCard.renderCollegeIdCardHtml({ mode: 'FACULTY', record: active, barcodeMode, customValidTill: validTill })
        : '<div style="padding:24px;color:var(--text-secondary);">No faculty profile available.</div>';
};

window.previewFacultyIdCard = function (empId) {
    HRIS_PREVIEW_FAC_ID = empId;
    renderFacultyIdCardsView();
};

window.toggleSelectAllFacultyIds = function (checked) {
    document.querySelectorAll('.fac-id-chk').forEach(chk => { chk.checked = checked; });
};

window.downloadFacultyIdCardsPdf = async function (mode) {
    if (!window.RklcIdCard) return;
    const barcodeMode = document.getElementById('fac-id-barcode-mode')?.value || 'FULL';
    const validTill = document.getElementById('fac-id-valid-till')?.value || '31/07/2029';
    const sheetType = mode === 'SINGLE' ? 'SINGLE' : (document.getElementById('fac-id-sheet-type')?.value || 'A4');
    const filtered = getFilteredIdFaculty();

    let toExport = [];
    if (mode === 'SINGLE') {
        const active = filtered.find(s => String(s.emp_id) === String(HRIS_PREVIEW_FAC_ID)) || filtered[0];
        if (active) toExport = [active];
    } else {
        const checkedIds = Array.from(document.querySelectorAll('.fac-id-chk:checked')).map(c => String(c.value));
        toExport = checkedIds.length > 0 ? filtered.filter(s => checkedIds.includes(String(s.emp_id))) : filtered;
    }

    if (toExport.length === 0) return showHrisToast('No faculty records selected for PDF download.', 'error');

    showHrisToast('Generating prescribed-size PDF...', 'info');
    try {
        const res = await window.RklcIdCard.downloadIdCardsPdf({
            mode: 'FACULTY',
            records: toExport,
            barcodeMode,
            customValidTill: validTill,
            sheetType
        });
        showHrisToast(`Downloaded ${res.filename} (${res.count} page(s))!`, 'success');
    } catch (err) {
        showHrisToast('PDF export failed: ' + err.message, 'error');
    }
};

window.downloadFacultyIdCardsJpeg = async function (mode) {
    if (!window.RklcIdCard) return;
    const barcodeMode = document.getElementById('fac-id-barcode-mode')?.value || 'FULL';
    const validTill = document.getElementById('fac-id-valid-till')?.value || '31/07/2029';
    const sheetType = mode === 'SINGLE' ? 'SINGLE' : (document.getElementById('fac-id-sheet-type')?.value || 'A4');
    const filtered = getFilteredIdFaculty();

    let toExport = [];
    if (mode === 'SINGLE') {
        const active = filtered.find(s => String(s.emp_id) === String(HRIS_PREVIEW_FAC_ID)) || filtered[0];
        if (active) toExport = [active];
    } else {
        const checkedIds = Array.from(document.querySelectorAll('.fac-id-chk:checked')).map(c => String(c.value));
        toExport = checkedIds.length > 0 ? filtered.filter(s => checkedIds.includes(String(s.emp_id))) : filtered;
    }

    if (toExport.length === 0) return showHrisToast('No faculty records selected for JPEG export.', 'error');

    showHrisToast('Generating 300 DPI JPEG...', 'info');
    try {
        const res = await window.RklcIdCard.downloadIdCardsJpeg({
            mode: 'FACULTY',
            records: toExport,
            barcodeMode,
            customValidTill: validTill,
            sheetType
        });
        showHrisToast(`Downloaded ${res.count} high-resolution 300 DPI JPEG file(s)!`, 'success');
    } catch (err) {
        showHrisToast('JPEG export failed: ' + err.message, 'error');
    }
};

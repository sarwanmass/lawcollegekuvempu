/**
 * ============================================================================
 * RKLC CLOUD STUDENT MANAGEMENT SYSTEM — CORE LOGIC
 * Cloud Auth, Strict Role Locks (Admin vs Principal), UniFee Tick Engine,
 * KSLU Application Form & Google Drive Uploads
 * ============================================================================
 */

const SMS_STORAGE_KEYS = {
    GAS_URL: 'rklc_sms_gas_url',
    SESSION: 'rklc_sms_cloud_session',
    THEME: 'theme'
};

const SMS_STATE = {
    previewMode: false,
    session: null,
    driveInfo: null,
    students: [],
    deletedStudents: [],
    challans: [],
    settings: {},
    users: [],
    auditLog: [],
    enquiries: [],
    pendingPhotoUpload: null,
    pendingDocUploads: [],
    uniFeeState: []
};

const ACAD_ROW_TEMPLATES = [
    { sl: '01', label: '10th / Matriculation' },
    { sl: '02', label: 'II PUC / +2 / Intermediate' },
    { sl: '*03', label: 'Graduation (Specify Degree)' },
    { sl: '', label: 'First Year (I sem)' },
    { sl: '', label: 'First Year (II sem)' },
    { sl: '', label: 'Second Year (III sem)' },
    { sl: '', label: 'Second Year (IV sem)' },
    { sl: '', label: 'Third Year (V sem)' },
    { sl: '', label: 'Third Year (VI sem)' },
    { sl: '', label: 'Fourth Year (VII sem)' },
    { sl: '', label: 'Fourth Year (VIII sem)' }
];

/* --------------------------------------------------------------------------
   1. INITIALIZATION & THEME
   -------------------------------------------------------------------------- */
document.addEventListener('DOMContentLoaded', () => {
    initSmsTheme();
    buildAcademicRowsTable();
    initUniFeeState();
    renderUniFeeChecklist();
    updateCloudStatusUI();
    restoreCloudSessionIfPresent();
});

function initSmsTheme() {
    const saved = localStorage.getItem(SMS_STORAGE_KEYS.THEME) || 'dark';
    document.documentElement.setAttribute('data-theme', saved);
    updateThemeBtnIcon(saved);
}

window.toggleSmsTheme = function () {
    const cur = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(SMS_STORAGE_KEYS.THEME, next);
    updateThemeBtnIcon(next);
};

function updateThemeBtnIcon(theme) {
    const icon = document.querySelector('#sms-theme-btn i');
    if (icon) icon.className = theme === 'light' ? 'fas fa-sun' : 'fas fa-moon';
}

window.togglePasswordVisibility = function (inputId) {
    const el = document.getElementById(inputId);
    if (!el) return;
    el.type = el.type === 'password' ? 'text' : 'password';
};

/* --------------------------------------------------------------------------
   2. GOOGLE DRIVE CLOUD URL & API CLIENT
   -------------------------------------------------------------------------- */
function getGasUrl() {
    const override = localStorage.getItem(SMS_STORAGE_KEYS.GAS_URL);
    if (override && override.trim()) return override.trim();
    return (window.RKLC_SMS_CONFIG && window.RKLC_SMS_CONFIG.GAS_WEB_APP_URL)
        ? window.RKLC_SMS_CONFIG.GAS_WEB_APP_URL.trim()
        : '';
}

function updateCloudStatusUI() {
    const url = getGasUrl();
    const pill = document.getElementById('cloud-status-pill');
    const previewWrap = document.getElementById('preview-mode-wrap');

    if (SMS_STATE.previewMode) {
        pill.className = 'sms-cloud-pill disconnected';
        pill.innerHTML = '<i class="fas fa-flask"></i> <span>UI Preview Mode (Not Saved to Drive)</span>';
        return;
    }

    if (url) {
        pill.className = 'sms-cloud-pill connected';
        pill.innerHTML = '<i class="fas fa-cloud"></i> <span>Google Drive Cloud Linked</span>';
        if (previewWrap) previewWrap.style.display = 'none';
    } else {
        pill.className = 'sms-cloud-pill disconnected';
        pill.innerHTML = '<i class="fas fa-cloud-exclamation"></i> <span>Drive URL Setup Needed</span>';
        if (previewWrap) previewWrap.style.display = 'block';
    }
}

async function callCloudApi(action, payload = {}) {
    const url = getGasUrl();
    if (!url) {
        throw new Error('Google Drive Web App URL is not configured yet.');
    }
    const token = SMS_STATE.session ? SMS_STATE.session.token : '';
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, token, payload })
    });
    const text = await response.text();
    let data;
    try {
        data = JSON.parse(text);
    } catch (_) {
        throw new Error('Invalid response from Google Apps Script. Ensure Web App is deployed with "Anyone" access.');
    }
    if (!data.ok) {
        if (data.code === 'UNAUTHORIZED') {
            clearSessionAndShowLogin();
        }
        throw new Error(data.error || 'Cloud operation failed.');
    }
    return data;
}

window.openCloudSetupModal = function () {
    document.getElementById('setup-gas-url').value = getGasUrl();
    document.getElementById('setup-test-result').innerHTML = '';
    document.getElementById('cloud-setup-modal').classList.add('open');
};

window.closeCloudSetupModal = function () {
    document.getElementById('cloud-setup-modal').classList.remove('open');
};

window.testAndSaveCloudUrl = async function () {
    const urlInput = document.getElementById('setup-gas-url').value.trim();
    const resEl = document.getElementById('setup-test-result');
    if (!urlInput || !urlInput.startsWith('https://script.google.com/')) {
        resEl.innerHTML = '<span style="color:#ef4444;">Please enter a valid https://script.google.com/macros/s/.../exec URL.</span>';
        return;
    }
    resEl.innerHTML = '<span style="color:#38bdf8;"><i class="fas fa-spinner fa-spin"></i> Testing Google Drive connection...</span>';
    try {
        const resp = await fetch(urlInput, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action: 'ping', payload: {} })
        });
        const data = await resp.json();
        if (!data.ok) throw new Error(data.error || 'Ping failed');
        localStorage.setItem(SMS_STORAGE_KEYS.GAS_URL, urlInput);
        updateCloudStatusUI();
        resEl.innerHTML = `<span style="color:#10b981;"><i class="fas fa-circle-check"></i> Connected to Google Drive folder <strong>${escapeHtml(data.driveFolderName || 'RKLC_Student_Management_Cloud')}</strong>!</span>`;
        showToast('Google Drive Cloud connected!', 'success');
    } catch (err) {
        resEl.innerHTML = `<span style="color:#ef4444;"><i class="fas fa-circle-exclamation"></i> Connection failed: ${escapeHtml(err.message)}</span>`;
    }
};

window.clearSavedCloudUrl = function () {
    localStorage.removeItem(SMS_STORAGE_KEYS.GAS_URL);
    document.getElementById('setup-gas-url').value = getGasUrl();
    updateCloudStatusUI();
    document.getElementById('setup-test-result').innerHTML = '<span style="color:#f59e0b;">Reset to sms-config.js default URL.</span>';
};

/* --------------------------------------------------------------------------
   3. AUTHENTICATION & ROLE GOVERNANCE (ADMIN vs PRINCIPAL)
   -------------------------------------------------------------------------- */
function isPrincipal() {
    return Boolean(SMS_STATE.session && SMS_STATE.session.role === 'PRINCIPAL');
}

function restoreCloudSessionIfPresent() {
    const raw = sessionStorage.getItem(SMS_STORAGE_KEYS.SESSION);
    if (!raw) return;
    try {
        const sess = JSON.parse(raw);
        if (sess && sess.token && getGasUrl()) {
            SMS_STATE.session = sess;
            syncFromCloud();
        }
    } catch (_) {
        sessionStorage.removeItem(SMS_STORAGE_KEYS.SESSION);
    }
}

window.handleSmsLogin = async function (event) {
    event.preventDefault();
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;
    const errBox = document.getElementById('login-error-box');
    const btn = document.getElementById('login-submit-btn');

    errBox.style.display = 'none';

    if (!getGasUrl()) {
        errBox.textContent = 'Google Drive Web App URL is not connected yet. Click "Connect / Configure Google Drive Cloud URL" below.';
        errBox.style.display = 'block';
        return;
    }

    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Authenticating with Google Drive...';

    try {
        const res = await callCloudApi('login', { username, password });
        SMS_STATE.previewMode = false;
        SMS_STATE.session = res.session;
        SMS_STATE.driveInfo = res.driveInfo || null;
        sessionStorage.setItem(SMS_STORAGE_KEYS.SESSION, JSON.stringify(res.session));
        await syncFromCloud();
        showToast(`Signed in as ${res.session.role}`, 'success');
    } catch (err) {
        errBox.textContent = err.message;
        errBox.style.display = 'block';
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-cloud-arrow-up" style="margin-right:6px;"></i> Sign In to Cloud Portal';
    }
};

window.enterPreviewMode = function (role) {
    SMS_STATE.previewMode = true;
    SMS_STATE.session = {
        token: 'PREVIEW',
        username: role === 'PRINCIPAL' ? 'principal (preview)' : 'admin (preview)',
        fullName: role === 'PRINCIPAL' ? 'Principal Preview' : 'Admin Preview',
        role: role
    };
    SMS_STATE.settings = {
        college_profile: Object.assign({}, window.RKLC_SMS_CONFIG.DEFAULT_COLLEGE_PROFILE)
    };
    SMS_STATE.students = [];
    SMS_STATE.deletedStudents = [];
    SMS_STATE.challans = [];
    SMS_STATE.enquiries = JSON.parse(localStorage.getItem('admissions_enquiries') || '[]');
    SMS_STATE.users = [
        { username: 'principal', full_name: 'Principal (Preview)', role: 'PRINCIPAL', status: 'ACTIVE', last_login: '' },
        { username: 'admin', full_name: 'Admin Desk (Preview)', role: 'ADMIN', status: 'ACTIVE', last_login: '' }
    ];
    SMS_STATE.auditLog = [];
    enterAuthenticatedWorkspace();
    showToast(`UI Preview opened as ${role} (not saved to Google Drive)`, 'info');
};

window.syncFromCloud = async function () {
    if (SMS_STATE.previewMode) {
        refreshAllViews();
        return;
    }
    try {
        const data = await callCloudApi('getBootstrapData', {});
        SMS_STATE.driveInfo = data.driveInfo || null;
        SMS_STATE.students = (data.students || []).map(hydrateStudentRecord);
        SMS_STATE.deletedStudents = (data.deletedStudents || []).map(hydrateStudentRecord);
        SMS_STATE.challans = data.challans || [];
        SMS_STATE.settings = data.settings || {};
        SMS_STATE.users = data.users || [];
        SMS_STATE.auditLog = data.auditLog || [];

        // Merge cloud enquiries with any local website enquiries
        const localEnq = JSON.parse(localStorage.getItem('admissions_enquiries') || '[]');
        SMS_STATE.enquiries = (data.enquiries && data.enquiries.length) ? data.enquiries : localEnq;

        enterAuthenticatedWorkspace();
    } catch (err) {
        showToast('Cloud sync failed: ' + err.message, 'error');
    }
};

function enterAuthenticatedWorkspace() {
    document.getElementById('sms-login-screen').style.display = 'none';
    document.getElementById('sms-dashboard-shell').style.display = 'grid';

    const roleBadge = document.getElementById('active-role-badge');
    const roleText = document.getElementById('active-role-text');
    const logoutBtn = document.getElementById('sms-logout-btn');
    const syncBtn = document.getElementById('sync-cloud-btn');
    const driveLink = document.getElementById('drive-folder-link');
    const principalNav = document.getElementById('principal-nav-group');
    const adminOverviewBanner = document.getElementById('admin-lock-overview-banner');
    const adminImmutableWarn = document.getElementById('admin-immutable-warning');
    const snapBtn = document.getElementById('btn-drive-snapshot');

    roleBadge.style.display = 'inline-flex';
    logoutBtn.style.display = 'inline-flex';
    syncBtn.style.display = 'inline-flex';

    if (SMS_STATE.driveInfo && SMS_STATE.driveInfo.rootFolderUrl) {
        driveLink.href = SMS_STATE.driveInfo.rootFolderUrl;
        driveLink.style.display = 'inline-flex';
    } else {
        driveLink.style.display = 'none';
    }

    if (isPrincipal()) {
        roleBadge.className = 'sms-role-badge principal';
        roleText.textContent = `PRINCIPAL (${SMS_STATE.session.username})`;
        principalNav.style.display = 'block';
        adminOverviewBanner.style.display = 'none';
        adminImmutableWarn.style.display = 'none';
        snapBtn.style.display = 'inline-flex';
    } else {
        roleBadge.className = 'sms-role-badge admin';
        roleText.textContent = `ADMIN ENTRY-ONLY (${SMS_STATE.session.username})`;
        principalNav.style.display = 'none';
        adminOverviewBanner.style.display = 'flex';
        adminImmutableWarn.style.display = 'flex';
        snapBtn.style.display = 'none';
    }

    updateCloudStatusUI();
    applyCollegeProfileDefaultsToForms();
    refreshAllViews();
}

window.logoutSms = async function () {
    if (!confirm('Sign out of the College Management System?')) return;
    if (!SMS_STATE.previewMode && SMS_STATE.session && getGasUrl()) {
        try { await callCloudApi('logout', {}); } catch (_) {}
    }
    clearSessionAndShowLogin();
};

function clearSessionAndShowLogin() {
    SMS_STATE.session = null;
    SMS_STATE.previewMode = false;
    sessionStorage.removeItem(SMS_STORAGE_KEYS.SESSION);
    document.getElementById('sms-dashboard-shell').style.display = 'none';
    document.getElementById('sms-login-screen').style.display = 'flex';
    document.getElementById('active-role-badge').style.display = 'none';
    document.getElementById('sms-logout-btn').style.display = 'none';
    document.getElementById('sync-cloud-btn').style.display = 'none';
    document.getElementById('drive-folder-link').style.display = 'none';
    document.getElementById('login-password').value = '';
    updateCloudStatusUI();
}

window.switchSmsView = function (viewId, btnEl) {
    // Guard Principal-only views
    const principalViews = ['view-settings', 'view-users', 'view-audit', 'view-trash'];
    if (principalViews.includes(viewId) && !isPrincipal()) {
        showToast('Access Denied: Principal privileges required.', 'error');
        return;
    }

    document.querySelectorAll('.sms-view').forEach(v => v.classList.remove('active'));
    const target = document.getElementById(viewId);
    if (target) target.classList.add('active');

    document.querySelectorAll('.sms-nav-btn').forEach(b => b.classList.remove('active'));
    const navBtn = btnEl || document.querySelector(`.sms-nav-btn[data-view="${viewId}"]`);
    if (navBtn) navBtn.classList.add('active');

    if (viewId === 'view-student-idcards') renderStudentIdCardsView();
    if (viewId === 'view-proforma1') renderProforma1();
    if (viewId === 'view-proforma2') renderProforma2();
    if (viewId === 'view-proforma3') renderProforma3();
    if (viewId === 'view-proforma4') renderProforma4();
};

/* --------------------------------------------------------------------------
   4. COLLEGE SETTINGS & FEE CIRCULAR CONFIGURATION
   -------------------------------------------------------------------------- */
function getCollegeProfile() {
    const saved = SMS_STATE.settings && SMS_STATE.settings.college_profile;
    return Object.assign({}, window.RKLC_SMS_CONFIG.DEFAULT_COLLEGE_PROFILE, saved || {});
}

function getEffectiveFeeCircular() {
    const defaults = window.RKLC_SMS_CONFIG.KSLU_FEE_CIRCULAR_ITEMS;
    const overrides = (SMS_STATE.settings && SMS_STATE.settings.fee_circular_config) || {};
    return defaults.map(item => {
        const ov = overrides[item.key];
        return ov ? Object.assign({}, item, { gmAmount: Number(ov.gmAmount), scStKaAmount: Number(ov.scStKaAmount) }) : Object.assign({}, item);
    });
}

function applyCollegeProfileDefaultsToForms() {
    const p = getCollegeProfile();
    if (!document.getElementById('stu-edit-id').value) {
        document.getElementById('stu-academic-year').value = p.academic_year || '2026-27';
        document.getElementById('stu-college-code').value = p.college_code || 'RKLC';
        document.getElementById('stu-programme-code').value = p.programme_code || 'LLB-3Y';
    }
    ['p1-acad-year', 'p2-acad-year', 'p3-acad-year'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = p.academic_year || '2026-27';
    });
    const ovSub = document.getElementById('overview-subtitle');
    if (ovSub) ovSub.textContent = `Academic Year ${p.academic_year} • Affiliation: ${p.affiliation_no}`;
}

/* --------------------------------------------------------------------------
   5. UNIFEE TICK-ONLY CALCULATOR ("ONLY TICK FEE GET INTO CONSIDER")
   -------------------------------------------------------------------------- */
function initUniFeeState() {
    const circular = getEffectiveFeeCircular();
    SMS_STATE.uniFeeState = circular.map(item => ({
        key: item.key,
        circularSl: item.circularSl,
        label: item.label,
        note: item.note,
        proforma1Key: item.proforma1Key,
        ticked: false,
        amount: item.gmAmount
    }));
}

window.autoTickUniFeeByProfile = function () {
    const year = String(document.getElementById('stu-study-year').value || '1');
    const isFirstYear = year === '1';
    const domicile = document.getElementById('stu-domicile').value;
    const category = document.getElementById('stu-category').value;
    const incomeSlab = document.getElementById('stu-income-slab').value;
    const fineType = document.getElementById('stu-fine-type').value;
    const admType = document.getElementById('stu-admission-type').value;
    const eligType = document.getElementById('stu-elig-board-type').value;

    const isKaScStConcession =
        domicile === 'KARNATAKA' &&
        ['SC-A', 'SC-B', 'SC-C', 'ST'].includes(category) &&
        incomeSlab !== 'ABOVE_10L';

    const isSportsExempt =
        domicile === 'KARNATAKA' &&
        ['SC-A', 'SC-B', 'SC-C', 'ST'].includes(category) &&
        incomeSlab === 'BELOW_2.5L';

    const circular = getEffectiveFeeCircular();

    SMS_STATE.uniFeeState = circular.map(item => {
        let amount = isKaScStConcession ? Number(item.scStKaAmount) : Number(item.gmAmount);
        let ticked = false;

        switch (item.key) {
            case 'reg_fee':
                ticked = isFirstYear;
                break;
            case 'adm_fee':
            case 'sports_dev_fee':
            case 'college_dev_fee':
            case 'swf_fee':
            case 'ucg_fee':
            case 'saf_fee':
            case 'tdwf_fee':
            case 'youth_fest_fee':
            case 'moot_court_fee':
            case 'knowledge_net_fee':
                ticked = true;
                break;
            case 'sports_fee':
                ticked = !isSportsExempt;
                if (isSportsExempt) amount = 0;
                break;
            case 'special_fee_non_ka':
                ticked = isFirstYear && domicile === 'NON_KARNATAKA';
                break;
            case 'special_fee_foreign':
                ticked = isFirstYear && domicile === 'FOREIGN';
                break;
            case 'elig_karnataka':
                ticked = isFirstYear && eligType === 'KARNATAKA';
                break;
            case 'elig_non_karnataka':
                ticked = isFirstYear && eligType === 'NON_KARNATAKA';
                break;
            case 'elig_foreign':
                ticked = isFirstYear && eligType === 'FOREIGN';
                break;
            case 'penal_fee':
                ticked = fineType === 'WITH_FINE' || fineType === 'SPECIAL_FINE';
                break;
            case 'transfer_fee':
                ticked = admType === 'TRANSFER';
                break;
            default:
                ticked = false;
        }

        return {
            key: item.key,
            circularSl: item.circularSl,
            label: item.label,
            note: item.note,
            proforma1Key: item.proforma1Key,
            ticked,
            amount
        };
    });

    renderUniFeeChecklist();
};

function renderUniFeeChecklist() {
    const tbody = document.getElementById('unifee-checklist-tbody');
    if (!tbody) return;

    tbody.innerHTML = SMS_STATE.uniFeeState.map((row, idx) => `
        <tr class="${row.ticked ? '' : 'unifee-row-unticked'}">
            <td>
                <input type="checkbox" class="unifee-checkbox" ${row.ticked ? 'checked' : ''} onchange="toggleUniFeeRow(${idx}, this.checked)">
            </td>
            <td><strong>${escapeHtml(row.circularSl)}</strong></td>
            <td><strong>${escapeHtml(row.label)}</strong></td>
            <td style="font-size:0.78rem;color:var(--text-secondary);">${escapeHtml(row.note)}</td>
            <td style="font-size:0.76rem;">
                ${row.proforma1Key ? `<span class="badge badge-info">${escapeHtml(row.proforma1Key)}</span>` : '<span style="color:var(--text-secondary);">Extra UniFee</span>'}
            </td>
            <td style="text-align:right;">
                <input type="number" min="0" step="1" class="unifee-amount-input" value="${Number(row.amount || 0)}" ${row.ticked ? '' : 'disabled'} oninput="updateUniFeeAmount(${idx}, this.value)">
            </td>
        </tr>
    `).join('');

    recalcUniFeeTotals();
}

window.toggleUniFeeRow = function (idx, checked) {
    if (!SMS_STATE.uniFeeState[idx]) return;
    SMS_STATE.uniFeeState[idx].ticked = checked;
    if (checked && Number(SMS_STATE.uniFeeState[idx].amount) === 0) {
        const orig = getEffectiveFeeCircular().find(c => c.key === SMS_STATE.uniFeeState[idx].key);
        if (orig && !orig.exemptScStBelow25) {
            SMS_STATE.uniFeeState[idx].amount = orig.gmAmount;
        }
    }
    renderUniFeeChecklist();
};

window.updateUniFeeAmount = function (idx, val) {
    if (!SMS_STATE.uniFeeState[idx]) return;
    SMS_STATE.uniFeeState[idx].amount = Math.max(0, Number(val || 0));
    recalcUniFeeTotals();
};

function recalcUniFeeTotals() {
    let proforma1Total = 0;
    let extraTotal = 0;
    const p1Breakdown = {};

    (window.RKLC_SMS_CONFIG.PROFORMA1_FEE_COLUMNS || []).forEach(c => {
        p1Breakdown[c.key] = 0;
    });

    // ONLY ticked items are considered!
    SMS_STATE.uniFeeState.forEach(item => {
        if (!item.ticked) return;
        const amt = Number(item.amount || 0);
        if (item.proforma1Key) {
            proforma1Total += amt;
            p1Breakdown[item.proforma1Key] = (p1Breakdown[item.proforma1Key] || 0) + amt;
        } else {
            extraTotal += amt;
        }
    });

    const grandTotal = proforma1Total + extraTotal;
    document.getElementById('unifee-proforma1-total-display').textContent = formatInr(proforma1Total);
    document.getElementById('unifee-extra-total-display').textContent = formatInr(extraTotal);
    document.getElementById('unifee-grand-total-display').textContent = formatInr(grandTotal);

    return { proforma1Total, extraTotal, grandTotal, p1Breakdown };
}

/* --------------------------------------------------------------------------
   6. ADMISSION FORM HELPERS, PHOTO COMPRESSION & DRIVE SUBMISSION
   -------------------------------------------------------------------------- */
function buildAcademicRowsTable(existingRows) {
    const tbody = document.getElementById('acad-rows-tbody');
    if (!tbody) return;
    const rows = existingRows && existingRows.length ? existingRows : ACAD_ROW_TEMPLATES.map(t => ({
        sl: t.sl, qualification: t.label, board: '', year: '', obtained: '', max: '', pct: ''
    }));
    tbody.innerHTML = rows.map((r, i) => `
        <tr ${i === 2 ? 'style="background:rgba(14,165,233,0.12);font-weight:700;"' : ''}>
            <td style="text-align:center;">${escapeHtml(r.sl)}</td>
            <td><input type="text" class="acad-qual" value="${escapeHtml(r.qualification)}" oninput="syncQualifyingFromAcadTable()"></td>
            <td><input type="text" class="acad-board" value="${escapeHtml(r.board || '')}" placeholder="Board / University" oninput="syncQualifyingFromAcadTable()"></td>
            <td><input type="text" class="acad-year" value="${escapeHtml(r.year || '')}" placeholder="YYYY" oninput="syncQualifyingFromAcadTable()"></td>
            <td><input type="number" step="0.01" class="acad-obt" value="${escapeHtml(String(r.obtained || ''))}" oninput="recalcAcadRow(${i})"></td>
            <td><input type="number" step="0.01" class="acad-max" value="${escapeHtml(String(r.max || ''))}" oninput="recalcAcadRow(${i})"></td>
            <td><input type="text" class="acad-pct" value="${escapeHtml(String(r.pct || ''))}" readonly></td>
        </tr>
    `).join('');
    syncQualifyingFromAcadTable();
}

window.recalcAcadRow = function (idx) {
    const allRows = document.querySelectorAll('#acad-rows-tbody tr');
    const tr = allRows[idx];
    if (!tr) return;
    const obt = parseFloat(tr.querySelector('.acad-obt').value);
    const max = parseFloat(tr.querySelector('.acad-max').value);
    const pctEl = tr.querySelector('.acad-pct');
    pctEl.value = (max > 0 && !isNaN(obt)) ? ((obt / max) * 100).toFixed(2) : '';

    // If any semester row (index >= 3) changed, auto-sum semesters into Graduation (*03, index 2)
    if (idx >= 3 && allRows[2]) {
        let semObtTotal = 0;
        let semMaxTotal = 0;
        let hasSemMarks = false;
        let firstSemBoard = '';
        let lastSemYear = '';

        for (let i = 3; i < allRows.length; i++) {
            const r = allRows[i];
            const sObt = parseFloat(r.querySelector('.acad-obt').value);
            const sMax = parseFloat(r.querySelector('.acad-max').value);
            const sBoard = r.querySelector('.acad-board').value.trim();
            const sYear = r.querySelector('.acad-year').value.trim();
            if (!isNaN(sObt) || !isNaN(sMax)) {
                hasSemMarks = true;
                semObtTotal += isNaN(sObt) ? 0 : sObt;
                semMaxTotal += isNaN(sMax) ? 0 : sMax;
            }
            if (sBoard && !firstSemBoard) firstSemBoard = sBoard;
            if (sYear) lastSemYear = sYear;
        }

        const gradRow = allRows[2];
        if (hasSemMarks) {
            gradRow.querySelector('.acad-obt').value = semObtTotal ? Number(semObtTotal.toFixed(2)) : '';
            gradRow.querySelector('.acad-max').value = semMaxTotal ? Number(semMaxTotal.toFixed(2)) : '';
            gradRow.querySelector('.acad-pct').value = semMaxTotal > 0 ? ((semObtTotal / semMaxTotal) * 100).toFixed(2) : '';
            if (firstSemBoard && !gradRow.querySelector('.acad-board').value.trim()) {
                gradRow.querySelector('.acad-board').value = firstSemBoard;
            }
            if (lastSemYear && !gradRow.querySelector('.acad-year').value.trim()) {
                gradRow.querySelector('.acad-year').value = lastSemYear;
            }
        }
    }

    syncQualifyingFromAcadTable();
};

function readAcademicRowsTable() {
    const rows = [];
    document.querySelectorAll('#acad-rows-tbody tr').forEach((tr, i) => {
        rows.push({
            sl: ACAD_ROW_TEMPLATES[i] ? ACAD_ROW_TEMPLATES[i].sl : '',
            qualification: tr.querySelector('.acad-qual').value.trim(),
            board: tr.querySelector('.acad-board').value.trim(),
            year: tr.querySelector('.acad-year').value.trim(),
            obtained: tr.querySelector('.acad-obt').value.trim(),
            max: tr.querySelector('.acad-max').value.trim(),
            pct: tr.querySelector('.acad-pct').value.trim()
        });
    });
    return rows;
}

window.syncQualifyingFromAcadTable = function () {
    const rows = readAcademicRowsTable();
    const courseEl = document.getElementById('stu-course');
    const isFiveYear = courseEl && String(courseEl.value || '').startsWith('5-Year');
    // 5-Year LL.B qualifies on II PUC (row index 1); 3-Year LL.B qualifies on Graduation (row index 2)
    const targetRow = rows[isFiveYear ? 1 : 2] || rows[2] || rows[1] || {};
    const summaryEl = document.getElementById('qualifying-summary-values');
    const boxExam = document.getElementById('qual-box-exam');
    const boxObt = document.getElementById('qual-box-obt');
    const boxMax = document.getElementById('qual-box-max');
    const boxPct = document.getElementById('qual-box-pct');

    const qualData = {
        qualifying_exam_name: targetRow.qualification || '',
        qualifying_board_university: targetRow.board || '',
        qualifying_marks_obtained: targetRow.obtained || '',
        qualifying_marks_max: targetRow.max || '',
        qualifying_percentage: targetRow.pct || ''
    };
    SMS_STATE.computedQualifying = qualData;

    if (boxExam) boxExam.textContent = `${qualData.qualifying_exam_name || '—'}${qualData.qualifying_board_university ? ' (' + qualData.qualifying_board_university + ')' : ''}`;
    if (boxObt) boxObt.textContent = qualData.qualifying_marks_obtained || '0';
    if (boxMax) boxMax.textContent = qualData.qualifying_marks_max || '0';
    if (boxPct) boxPct.textContent = qualData.qualifying_percentage ? `${qualData.qualifying_percentage}%` : '0%';

    if (summaryEl) {
        if (qualData.qualifying_marks_obtained || qualData.qualifying_marks_max || qualData.qualifying_percentage) {
            summaryEl.textContent = `${qualData.qualifying_exam_name} | ${qualData.qualifying_board_university || 'University/Board'} | ${qualData.qualifying_marks_obtained || 0} / ${qualData.qualifying_marks_max || 0} (${qualData.qualifying_percentage || 0}%)`;
        } else {
            summaryEl.textContent = isFiveYear
                ? 'Auto-linked to Row 02 (II PUC / +2)'
                : 'Auto-linked to Row *03 (Graduation / Sem I–VIII)';
        }
    }
    return qualData;
};

window.onStudyYearOrTypeChanged = function () {
    const yr = document.getElementById('stu-study-year').value;
    const admTypeSel = document.getElementById('stu-admission-type');
    if (yr === '1' && admTypeSel.value === 'SUBSEQUENT') {
        admTypeSel.value = 'FRESH';
    } else if (yr !== '1' && admTypeSel.value === 'FRESH') {
        admTypeSel.value = 'SUBSEQUENT';
    }
    const showSub = yr !== '1' || admTypeSel.value === 'SUBSEQUENT' || admTypeSel.value === 'TRANSFER';
    document.getElementById('subsequent-year-fields').style.display = showSub ? 'block' : 'none';
    autoTickUniFeeByProfile();
};

window.onDomicileChanged = function () {
    const dom = document.getElementById('stu-domicile').value;
    document.getElementById('foreign-student-fields').style.display = dom === 'FOREIGN' ? 'block' : 'none';
    if (dom === 'KARNATAKA') {
        document.getElementById('stu-state').value = 'Karnataka';
        document.getElementById('stu-nationality').value = 'Indian';
    } else if (dom === 'NON_KARNATAKA') {
        if (document.getElementById('stu-state').value === 'Karnataka') document.getElementById('stu-state').value = '';
        document.getElementById('stu-nationality').value = 'Indian';
    } else {
        document.getElementById('stu-nationality').value = '';
    }
    autoTickUniFeeByProfile();
};

window.onFeeDriversChanged = function () {
    autoTickUniFeeByProfile();
    syncQualifyingFromAcadTable();
};

window.copyPresentToPermanent = function () {
    if (!document.getElementById('same-as-present').checked) return;
    document.getElementById('perm-line').value = document.getElementById('pres-line').value;
    document.getElementById('perm-city').value = document.getElementById('pres-city').value;
    document.getElementById('perm-district').value = document.getElementById('pres-district').value;
    document.getElementById('perm-state').value = document.getElementById('pres-state').value;
    document.getElementById('perm-pin').value = document.getElementById('pres-pin').value;
};

window.handlePhotoSelect = function (event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            const maxW = 420;
            const scale = Math.min(1, maxW / img.width);
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
            SMS_STATE.pendingPhotoUpload = {
                mimeType: 'image/jpeg',
                base64: dataUrl.split(',')[1],
                dataUrl
            };
            document.getElementById('stu-photo-preview').innerHTML = `<img src="${dataUrl}" alt="Photo">`;
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
};

window.handleDocsSelect = async function (event) {
    const files = Array.from(event.target.files || []);
    SMS_STATE.pendingDocUploads = [];
    const statusEl = document.getElementById('stu-docs-queued');
    if (!files.length) {
        statusEl.textContent = '';
        return;
    }
    for (const f of files) {
        if (f.size > 8 * 1024 * 1024) {
            showToast(`File "${f.name}" exceeds 8 MB limit.`, 'error');
            continue;
        }
        const b64 = await readFileAsBase64(f);
        SMS_STATE.pendingDocUploads.push({
            label: f.name,
            fileName: f.name,
            mimeType: f.type || 'application/pdf',
            base64: b64
        });
    }
    statusEl.textContent = `${SMS_STATE.pendingDocUploads.length} file(s) ready to upload to Google Drive: ${SMS_STATE.pendingDocUploads.map(d => d.fileName).join(', ')}`;
};

function readFileAsBase64(file) {
    return new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result).split(',')[1]);
        r.onerror = reject;
        r.readAsDataURL(file);
    });
}

window.submitStudentForm = async function (event) {
    event.preventDefault();
    const editId = document.getElementById('stu-edit-id').value.trim();

    if (editId && !isPrincipal()) {
        showToast('Access Denied: Admin accounts cannot edit entered records.', 'error');
        return;
    }

    const editReason = document.getElementById('stu-edit-reason').value.trim();
    if (editId && !editReason) {
        showToast('Principal edit requires a reason for the Audit Log.', 'error');
        document.getElementById('stu-edit-reason').focus();
        return;
    }

    const dobRaw = document.getElementById('stu-dob').value.trim();
    if (!isValidDmyDate(dobRaw)) {
        showToast('Please enter a valid Date of Birth in DD/MM/YYYY format.', 'error');
        document.getElementById('stu-dob').focus();
        return;
    }

    const totals = recalcUniFeeTotals();
    const qualSummary = syncQualifyingFromAcadTable();
    const profile = getCollegeProfile();

    const studentObj = {
        id: editId || undefined,
        academic_year: document.getElementById('stu-academic-year').value.trim(),
        application_no: document.getElementById('stu-app-no').value.trim(),
        college_name: profile.college_name,
        college_code: document.getElementById('stu-college-code').value.trim(),
        programme_code: document.getElementById('stu-programme-code').value.trim(),
        course: document.getElementById('stu-course').value,
        study_year: document.getElementById('stu-study-year').value,
        admission_type: document.getElementById('stu-admission-type').value,
        fine_type: document.getElementById('stu-fine-type').value,
        admission_reg_no: document.getElementById('stu-reg-no').value.trim(),
        candidate_name: document.getElementById('stu-name').value.trim().toUpperCase(),
        father_name: document.getElementById('stu-father').value.trim(),
        mother_name: document.getElementById('stu-mother').value.trim(),
        dob: formatDateDMY(dobRaw),
        gender: document.getElementById('stu-gender').value,
        domicile_type: document.getElementById('stu-domicile').value,
        belongs_to_state: document.getElementById('stu-state').value.trim(),
        nationality: document.getElementById('stu-nationality').value.trim(),
        foreign_country: document.getElementById('stu-foreign-country').value.trim(),
        foreign_passport_no: document.getElementById('stu-foreign-passport').value.trim(),
        foreign_passport_date: formatDateDMY(document.getElementById('stu-foreign-passport-date').value),
        foreign_visa_valid_upto: formatDateDMY(document.getElementById('stu-foreign-visa').value),
        foreign_email: document.getElementById('stu-foreign-email').value.trim(),
        religion: document.getElementById('stu-religion').value.trim(),
        caste: '',
        sub_caste: '',
        category: document.getElementById('stu-category').value,
        income_slab: document.getElementById('stu-income-slab').value,
        is_minority: document.getElementById('stu-minority').value,
        marital_status: document.getElementById('stu-marital').value,
        is_employed: document.getElementById('stu-employed').value,
        noc_enclosed: document.getElementById('stu-noc').value,
        is_divyangjan: document.getElementById('stu-divyangjan').value,
        pwd_cert_details: document.getElementById('stu-pwd-details').value.trim(),
        eligibility_cert_no: document.getElementById('stu-elig-no').value.trim(),
        eligibility_cert_date: formatDateDMY(document.getElementById('stu-elig-date').value),
        qualifying_exam_name: qualSummary.qualifying_exam_name,
        qualifying_board_university: qualSummary.qualifying_board_university,
        qualifying_marks_obtained: qualSummary.qualifying_marks_obtained,
        qualifying_marks_max: qualSummary.qualifying_marks_max,
        qualifying_percentage: qualSummary.qualifying_percentage,
        academic_details: readAcademicRowsTable(),
        prev_sem_odd_passed: document.getElementById('stu-sem-odd').value.trim(),
        prev_sem_even_passed: document.getElementById('stu-sem-even').value.trim(),
        promotional_eligibility: document.getElementById('stu-promo-elig').value,
        transfer_kslu_perm_no_date: document.getElementById('stu-transfer-perm').value.trim(),
        present_address: {
            line: document.getElementById('pres-line').value.trim(),
            city: document.getElementById('pres-city').value.trim(),
            district: document.getElementById('pres-district').value.trim(),
            state: document.getElementById('pres-state').value.trim(),
            pin: document.getElementById('pres-pin').value.trim()
        },
        permanent_address: {
            line: document.getElementById('perm-line').value.trim(),
            city: document.getElementById('perm-city').value.trim(),
            district: document.getElementById('perm-district').value.trim(),
            state: document.getElementById('perm-state').value.trim(),
            pin: document.getElementById('perm-pin').value.trim()
        },
        mobile: document.getElementById('stu-mobile').value.trim(),
        email: document.getElementById('stu-email').value.trim(),
        unifee_items: SMS_STATE.uniFeeState.filter(i => i.ticked),
        unifee_proforma1_breakdown: totals.p1Breakdown,
        unifee_total_considered: totals.grandTotal,
        college_fee_paid: Number(document.getElementById('stu-college-fee').value || 0),
        receipt_no: document.getElementById('stu-receipt-no').value.trim(),
        receipt_date: formatDateDMY(document.getElementById('stu-receipt-date').value),
        date_of_admission: formatDateDMY(document.getElementById('stu-date-adm').value),
        challan_ref_no: document.getElementById('stu-challan-ref').value.trim(),
        office_remarks: document.getElementById('stu-office-remarks').value.trim()
    };

    const btn = document.getElementById('stu-submit-btn');
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving to Google Drive...';

    try {
        if (SMS_STATE.previewMode) {
            if (editId) {
                const idx = SMS_STATE.students.findIndex(x => x.id === editId);
                if (idx !== -1) {
                    SMS_STATE.students[idx] = hydrateStudentRecord(Object.assign({}, SMS_STATE.students[idx], studentObj, {
                        academic_details_json: JSON.stringify(studentObj.academic_details),
                        present_address_json: JSON.stringify(studentObj.present_address),
                        permanent_address_json: JSON.stringify(studentObj.permanent_address),
                        unifee_items_json: JSON.stringify(studentObj.unifee_items),
                        unifee_proforma1_breakdown_json: JSON.stringify(studentObj.unifee_proforma1_breakdown),
                        last_edited_by: SMS_STATE.session.username,
                        last_edited_at: new Date().toISOString(),
                        edit_reason: editReason
                    }));
                }
            } else {
                const previewRec = hydrateStudentRecord(Object.assign({}, studentObj, {
                    id: 'STU-PREV-' + (SMS_STATE.students.length + 1),
                    application_no: studentObj.application_no || `RKLC/2026-27/${String(SMS_STATE.students.length + 1).padStart(3, '0')}`,
                    academic_details_json: JSON.stringify(studentObj.academic_details),
                    present_address_json: JSON.stringify(studentObj.present_address),
                    permanent_address_json: JSON.stringify(studentObj.permanent_address),
                    unifee_items_json: JSON.stringify(studentObj.unifee_items),
                    unifee_proforma1_breakdown_json: JSON.stringify(studentObj.unifee_proforma1_breakdown),
                    photo_drive_url: SMS_STATE.pendingPhotoUpload ? SMS_STATE.pendingPhotoUpload.dataUrl : '',
                    created_by: SMS_STATE.session.username,
                    created_at: new Date().toISOString(),
                    record_status: 'COMMITTED'
                }));
                SMS_STATE.students.push(previewRec);
            }
        } else if (editId) {
            await callCloudApi('updateStudent', {
                student: studentObj,
                editReason,
                photoUpload: SMS_STATE.pendingPhotoUpload,
                docUploads: SMS_STATE.pendingDocUploads
            });
            await syncFromCloud();
        } else {
            await callCloudApi('createStudent', {
                student: studentObj,
                photoUpload: SMS_STATE.pendingPhotoUpload,
                docUploads: SMS_STATE.pendingDocUploads
            });
            await syncFromCloud();
        }

        showToast(editId ? 'Principal edit saved to Google Drive!' : 'Student admission committed to Google Drive!', 'success');
        resetAdmissionForm();
        refreshAllViews();
        switchSmsView('view-directory');
    } catch (err) {
        showToast(err.message, 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = editId
            ? '<i class="fas fa-save" style="margin-right:8px;"></i> Save Principal Corrections to Drive'
            : '<i class="fas fa-cloud-arrow-up" style="margin-right:8px;"></i> Commit Student Admission to Google Drive';
    }
};

window.resetAdmissionForm = function () {
    document.getElementById('student-admission-form').reset();
    document.getElementById('stu-edit-id').value = '';
    document.getElementById('stu-edit-reason').value = '';
    document.getElementById('principal-edit-reason-box').style.display = 'none';
    document.getElementById('cancel-edit-btn').style.display = 'none';
    document.getElementById('admission-form-heading').textContent = 'New Student Admission Form (KSLU 2026-27)';
    document.getElementById('stu-submit-btn').innerHTML = '<i class="fas fa-cloud-arrow-up" style="margin-right:8px;"></i> Commit Student Admission to Google Drive';
    document.getElementById('stu-photo-preview').innerHTML = '<i class="fas fa-user" style="font-size:2rem;margin-bottom:6px;"></i><span>4cm x 5cm<br>Photo</span>';
    document.getElementById('stu-docs-queued').textContent = '';
    SMS_STATE.pendingPhotoUpload = null;
    SMS_STATE.pendingDocUploads = [];
    buildAcademicRowsTable();
    applyCollegeProfileDefaultsToForms();
    onDomicileChanged();
    onStudyYearOrTypeChanged();
};

window.cancelPrincipalEdit = function () {
    resetAdmissionForm();
    switchSmsView('view-directory');
};

function hydrateStudentRecord(raw) {
    const r = Object.assign({}, raw);
    try { r.academic_details = typeof r.academic_details_json === 'string' ? JSON.parse(r.academic_details_json || '[]') : (r.academic_details || []); } catch (_) { r.academic_details = []; }
    try { r.present_address = typeof r.present_address_json === 'string' ? JSON.parse(r.present_address_json || '{}') : (r.present_address || {}); } catch (_) { r.present_address = {}; }
    try { r.permanent_address = typeof r.permanent_address_json === 'string' ? JSON.parse(r.permanent_address_json || '{}') : (r.permanent_address || {}); } catch (_) { r.permanent_address = {}; }
    try { r.documents_list = typeof r.documents_json === 'string' ? JSON.parse(r.documents_json || '[]') : (r.documents_list || []); } catch (_) { r.documents_list = []; }
    try { r.unifee_items = typeof r.unifee_items_json === 'string' ? JSON.parse(r.unifee_items_json || '[]') : (r.unifee_items || []); } catch (_) { r.unifee_items = []; }
    try { r.unifee_proforma1_breakdown = typeof r.unifee_proforma1_breakdown_json === 'string' ? JSON.parse(r.unifee_proforma1_breakdown_json || '{}') : (r.unifee_proforma1_breakdown || {}); } catch (_) { r.unifee_proforma1_breakdown = {}; }
    return r;
}

/* --------------------------------------------------------------------------
   7. DIRECTORY, DOSSIER MODAL, PRINCIPAL EDIT/DELETE, PRINT KSLU FORM
   -------------------------------------------------------------------------- */
function refreshAllViews() {
    renderOverviewDashboard();
    renderDirectoryTable();
    renderStudentIdCardsView();
    renderEnquiriesTable();
    if (isPrincipal()) {
        renderSettingsView();
        renderUsersTable();
        renderAuditTable();
        renderTrashTable();
    }
}

function renderOverviewDashboard() {
    const students = SMS_STATE.students;
    const challans = SMS_STATE.challans;
    const profile = getCollegeProfile();

    const freshCount = students.filter(s => String(s.study_year) === '1').length;
    const subCount = students.length - freshCount;
    const totalUniFee = students.reduce((acc, s) => acc + Number(s.unifee_total_considered || 0), 0);
    const totalSbi = challans.reduce((acc, c) => acc + Number(c.amount || 0), 0);

    document.getElementById('ov-total-students').textContent = students.length;
    document.getElementById('ov-intake-sub').textContent = `Sanctioned Intake: ${profile.sanctioned_intake}`;
    document.getElementById('ov-fresh-sub').textContent = `${freshCount} / ${subCount}`;
    document.getElementById('ov-total-unifee').textContent = formatInr(totalUniFee);
    document.getElementById('ov-total-sbi').textContent = formatInr(totalSbi);

    const diff = totalUniFee - totalSbi;
    const recEl = document.getElementById('ov-reconcile-status');
    recEl.textContent = diff === 0
        ? 'Fully Reconciled with UniFee'
        : (diff > 0 ? `Balance to Remit: ${formatInr(diff)}` : `Excess Remitted: ${formatInr(Math.abs(diff))}`);

    // Course breakdown
    const courseMap = {};
    students.forEach(s => {
        const key = `${s.course} — Year ${s.study_year}`;
        if (!courseMap[key]) courseMap[key] = { count: 0, fee: 0 };
        courseMap[key].count++;
        courseMap[key].fee += Number(s.unifee_total_considered || 0);
    });
    const cRows = Object.keys(courseMap).map(k =>
        `<tr><td><strong>${escapeHtml(k)}</strong></td><td>${courseMap[k].count}</td><td>${formatInr(courseMap[k].fee)}</td></tr>`
    ).join('');
    document.getElementById('ov-course-breakdown').innerHTML = `
        <table class="sms-data-table">
            <thead><tr><th>Course &amp; Year</th><th>Students</th><th>UniFee</th></tr></thead>
            <tbody>${cRows || '<tr><td colspan="3" style="text-align:center;color:var(--text-secondary);">No admissions recorded yet.</td></tr>'}</tbody>
        </table>`;

    // Category breakdown
    const catMap = {};
    students.forEach(s => {
        const k = `${s.domicile_type} / ${s.category}`;
        catMap[k] = (catMap[k] || 0) + 1;
    });
    const catRows = Object.keys(catMap).map(k =>
        `<tr><td><strong>${escapeHtml(k)}</strong></td><td>${catMap[k]}</td></tr>`
    ).join('');
    document.getElementById('ov-category-breakdown').innerHTML = `
        <table class="sms-data-table">
            <thead><tr><th>Domicile / Category</th><th>Count</th></tr></thead>
            <tbody>${catRows || '<tr><td colspan="2" style="text-align:center;color:var(--text-secondary);">No data yet.</td></tr>'}</tbody>
        </table>`;

    // Recent admissions
    const recent = students.slice(-6).reverse().map(s => `
        <tr>
            <td><strong>${escapeHtml(s.application_no)}</strong></td>
            <td>${escapeHtml(s.candidate_name)}</td>
            <td>${escapeHtml(s.course)} (${escapeHtml(s.study_year)} Yr)</td>
            <td>${escapeHtml(s.category)}</td>
            <td><strong>${formatInr(s.unifee_total_considered)}</strong></td>
            <td>${escapeHtml(s.created_by || '')}</td>
        </tr>
    `).join('');
    document.getElementById('ov-recent-list').innerHTML = `
        <table class="sms-data-table">
            <thead><tr><th>App No</th><th>Candidate</th><th>Course</th><th>Category</th><th>UniFee</th><th>Entered By</th></tr></thead>
            <tbody>${recent || '<tr><td colspan="6" style="text-align:center;color:var(--text-secondary);">No recent records.</td></tr>'}</tbody>
        </table>`;
}

function getFilteredDirectoryStudents() {
    const q = (document.getElementById('dir-search').value || '').toLowerCase().trim();
    const course = document.getElementById('dir-course').value;
    const year = document.getElementById('dir-year').value;
    const cat = document.getElementById('dir-category').value;

    return SMS_STATE.students.filter(s => {
        if (course !== 'ALL' && s.course !== course) return false;
        if (year !== 'ALL' && String(s.study_year) !== year) return false;
        if (cat !== 'ALL' && s.category !== cat) return false;
        if (q) {
            const hay = `${s.application_no} ${s.admission_reg_no} ${s.candidate_name} ${s.mobile} ${s.email} ${s.receipt_no}`.toLowerCase();
            if (!hay.includes(q)) return false;
        }
        return true;
    });
}

window.renderDirectoryTable = function () {
    const tbody = document.getElementById('directory-tbody');
    if (!tbody) return;
    const list = getFilteredDirectoryStudents();

    if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:24px;color:var(--text-secondary);">No matching student records found.</td></tr>';
        return;
    }

    tbody.innerHTML = list.map(s => {
        const principalBtns = isPrincipal() ? `
            <button class="btn btn-outline sms-btn-sm" onclick="startPrincipalEdit('${escapeHtml(s.id)}')" title="Principal Edit"><i class="fas fa-pen"></i></button>
            <button class="btn btn-outline sms-btn-sm" style="border-color:rgba(239,68,68,0.45);color:#ef4444;" onclick="principalDeleteStudent('${escapeHtml(s.id)}')" title="Principal Delete"><i class="fas fa-trash"></i></button>
        ` : `<span style="font-size:0.72rem;color:var(--text-secondary);" title="Locked: Only Principal can edit or delete"><i class="fas fa-lock"></i> Locked</span>`;

        return `
            <tr>
                <td>
                    <strong>${escapeHtml(s.application_no)}</strong>
                    ${s.admission_reg_no ? `<div style="font-size:0.74rem;color:var(--text-secondary);">Reg: ${escapeHtml(s.admission_reg_no)}</div>` : ''}
                </td>
                <td>
                    <strong>${escapeHtml(s.candidate_name)}</strong>
                    <div style="font-size:0.74rem;color:var(--text-secondary);">${escapeHtml(s.gender)} &bull; ${escapeHtml(s.mobile || '')}</div>
                </td>
                <td>${escapeHtml(s.course)}<div style="font-size:0.74rem;color:var(--text-secondary);">Year ${escapeHtml(s.study_year)} (${escapeHtml(s.admission_type)})</div></td>
                <td><span class="badge badge-info">${escapeHtml(s.category)}</span><div style="font-size:0.74rem;color:var(--text-secondary);">${escapeHtml(s.domicile_type)}</div></td>
                <td>${escapeHtml(formatDateDMY(s.date_of_admission))}</td>
                <td><strong>${formatInr(s.unifee_total_considered)}</strong></td>
                <td style="font-size:0.74rem;color:var(--text-secondary);">
                    By: ${escapeHtml(s.created_by || '')}
                    ${s.last_edited_by ? `<br><span style="color:#f59e0b;">Edited: ${escapeHtml(s.last_edited_by)}</span>` : ''}
                </td>
                <td>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                        <button class="btn btn-primary sms-btn-sm" onclick="openDossierModal('${escapeHtml(s.id)}')"><i class="fas fa-folder-open"></i> View</button>
                        <button class="btn btn-outline sms-btn-sm" onclick="printKsluApplicationForm('${escapeHtml(s.id)}')" title="Print KSLU Application Form"><i class="fas fa-print"></i></button>
                        ${principalBtns}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
};

window.openDossierModal = function (id) {
    const s = SMS_STATE.students.find(x => x.id === id);
    if (!s) return;
    document.getElementById('dossier-title').textContent = `${s.candidate_name} (${s.application_no})`;

    const docsHtml = (s.documents_list || []).length
        ? s.documents_list.map(d => `<li><a href="${escapeHtml(d.driveUrl)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent-cyan);text-decoration:underline;"><i class="fab fa-google-drive"></i> ${escapeHtml(d.label || d.fileName)}</a></li>`).join('')
        : '<li style="color:var(--text-secondary);">No enclosures uploaded.</li>';

    const feeHtml = (s.unifee_items || []).map(i =>
        `<tr><td>${escapeHtml(i.circularSl)}</td><td>${escapeHtml(i.label)}</td><td style="text-align:right;"><strong>${formatInr(i.amount)}</strong></td></tr>`
    ).join('');

    const photoHtml = s.photo_drive_url
        ? (s.photo_drive_id
            ? `<img src="https://drive.google.com/thumbnail?id=${escapeHtml(s.photo_drive_id)}&sz=w300" alt="Photo" style="width:110px;height:138px;object-fit:cover;border-radius:10px;border:1px solid var(--border-color);" onerror="this.style.display='none'">`
            : `<img src="${escapeHtml(s.photo_drive_url)}" alt="Photo" style="width:110px;height:138px;object-fit:cover;border-radius:10px;border:1px solid var(--border-color);">`)
        : '';

    document.getElementById('dossier-body').innerHTML = `
        <div style="display:flex;gap:18px;flex-wrap:wrap;margin-bottom:16px;">
            ${photoHtml}
            <div style="flex:1;min-width:240px;">
                <div><strong>Course &amp; Year:</strong> ${escapeHtml(s.course)} — Year ${escapeHtml(s.study_year)} (${escapeHtml(s.admission_type)})</div>
                <div><strong>Father / Mother:</strong> ${escapeHtml(s.father_name)} / ${escapeHtml(s.mother_name)}</div>
                <div><strong>DOB / Gender:</strong> ${escapeHtml(formatDateDMY(s.dob))} / ${escapeHtml(s.gender)}</div>
                <div><strong>Category / Domicile / Income:</strong> ${escapeHtml(s.category)} / ${escapeHtml(s.domicile_type)} / ${escapeHtml(s.income_slab)}</div>
                <div><strong>Mobile / Email:</strong> ${escapeHtml(s.mobile)} / ${escapeHtml(s.email)}</div>
                <div><strong>Receipt &amp; Adm Date:</strong> ${escapeHtml(s.receipt_no || '-')} (${escapeHtml(formatDateDMY(s.date_of_admission) || '-')})</div>
            </div>
        </div>
        <div class="sms-panel" style="padding:14px;">
            <div style="font-weight:700;margin-bottom:8px;">Ticked University Fees Considered (Total: ${formatInr(s.unifee_total_considered)})</div>
            <table class="unifee-table"><thead><tr><th>Sl.</th><th>Fee Head</th><th style="text-align:right;">Amount</th></tr></thead><tbody>${feeHtml}</tbody></table>
        </div>
        <div class="sms-panel" style="padding:14px;">
            <div style="font-weight:700;margin-bottom:8px;">Google Drive Photo &amp; Enclosures</div>
            ${s.photo_drive_url && s.photo_drive_id ? `<div style="margin-bottom:6px;"><a href="${escapeHtml(s.photo_drive_url)}" target="_blank" rel="noopener noreferrer" style="color:var(--accent-cyan);text-decoration:underline;"><i class="fas fa-image"></i> Open Passport Photo in Google Drive</a></div>` : ''}
            <ul style="padding-left:18px;">${docsHtml}</ul>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end;">
            <button class="btn btn-primary sms-btn-sm" onclick="printKsluApplicationForm('${escapeHtml(s.id)}')"><i class="fas fa-print"></i> Print KSLU Form (1 Page)</button>
            <button class="btn btn-outline sms-btn-sm" onclick="printFeeReceipt('${escapeHtml(s.id)}')"><i class="fas fa-receipt"></i> Print UniFee Receipt</button>
            ${isPrincipal() ? `<button class="btn btn-outline sms-btn-sm" onclick="closeDossierModal();startPrincipalEdit('${escapeHtml(s.id)}')"><i class="fas fa-pen"></i> Principal Edit</button>` : ''}
        </div>
    `;
    document.getElementById('dossier-modal').classList.add('open');
};

window.closeDossierModal = function () {
    document.getElementById('dossier-modal').classList.remove('open');
};

window.startPrincipalEdit = function (id) {
    if (!isPrincipal()) {
        showToast('Access Denied: Only the Principal can edit committed records.', 'error');
        return;
    }
    const s = SMS_STATE.students.find(x => x.id === id);
    if (!s) return;

    switchSmsView('view-admission');
    document.getElementById('stu-edit-id').value = s.id;
    document.getElementById('admission-form-heading').textContent = `Principal Edit: ${s.candidate_name} (${s.application_no})`;
    document.getElementById('principal-edit-reason-box').style.display = 'block';
    document.getElementById('cancel-edit-btn').style.display = 'inline-flex';
    document.getElementById('stu-submit-btn').innerHTML = '<i class="fas fa-save" style="margin-right:8px;"></i> Save Principal Corrections to Drive';

    document.getElementById('stu-academic-year').value = s.academic_year || '2026-27';
    document.getElementById('stu-app-no').value = s.application_no || '';
    document.getElementById('stu-course').value = s.course || '3-Year LL.B';
    document.getElementById('stu-study-year').value = String(s.study_year || '1');
    document.getElementById('stu-admission-type').value = s.admission_type || 'FRESH';
    document.getElementById('stu-fine-type').value = s.fine_type || 'WITHOUT_FINE';
    document.getElementById('stu-college-code').value = s.college_code || '';
    document.getElementById('stu-programme-code').value = s.programme_code || '';
    document.getElementById('stu-reg-no').value = s.admission_reg_no || '';
    document.getElementById('stu-name').value = s.candidate_name || '';
    document.getElementById('stu-father').value = s.father_name || '';
    document.getElementById('stu-mother').value = s.mother_name || '';
    document.getElementById('stu-dob').value = formatDateDMY(s.dob);
    document.getElementById('stu-gender').value = s.gender || 'Male';
    document.getElementById('stu-domicile').value = s.domicile_type || 'KARNATAKA';
    document.getElementById('stu-state').value = s.belongs_to_state || '';
    document.getElementById('stu-nationality').value = s.nationality || '';
    document.getElementById('stu-foreign-country').value = s.foreign_country || '';
    document.getElementById('stu-foreign-passport').value = s.foreign_passport_no || '';
    document.getElementById('stu-foreign-passport-date').value = toInputDateYMD(s.foreign_passport_date);
    document.getElementById('stu-foreign-visa').value = toInputDateYMD(s.foreign_visa_valid_upto);
    document.getElementById('stu-foreign-email').value = s.foreign_email || '';
    document.getElementById('stu-religion').value = s.religion || '';
    document.getElementById('stu-category').value = s.category || 'GM';
    document.getElementById('stu-income-slab').value = s.income_slab || 'ABOVE_10L';
    document.getElementById('stu-minority').value = s.is_minority || 'No';
    document.getElementById('stu-marital').value = s.marital_status || 'Unmarried';
    document.getElementById('stu-employed').value = s.is_employed || 'No';
    document.getElementById('stu-noc').value = s.noc_enclosed || 'No';
    document.getElementById('stu-divyangjan').value = s.is_divyangjan || 'No';
    document.getElementById('stu-pwd-details').value = s.pwd_cert_details || '';
    document.getElementById('stu-elig-no').value = s.eligibility_cert_no || '';
    document.getElementById('stu-elig-date').value = toInputDateYMD(s.eligibility_cert_date);
    document.getElementById('stu-sem-odd').value = s.prev_sem_odd_passed || '';
    document.getElementById('stu-sem-even').value = s.prev_sem_even_passed || '';
    document.getElementById('stu-promo-elig').value = s.promotional_eligibility || 'Yes';
    document.getElementById('stu-transfer-perm').value = s.transfer_kslu_perm_no_date || '';

    const pa = s.present_address || {};
    document.getElementById('pres-line').value = pa.line || '';
    document.getElementById('pres-city').value = pa.city || '';
    document.getElementById('pres-district').value = pa.district || '';
    document.getElementById('pres-state').value = pa.state || '';
    document.getElementById('pres-pin').value = pa.pin || '';

    const pm = s.permanent_address || {};
    document.getElementById('perm-line').value = pm.line || '';
    document.getElementById('perm-city').value = pm.city || '';
    document.getElementById('perm-district').value = pm.district || '';
    document.getElementById('perm-state').value = pm.state || '';
    document.getElementById('perm-pin').value = pm.pin || '';

    document.getElementById('stu-mobile').value = s.mobile || '';
    document.getElementById('stu-email').value = s.email || '';
    document.getElementById('stu-college-fee').value = s.college_fee_paid || 0;
    document.getElementById('stu-receipt-no').value = s.receipt_no || '';
    document.getElementById('stu-receipt-date').value = toInputDateYMD(s.receipt_date);
    document.getElementById('stu-date-adm').value = toInputDateYMD(s.date_of_admission);
    document.getElementById('stu-challan-ref').value = s.challan_ref_no || '';
    document.getElementById('stu-office-remarks').value = s.office_remarks || '';

    const acadRows = Array.isArray(s.academic_details) && s.academic_details.length
        ? s.academic_details.map(r => Object.assign({}, r))
        : ACAD_ROW_TEMPLATES.map(t => ({ sl: t.sl, qualification: t.label, board: '', year: '', obtained: '', max: '', pct: '' }));
    const targetIdx = String(s.course || '').startsWith('5-Year') ? 1 : 2;
    if (acadRows[targetIdx] && !acadRows[targetIdx].obtained && s.qualifying_marks_obtained) {
        acadRows[targetIdx].qualification = s.qualifying_exam_name || acadRows[targetIdx].qualification;
        acadRows[targetIdx].board = s.qualifying_board_university || acadRows[targetIdx].board;
        acadRows[targetIdx].obtained = s.qualifying_marks_obtained || '';
        acadRows[targetIdx].max = s.qualifying_marks_max || '';
        acadRows[targetIdx].pct = s.qualifying_percentage || '';
    }
    buildAcademicRowsTable(acadRows);
    document.getElementById('foreign-student-fields').style.display = s.domicile_type === 'FOREIGN' ? 'block' : 'none';
    document.getElementById('subsequent-year-fields').style.display = (String(s.study_year) !== '1' || s.admission_type !== 'FRESH') ? 'block' : 'none';

    // Restore exact ticked UniFee state
    const tickedMap = {};
    (s.unifee_items || []).forEach(it => { tickedMap[it.key] = it.amount; });
    SMS_STATE.uniFeeState = getEffectiveFeeCircular().map(item => ({
        key: item.key,
        circularSl: item.circularSl,
        label: item.label,
        note: item.note,
        proforma1Key: item.proforma1Key,
        ticked: Object.prototype.hasOwnProperty.call(tickedMap, item.key),
        amount: Object.prototype.hasOwnProperty.call(tickedMap, item.key) ? Number(tickedMap[item.key]) : item.gmAmount
    }));
    renderUniFeeChecklist();
};

window.principalDeleteStudent = async function (id) {
    if (!isPrincipal()) {
        showToast('Access Denied: Only the Principal can delete records.', 'error');
        return;
    }
    const reason = prompt('PRINCIPAL DELETE CONFIRMATION:\nEnter reason for moving this student record to Trash:');
    if (!reason || !reason.trim()) return;

    try {
        if (SMS_STATE.previewMode) {
            const idx = SMS_STATE.students.findIndex(x => x.id === id);
            if (idx !== -1) {
                const removed = SMS_STATE.students.splice(idx, 1)[0];
                removed.record_status = 'DELETED';
                removed.edit_reason = reason.trim();
                SMS_STATE.deletedStudents.push(removed);
            }
        } else {
            await callCloudApi('deleteStudent', { id, reason: reason.trim() });
            await syncFromCloud();
        }
        showToast('Student moved to Principal Trash Bin.', 'info');
        refreshAllViews();
    } catch (err) {
        showToast(err.message, 'error');
    }
};

window.principalRestoreStudent = async function (id) {
    if (!isPrincipal()) return;
    try {
        if (SMS_STATE.previewMode) {
            const idx = SMS_STATE.deletedStudents.findIndex(x => x.id === id);
            if (idx !== -1) {
                const rec = SMS_STATE.deletedStudents.splice(idx, 1)[0];
                rec.record_status = 'COMMITTED';
                SMS_STATE.students.push(rec);
            }
        } else {
            await callCloudApi('restoreStudent', { id });
            await syncFromCloud();
        }
        showToast('Student restored from Trash.', 'success');
        refreshAllViews();
    } catch (err) {
        showToast(err.message, 'error');
    }
};

window.principalPurgeStudent = async function (id) {
    if (!isPrincipal()) return;
    if (!confirm('PERMANENTLY PURGE this student from Google Sheet? This cannot be undone!')) return;
    try {
        if (SMS_STATE.previewMode) {
            SMS_STATE.deletedStudents = SMS_STATE.deletedStudents.filter(x => x.id !== id);
        } else {
            await callCloudApi('purgeStudent', { id });
            await syncFromCloud();
        }
        showToast('Record permanently purged.', 'info');
        refreshAllViews();
    } catch (err) {
        showToast(err.message, 'error');
    }
};

window.exportDirectoryCSV = function () {
    const rows = getFilteredDirectoryStudents();
    if (!rows.length) return showToast('No records to export.', 'error');
    const headers = ['Application No', 'Reg No', 'Course', 'Year', 'Admission Type', 'Candidate Name', 'Father Name', 'Mother Name', 'DOB', 'Gender', 'Domicile', 'State', 'Category', 'Income Slab', 'Minority', 'Mobile', 'Email', 'Date of Admission', 'Receipt No', 'UniFee Total', 'Created By'];
    const csv = [headers.join(',')].concat(rows.map(s => [
        s.application_no, s.admission_reg_no, s.course, s.study_year, s.admission_type, s.candidate_name, s.father_name, s.mother_name, formatDateDMY(s.dob), s.gender, s.domicile_type, s.belongs_to_state, s.category, s.income_slab, s.is_minority, s.mobile, s.email, formatDateDMY(s.date_of_admission), s.receipt_no, s.unifee_total_considered, s.created_by
    ].map(v => `"${String(v || '').replace(/"/g, '""')}"`).join(',')));
    downloadBlobFile('\ufeff' + csv.join('\n'), `RKLC_Student_Directory_${formatDateDMY(new Date()).replace(/\//g, '-')}.csv`, 'text/csv;charset=utf-8;');
};

/* --------------------------------------------------------------------------
   8. PRINT SINGLE-PAGE OFFICIAL KSLU APPLICATION FORM & RECEIPT
   -------------------------------------------------------------------------- */
window.printKsluApplicationForm = function (id) {
    const s = SMS_STATE.students.find(x => x.id === id);
    if (!s) return;
    const pa = s.present_address || {};
    const pm = s.permanent_address || {};
    const acadRows = (s.academic_details || [])
        .filter(r => r.board || r.year || r.obtained || r.max || r.pct || ['01', '02', '*03'].includes(r.sl))
        .map(r => `
        <tr>
            <td style="text-align:center;">${escapeHtml(r.sl || '')}</td>
            <td>${escapeHtml(r.qualification || '')}</td>
            <td>${escapeHtml(r.board || '')}</td>
            <td style="text-align:center;">${escapeHtml(r.year || '')}</td>
            <td style="text-align:center;">${escapeHtml(r.obtained || '')}</td>
            <td style="text-align:center;">${escapeHtml(r.max || '')}</td>
            <td style="text-align:center;">${escapeHtml(r.pct || '')}</td>
        </tr>
    `).join('');

    const photoSrc = s.photo_drive_id
        ? `https://drive.google.com/thumbnail?id=${escapeHtml(s.photo_drive_id)}&sz=w300`
        : (s.photo_drive_url || '');

    const presentAddr = [pa.line, pa.city, pa.district, pa.state, pa.pin].filter(Boolean).join(', ');
    const permAddr = [pm.line, pm.city, pm.district, pm.state, pm.pin].filter(Boolean).join(', ');

    const html = `<!DOCTYPE html><html><head><title>KSLU Application - ${escapeHtml(s.application_no)}</title>
    <style>
        @page { size: A4 portrait; margin: 7mm; }
        * { box-sizing: border-box; }
        body { font-family: "Times New Roman", Times, serif; color: #000; font-size: 10.5px; line-height: 1.24; margin: 0; }
        .sheet { width: 100%; page-break-inside: avoid; }
        .hdr { text-align: center; border-bottom: 1.5px solid #000; padding-bottom: 4px; margin-bottom: 5px; position: relative; }
        .hdr h1 { margin: 0; font-size: 15px; letter-spacing: 0.3px; }
        .hdr p { margin: 1px 0; font-size: 10px; }
        .appno { position: absolute; right: 0; top: 0; border: 1px solid #000; padding: 2px 6px; font-weight: bold; font-size: 10px; }
        .row { display: flex; justify-content: space-between; gap: 8px; }
        .photo-box { width: 31mm; height: 38mm; border: 1px solid #000; display: flex; align-items: center; justify-content: center; text-align: center; font-size: 9px; overflow: hidden; flex-shrink: 0; }
        .photo-box img { width: 100%; height: 100%; object-fit: cover; }
        .meta p { margin: 2px 0; }
        table { width: 100%; border-collapse: collapse; margin: 4px 0; font-size: 9.8px; }
        th, td { border: 1px solid #000; padding: 2.5px 4px; }
        th { background: #f3f4f6; }
        .addr-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 4px 0; }
        .addr-box { border: 1px solid #000; padding: 4px 6px; font-size: 10px; }
        .decl-box { margin-top: 4px; font-size: 9.8px; }
        .sign-row { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 8px; gap: 10px; }
        .thumb-box { border: 1px solid #000; width: 120px; height: 34px; text-align: center; font-size: 8.5px; display: flex; align-items: flex-end; justify-content: center; padding-bottom: 2px; }
        .ack-box { border: 1px solid #000; padding: 4px 6px; margin-top: 5px; font-size: 9.8px; }
        .office-box { border: 1.5px solid #000; padding: 5px 7px; margin-top: 5px; font-size: 9.8px; }
    </style></head><body>
    <div class="sheet">
        <div class="hdr">
            <div class="appno">App No: ${escapeHtml(s.application_no)}</div>
            <h1>KARNATAKA STATE LAW UNIVERSITY</h1>
            <p><strong>Accredited with 'A' Grade by NAAC</strong> | Navanagar, HUBBALLI - 580 025.</p>
            <p style="font-size:11.5px;font-weight:bold;text-decoration:underline;">:ACADEMIC SECTION: Admission Application for ${escapeHtml(s.study_year)} Year of ${escapeHtml(s.course)} (${escapeHtml(s.academic_year)})</p>
        </div>
        <div class="row">
            <div class="meta" style="flex:1;">
                <p><strong>1. College:</strong> ${escapeHtml(s.college_name)} &nbsp;|&nbsp; <strong>2. Code:</strong> ${escapeHtml(s.college_code)} &nbsp;|&nbsp; <strong>3. Prog Code:</strong> ${escapeHtml(s.programme_code)} &nbsp;|&nbsp; <strong>4. Adm/Reg No:</strong> ${escapeHtml(s.admission_reg_no || '—')}</p>
                <p><strong>5. Candidate Name (IN BLOCK LETTERS):</strong> <span style="font-size:12px;font-weight:bold;letter-spacing:0.6px;">${escapeHtml(s.candidate_name)}</span></p>
                <p><strong>6. Father's Name:</strong> ${escapeHtml(s.father_name)} &nbsp;&nbsp;|&nbsp;&nbsp; <strong>7. Mother's Name:</strong> ${escapeHtml(s.mother_name)}</p>
                <p><strong>8. Date of Birth:</strong> ${escapeHtml(formatDateDMY(s.dob))} &nbsp;|&nbsp; <strong>9. Gender:</strong> ${escapeHtml(s.gender)} &nbsp;|&nbsp; <strong>10. Nationality:</strong> ${escapeHtml(s.nationality)} &nbsp;|&nbsp; <strong>State:</strong> ${escapeHtml(s.belongs_to_state)}</p>
                <p><strong>11. Religion:</strong> ${escapeHtml(s.religion || '—')} &nbsp;|&nbsp; <strong>12. Category:</strong> ${escapeHtml(s.category)} (${escapeHtml(s.domicile_type)})</p>
                <p><strong>13. Marital Status:</strong> ${escapeHtml(s.marital_status)} &nbsp;|&nbsp; <strong>Divyangjan:</strong> ${escapeHtml(s.is_divyangjan || 'No')}</p>
                <p><strong>14. Employed:</strong> ${escapeHtml(s.is_employed)} (NOC: ${escapeHtml(s.noc_enclosed)}) &nbsp;|&nbsp; <strong>Mobile:</strong> ${escapeHtml(s.mobile)} &nbsp;|&nbsp; <strong>Email:</strong> ${escapeHtml(s.email || '—')}</p>
            </div>
            <div class="photo-box">${photoSrc ? `<img src="${photoSrc}" alt="Photo">` : 'PHOTOGRAPH<br>4cm x 5cm'}</div>
        </div>

        <div style="font-weight:bold;margin-top:3px;">17. A) Academic Details:</div>
        <table><thead><tr><th>Sl</th><th>Qualification</th><th>College / Board / University</th><th>Year</th><th>Marks Obt.</th><th>Max Marks</th><th>%</th></tr></thead><tbody>${acadRows}</tbody></table>

        <p style="margin:3px 0;"><strong>18) Total University Fee Paid (Ticked Heads Considered):</strong> Rs. <strong>${escapeHtml(String(s.unifee_total_considered))}</strong>/-</p>

        <div class="addr-grid">
            <div class="addr-box"><strong>19) Present Address:</strong> ${escapeHtml(presentAddr || '—')}</div>
            <div class="addr-box"><strong>20) Permanent Address:</strong> ${escapeHtml(permAddr || '—')}</div>
        </div>

        <div class="decl-box">
            <div style="text-align:center;font-weight:bold;text-decoration:underline;">DECLARATION BY APPLICANT</div>
            <div style="text-align:justify;">I hereby declare that I have read and understood the condition of eligibility for the programme for which I seek admission. I fulfill the minimum eligibility criteria and I have provided necessary information in this regard. In the event of any information being found incorrect or misleading, my candidature shall be liable to cancellation by the University at any time without fee refund.</div>
            <div class="sign-row">
                <div>Date: ${escapeHtml(formatDateDMY(s.date_of_admission) || '__________')} &nbsp;&nbsp; Place: Bengaluru</div>
                <div class="thumb-box">Left Hand Thumb Impression</div>
                <div style="text-align:center;">_______________________<br>Signature of Applicant</div>
            </div>
        </div>

        <div class="ack-box">
            I have received back all original Marks Cards and Degree Certificate submitted at the time of admission. &nbsp;&nbsp; Date: .............. &nbsp;&nbsp; Signature of Applicant: ____________________
        </div>

        <div class="office-box">
            <div style="text-align:center;font-weight:bold;text-decoration:underline;margin-bottom:2px;">For College Office Use Only</div>
            <div style="text-align:justify;">Application &amp; Marks cards/certificates are verified and found correct as per K.S.L.U. regulations, UGC/COBSE/NIOS/AICTE/MHRD recognized boards, Govt. and Court orders. Candidate is held eligible and admitted to <strong>${escapeHtml(s.study_year)} Year ${escapeHtml(s.course)}</strong> for Academic Year <strong>${escapeHtml(s.academic_year)}</strong>.</div>
            <div class="row" style="margin-top:4px;align-items:flex-end;">
                <div>
                    <strong>UniFee:</strong> Rs. ${escapeHtml(String(s.unifee_total_considered))}/- &nbsp;|&nbsp; <strong>College Fee:</strong> Rs. ${escapeHtml(String(s.college_fee_paid || 0))}/-<br>
                    <strong>Receipt No. &amp; Date:</strong> ${escapeHtml(s.receipt_no || '—')} (${escapeHtml(formatDateDMY(s.receipt_date) || '—')}) &nbsp;|&nbsp; <strong>Admission Date:</strong> ${escapeHtml(formatDateDMY(s.date_of_admission) || '—')}
                </div>
                <div style="text-align:right;white-space:nowrap;"><strong>Principal / Director</strong><br>(With seal of the college)</div>
            </div>
        </div>
    </div>
    <script>window.onload = () => setTimeout(() => window.print(), 300);<\/script>
    </body></html>`;
    const w = window.open('', '_blank');
    w.document.write(html);
    w.document.close();
};

window.printFeeReceipt = function (id) {
    const s = SMS_STATE.students.find(x => x.id === id);
    if (!s) return;
    const rows = (s.unifee_items || []).map((i, idx) =>
        `<tr><td>${idx + 1}</td><td>${escapeHtml(i.label)}</td><td style="text-align:right;">Rs. ${Number(i.amount).toFixed(2)}</td></tr>`
    ).join('');
    const html = `<!DOCTYPE html><html><head><title>Fee Receipt - ${escapeHtml(s.receipt_no || s.application_no)}</title>
    <style>body{font-family:Arial,sans-serif;padding:24px;color:#000;}table{width:100%;border-collapse:collapse;margin:14px 0;}th,td{border:1px solid #000;padding:6px 8px;font-size:13px;}</style></head><body>
    <h2 style="margin:0;text-align:center;">RASHTRAKAVI KUVEMPU COLLEGE OF LAW</h2>
    <p style="text-align:center;margin:2px 0 12px;">KSLU University Fee Admission Receipt (${escapeHtml(s.academic_year)})</p>
    <p><strong>Receipt No:</strong> ${escapeHtml(s.receipt_no || 'N/A')} &nbsp;|&nbsp; <strong>Date:</strong> ${escapeHtml(formatDateDMY(s.receipt_date || s.date_of_admission) || '')} &nbsp;|&nbsp; <strong>App No:</strong> ${escapeHtml(s.application_no)}</p>
    <p><strong>Student Name:</strong> ${escapeHtml(s.candidate_name)} &nbsp;|&nbsp; <strong>Course:</strong> ${escapeHtml(s.course)} (Year ${escapeHtml(s.study_year)}) &nbsp;|&nbsp; <strong>Category:</strong> ${escapeHtml(s.category)}</p>
    <table><thead><tr><th>Sl</th><th>Ticked University Fee Head</th><th style="text-align:right;">Amount</th></tr></thead><tbody>${rows}
    <tr><td colspan="2" style="text-align:right;"><strong>Total University Fee Considered</strong></td><td style="text-align:right;"><strong>Rs. ${Number(s.unifee_total_considered || 0).toFixed(2)}</strong></td></tr>
    <tr><td colspan="2" style="text-align:right;">College Tuition / Misc Fee</td><td style="text-align:right;">Rs. ${Number(s.college_fee_paid || 0).toFixed(2)}</td></tr>
    </tbody></table>
    <p style="margin-top:30px;text-align:right;"><strong>Authorized Signatory / Office Seal</strong></p>
    <script>window.onload = () => setTimeout(() => window.print(), 250);<\/script></body></html>`;
    const w = window.open('', '_blank');
    w.document.write(html);
    w.document.close();
};

/* --------------------------------------------------------------------------
   9. SBI COLLECT CHALLANS (PROFORMA-4) & ENQUIRIES CONVERSION
   -------------------------------------------------------------------------- */
window.submitChallanForm = async function (event) {
    event.preventDefault();
    const profile = getCollegeProfile();
    const challan = {
        academic_year: profile.academic_year || '2026-27',
        challan_ref_no: document.getElementById('chl-ref').value.trim(),
        dated: formatDateDMY(document.getElementById('chl-dated').value),
        course: document.getElementById('chl-course').value,
        study_year: document.getElementById('chl-year').value,
        no_of_students: Number(document.getElementById('chl-students').value),
        amount: Number(document.getElementById('chl-amount').value),
        remarks: document.getElementById('chl-remarks').value.trim()
    };

    try {
        if (SMS_STATE.previewMode) {
            SMS_STATE.challans.push(Object.assign({}, challan, {
                id: 'CHL-PREV-' + (SMS_STATE.challans.length + 1),
                created_by: SMS_STATE.session.username,
                created_at: new Date().toISOString()
            }));
        } else {
            await callCloudApi('createChallan', { challan });
            await syncFromCloud();
        }
        document.getElementById('challan-form').reset();
        showToast('SBI Collect Challan recorded in Google Drive.', 'success');
        renderOverviewDashboard();
        renderProforma4();
    } catch (err) {
        showToast(err.message, 'error');
    }
};

window.principalDeleteChallan = async function (id) {
    if (!isPrincipal()) {
        showToast('Access Denied: Only the Principal can delete challans.', 'error');
        return;
    }
    if (!confirm('Delete this SBI Collect Challan entry?')) return;
    try {
        if (SMS_STATE.previewMode) {
            SMS_STATE.challans = SMS_STATE.challans.filter(c => c.id !== id);
        } else {
            await callCloudApi('deleteChallan', { id, reason: 'Deleted by Principal' });
            await syncFromCloud();
        }
        showToast('Challan removed.', 'info');
        renderOverviewDashboard();
        renderProforma4();
    } catch (err) {
        showToast(err.message, 'error');
    }
};

function renderEnquiriesTable() {
    const tbody = document.getElementById('enquiries-tbody');
    if (!tbody) return;
    const list = SMS_STATE.enquiries || [];
    if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--text-secondary);">No website admission enquiries found.</td></tr>';
        return;
    }
    tbody.innerHTML = list.slice().reverse().map((eq, idx) => `
        <tr>
            <td style="font-size:0.78rem;">${escapeHtml(formatDateDMY(eq.timestamp))}</td>
            <td><strong>${escapeHtml(eq.name || '')}</strong></td>
            <td style="font-size:0.8rem;">${escapeHtml(eq.phone || '')}<br>${escapeHtml(eq.email || '')}</td>
            <td><span class="badge badge-info">${escapeHtml(eq.category || 'General')}</span></td>
            <td><strong>${escapeHtml(String(eq.marks || ''))}%</strong></td>
            <td style="font-size:0.8rem;max-width:220px;">${escapeHtml(eq.message || '')}</td>
            <td><button class="btn btn-primary sms-btn-sm" onclick="convertEnquiryToAdmission(${list.length - 1 - idx})">Convert to Admission</button></td>
        </tr>
    `).join('');
}

window.convertEnquiryToAdmission = function (origIdx) {
    const eq = SMS_STATE.enquiries[origIdx];
    if (!eq) return;
    resetAdmissionForm();
    switchSmsView('view-admission');
    document.getElementById('stu-name').value = String(eq.name || '').toUpperCase();
    document.getElementById('stu-mobile').value = eq.phone || '';
    document.getElementById('stu-email').value = eq.email || '';
    const gradPctEl = document.querySelectorAll('#acad-rows-tbody tr')[2]?.querySelector('.acad-pct');
    if (gradPctEl && eq.marks) gradPctEl.value = eq.marks;
    syncQualifyingFromAcadTable();
    const catMap = { 'General': 'GM', 'SC': 'SC-A', 'ST': 'ST', 'OBC': '2A' };
    if (catMap[eq.category]) document.getElementById('stu-category').value = catMap[eq.category];
    autoTickUniFeeByProfile();
    showToast('Enquiry pre-filled into Admission Form!', 'info');
};

/* --------------------------------------------------------------------------
   10. PRINCIPAL CONTROL CENTER (SETTINGS, USERS, AUDIT, TRASH, SNAPSHOT)
   -------------------------------------------------------------------------- */
function renderSettingsView() {
    const p = getCollegeProfile();
    document.getElementById('set-college-name').value = p.college_name || '';
    document.getElementById('set-college-code').value = p.college_code || '';
    document.getElementById('set-prog-code').value = p.programme_code || '';
    document.getElementById('set-affln-no').value = p.affiliation_no || '';
    document.getElementById('set-intake').value = p.sanctioned_intake || '';
    document.getElementById('set-acad-year').value = p.academic_year || '';

    const items = getEffectiveFeeCircular();
    document.getElementById('settings-fee-tbody').innerHTML = items.map(it => `
        <tr data-fee-key="${escapeHtml(it.key)}">
            <td><strong>${escapeHtml(it.circularSl)}</strong></td>
            <td>${escapeHtml(it.label)}</td>
            <td><input type="number" class="set-gm-rate" value="${Number(it.gmAmount)}" style="width:110px;"></td>
            <td><input type="number" class="set-sc-rate" value="${Number(it.scStKaAmount)}" style="width:110px;"></td>
        </tr>
    `).join('');
}

window.saveCollegeProfileSettings = async function (event) {
    event.preventDefault();
    if (!isPrincipal()) return;
    const profile = {
        college_name: document.getElementById('set-college-name').value.trim(),
        college_code: document.getElementById('set-college-code').value.trim(),
        programme_code: document.getElementById('set-prog-code').value.trim(),
        affiliation_no: document.getElementById('set-affln-no').value.trim(),
        sanctioned_intake: document.getElementById('set-intake').value.trim(),
        academic_year: document.getElementById('set-acad-year').value.trim()
    };
    try {
        if (SMS_STATE.previewMode) {
            SMS_STATE.settings.college_profile = profile;
        } else {
            await callCloudApi('updateSettings', { key: 'college_profile', value: profile });
            await syncFromCloud();
        }
        applyCollegeProfileDefaultsToForms();
        showToast('College profile saved to Google Drive.', 'success');
    } catch (err) {
        showToast(err.message, 'error');
    }
};

window.saveFeeCircularSettings = async function () {
    if (!isPrincipal()) return;
    const overrides = {};
    document.querySelectorAll('#settings-fee-tbody tr').forEach(tr => {
        const key = tr.getAttribute('data-fee-key');
        overrides[key] = {
            gmAmount: Number(tr.querySelector('.set-gm-rate').value || 0),
            scStKaAmount: Number(tr.querySelector('.set-sc-rate').value || 0)
        };
    });
    try {
        if (SMS_STATE.previewMode) {
            SMS_STATE.settings.fee_circular_config = overrides;
        } else {
            await callCloudApi('updateSettings', { key: 'fee_circular_config', value: overrides });
            await syncFromCloud();
        }
        autoTickUniFeeByProfile();
        showToast('KSLU Circular fee rates updated in Google Drive.', 'success');
    } catch (err) {
        showToast(err.message, 'error');
    }
};

window.resetDefaultFeeRates = async function () {
    if (!isPrincipal()) return;
    if (!confirm('Reset all Fee Circular rates back to KSLU 2025-26 Revised Circular defaults?')) return;
    try {
        if (SMS_STATE.previewMode) {
            delete SMS_STATE.settings.fee_circular_config;
        } else {
            await callCloudApi('updateSettings', { key: 'fee_circular_config', value: {} });
            await syncFromCloud();
        }
        renderSettingsView();
        autoTickUniFeeByProfile();
        showToast('Fee rates reset to circular defaults.', 'info');
    } catch (err) {
        showToast(err.message, 'error');
    }
};

function renderUsersTable() {
    const tbody = document.getElementById('users-tbody');
    if (!tbody) return;
    tbody.innerHTML = (SMS_STATE.users || []).map(u => `
        <tr>
            <td><strong>${escapeHtml(u.username)}</strong></td>
            <td>${escapeHtml(u.full_name)}</td>
            <td><span class="sms-role-badge ${u.role === 'PRINCIPAL' ? 'principal' : 'admin'}">${escapeHtml(u.role)}</span></td>
            <td>${escapeHtml(u.status)}</td>
            <td style="font-size:0.76rem;">${escapeHtml(u.last_login ? formatDateDMY(u.last_login) : 'Never')}</td>
            <td><button class="btn btn-outline sms-btn-sm" onclick="prefillUserEdit('${escapeHtml(u.username)}','${escapeHtml(u.full_name)}','${escapeHtml(u.role)}','${escapeHtml(u.status)}')">Edit / Reset</button></td>
        </tr>
    `).join('');
}

window.prefillUserEdit = function (username, fullName, role, status) {
    document.getElementById('usr-username').value = username;
    document.getElementById('usr-fullname').value = fullName;
    document.getElementById('usr-role').value = role;
    document.getElementById('usr-status').value = status;
    document.getElementById('usr-password').value = '';
};

window.saveStaffUser = async function (event) {
    event.preventDefault();
    if (!isPrincipal()) return;
    const payload = {
        username: document.getElementById('usr-username').value.trim(),
        fullName: document.getElementById('usr-fullname').value.trim(),
        role: document.getElementById('usr-role').value,
        status: document.getElementById('usr-status').value,
        password: document.getElementById('usr-password').value
    };
    try {
        if (SMS_STATE.previewMode) {
            showToast('User management requires live Google Drive backend.', 'info');
            return;
        }
        const res = await callCloudApi('saveUser', payload);
        SMS_STATE.users = res.users || [];
        renderUsersTable();
        document.getElementById('usr-password').value = '';
        showToast(`User "${payload.username}" saved in Google Drive.`, 'success');
    } catch (err) {
        showToast(err.message, 'error');
    }
};

function renderAuditTable() {
    const tbody = document.getElementById('audit-tbody');
    if (!tbody) return;
    const logs = SMS_STATE.auditLog || [];
    tbody.innerHTML = logs.length
        ? logs.map(l => `<tr><td style="font-size:0.75rem;white-space:nowrap;">${escapeHtml(formatDateDMY(l.timestamp))}</td><td><strong>${escapeHtml(l.actor_username)}</strong></td><td>${escapeHtml(l.actor_role)}</td><td><span class="badge badge-info">${escapeHtml(l.action)}</span></td><td style="font-size:0.75rem;">${escapeHtml(l.target_id)}</td><td>${escapeHtml(l.summary)}</td></tr>`).join('')
        : '<tr><td colspan="6" style="text-align:center;color:var(--text-secondary);">No audit entries yet.</td></tr>';
}

function renderTrashTable() {
    const tbody = document.getElementById('trash-tbody');
    if (!tbody) return;
    const list = SMS_STATE.deletedStudents || [];
    tbody.innerHTML = list.length
        ? list.map(s => `
            <tr>
                <td><strong>${escapeHtml(s.application_no)}</strong></td>
                <td>${escapeHtml(s.candidate_name)}</td>
                <td>${escapeHtml(s.course)} (Yr ${escapeHtml(s.study_year)})</td>
                <td style="font-size:0.78rem;">${escapeHtml(s.last_edited_by || '')}: ${escapeHtml(s.edit_reason || '')}</td>
                <td>
                    <button class="btn btn-primary sms-btn-sm" onclick="principalRestoreStudent('${escapeHtml(s.id)}')"><i class="fas fa-rotate-left"></i> Restore</button>
                    <button class="btn btn-outline sms-btn-sm" style="color:#ef4444;border-color:rgba(239,68,68,0.4);" onclick="principalPurgeStudent('${escapeHtml(s.id)}')"><i class="fas fa-skull-crossbones"></i> Purge</button>
                </td>
            </tr>`).join('')
        : '<tr><td colspan="5" style="text-align:center;padding:20px;color:var(--text-secondary);">Trash bin is empty.</td></tr>';
}

window.triggerDriveBackup = async function () {
    if (!isPrincipal()) return;
    if (SMS_STATE.previewMode) return showToast('Connect Google Drive URL first to save cloud backups.', 'info');
    try {
        const res = await callCloudApi('saveCloudSnapshot', {});
        showToast(`Cloud Snapshot "${res.fileName}" saved in Google Drive!`, 'success');
    } catch (err) {
        showToast(err.message, 'error');
    }
};

/* --------------------------------------------------------------------------
   10B. STUDENT ID CARD GENERATOR (3-YEAR VALIDITY + CODE 128 BARCODE)
   -------------------------------------------------------------------------- */
let SMS_PREVIEW_STUDENT_ID = null;

function getFilteredIdStudents() {
    const q = String(document.getElementById('stu-id-search')?.value || '').trim().toLowerCase();
    const yr = String(document.getElementById('stu-id-year')?.value || '').trim();
    return (SMS_STATE.students || []).filter(s => {
        if (yr && s.study_year !== yr) return false;
        if (!q) return true;
        return String(s.candidate_name || '').toLowerCase().includes(q)
            || String(s.admission_reg_no || '').toLowerCase().includes(q)
            || String(s.application_no || '').toLowerCase().includes(q)
            || String(s.mobile || '').toLowerCase().includes(q);
    });
}

window.renderStudentIdCardsView = function () {
    const tbody = document.getElementById('stu-idcards-tbody');
    const previewBox = document.getElementById('stu-idcard-preview-box');
    if (!tbody || !previewBox) return;
    if (!window.RklcIdCard) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:20px;color:#ef4444;">id-card-utils.js did not load. Please refresh (Ctrl+F5).</td></tr>';
        return;
    }

    try {
        const list = getFilteredIdStudents();
        const profile = getCollegeProfile();
        const barcodeMode = document.getElementById('stu-id-barcode-mode')?.value || 'FULL';

        if (!SMS_PREVIEW_STUDENT_ID && list.length > 0) {
            SMS_PREVIEW_STUDENT_ID = list[0].id;
        }

        tbody.innerHTML = list.length
            ? list.map(s => {
                const regNo = s.roll_no || s.admission_reg_no || s.application_no || s.id;
                const v = window.RklcIdCard.calculateCourseValidTill(s.academic_year || s.date_of_admission || '2026-27', s.course);
                return `<tr>
                    <td><input type="checkbox" class="stu-id-chk" value="${escapeHtml(s.id)}"></td>
                    <td><strong>${escapeHtml(regNo)}</strong></td>
                    <td>${escapeHtml(s.candidate_name)}</td>
                    <td>${escapeHtml(s.course || '3-Year LL.B')}<br><small style="color:#60a5fa;">Valid: ${escapeHtml(v.validTillDmy)}</small></td>
                    <td><button class="btn btn-outline sms-btn-sm" onclick="previewStudentIdCard('${escapeHtml(s.id)}')">Preview</button></td>
                </tr>`;
            }).join('')
            : '<tr><td colspan="5" style="text-align:center;padding:20px;color:var(--text-secondary);">No students loaded yet. Click <strong>Sync</strong> in the top bar.</td></tr>';

        const active = list.find(s => String(s.id) === String(SMS_PREVIEW_STUDENT_ID)) || list[0];
        previewBox.innerHTML = active
            ? window.RklcIdCard.renderCollegeIdCardHtml({ mode: 'STUDENT', record: active, collegeProfile: profile, barcodeMode })
            : '<div style="padding:24px;color:var(--text-secondary);">Select a student to preview their ID card.</div>';
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:20px;color:#ef4444;">Error rendering ID cards: ${escapeHtml(err.message)}</td></tr>`;
    }
};

window.previewStudentIdCard = function (id) {
    SMS_PREVIEW_STUDENT_ID = id;
    renderStudentIdCardsView();
};

window.toggleSelectAllStudentIds = function (checked) {
    document.querySelectorAll('.stu-id-chk').forEach(chk => { chk.checked = checked; });
};

window.downloadStudentIdCardsPdf = async function (mode) {
    if (!window.RklcIdCard) return;
    const profile = getCollegeProfile();
    const barcodeMode = document.getElementById('stu-id-barcode-mode')?.value || 'FULL';
    const sheetType = mode === 'SINGLE' ? 'SINGLE' : (document.getElementById('stu-id-sheet-type')?.value || 'A4');
    const filtered = getFilteredIdStudents();

    let toExport = [];
    if (mode === 'SINGLE') {
        const active = filtered.find(s => String(s.id) === String(SMS_PREVIEW_STUDENT_ID)) || filtered[0];
        if (active) toExport = [active];
    } else {
        const checkedIds = Array.from(document.querySelectorAll('.stu-id-chk:checked')).map(c => String(c.value));
        toExport = checkedIds.length > 0 ? filtered.filter(s => checkedIds.includes(String(s.id))) : filtered;
    }

    if (toExport.length === 0) {
        return showToast('No student records selected for PDF download.', 'error');
    }

    showToast('Generating prescribed-size PDF...', 'info');
    try {
        const res = await window.RklcIdCard.downloadIdCardsPdf({
            mode: 'STUDENT',
            records: toExport,
            collegeProfile: profile,
            barcodeMode,
            sheetType
        });
        showToast(`Downloaded ${res.filename} (${res.count} page(s))!`, 'success');
    } catch (err) {
        showToast('PDF export failed: ' + err.message, 'error');
    }
};

window.downloadStudentIdCardsJpeg = async function (mode) {
    if (!window.RklcIdCard) return;
    const profile = getCollegeProfile();
    const barcodeMode = document.getElementById('stu-id-barcode-mode')?.value || 'FULL';
    const sheetType = mode === 'SINGLE' ? 'SINGLE' : (document.getElementById('stu-id-sheet-type')?.value || 'A4');
    const filtered = getFilteredIdStudents();

    let toExport = [];
    if (mode === 'SINGLE') {
        const active = filtered.find(s => String(s.id) === String(SMS_PREVIEW_STUDENT_ID)) || filtered[0];
        if (active) toExport = [active];
    } else {
        const checkedIds = Array.from(document.querySelectorAll('.stu-id-chk:checked')).map(c => String(c.value));
        toExport = checkedIds.length > 0 ? filtered.filter(s => checkedIds.includes(String(s.id))) : filtered;
    }

    if (toExport.length === 0) {
        return showToast('No student records selected for JPEG export.', 'error');
    }

    showToast('Generating 300 DPI JPEG...', 'info');
    try {
        const res = await window.RklcIdCard.downloadIdCardsJpeg({
            mode: 'STUDENT',
            records: toExport,
            collegeProfile: profile,
            barcodeMode,
            sheetType
        });
        showToast(`Downloaded ${res.count} high-resolution 300 DPI JPEG file(s)!`, 'success');
    } catch (err) {
        showToast('JPEG export failed: ' + err.message, 'error');
    }
};

/* --------------------------------------------------------------------------
   11. SHARED UTILITIES
   -------------------------------------------------------------------------- */
function formatInr(n) {
    return 'Rs. ' + Number(n || 0).toLocaleString('en-IN');
}

function escapeHtml(text) {
    return String(text || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function downloadBlobFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function showToast(msg, type = 'info') {
    const el = document.createElement('div');
    el.className = `sms-toast ${type}`;
    const icon = type === 'success' ? 'fa-circle-check' : (type === 'error' ? 'fa-circle-exclamation' : 'fa-circle-info');
    el.innerHTML = `<i class="fas ${icon}"></i> <span>${escapeHtml(msg)}</span>`;
    document.body.appendChild(el);
    setTimeout(() => {
        el.style.opacity = '0';
        setTimeout(() => el.remove(), 300);
    }, 3800);
}

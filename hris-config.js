/**
 * ============================================================================
 * RKLC CLOUD STAFF HRIS — CONFIGURATION, GEO-FENCE & DATE HELPERS
 * ============================================================================
 */
window.RKLC_HRIS_CONFIG = {
    /**
     * Paste your deployed Google Apps Script Web App URL for HRIS_Code.gs below
     * (e.g. "https://script.google.com/macros/s/.../exec"), or set it via the
     * Cloud Setup button on hris.html.
     */
    HRIS_GAS_WEB_APP_URL: "https://script.google.com/macros/s/AKfycbzedN6Y5jjJ_Lc5MtHR1n2AYDAW-xVNWaFz1_Q8vFPf1raIPUU49GjzP384giWXetfK/exec",

    DEFAULT_CAMPUS_GEO: {
        campus_name: "Rashtrakavi Kuvempu College of Law, Kadabagere, Bengaluru",
        latitude: 12.9989892,
        longitude: 77.4418704,
        radius_meters: 250,
        strict_campus_lock_for_staff: true,
        shift_start: "09:00",
        shift_end: "16:00"
    },

    DESIGNATIONS: [
        "Principal",
        "Professor",
        "Associate Professor",
        "Assistant Professor",
        "Assistant Professor (Part-Time)",
        "Librarian",
        "Physical Education Director",
        "Office Superintendent",
        "First Division Assistant (FDA)",
        "Second Division Assistant (SDA)",
        "HR Administrator",
        "Computer Lab Instructor",
        "Attender / Support Staff"
    ]
};

window.hrisHaversineMeters = function (lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const toRad = d => (d * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
};

window.hrisFormatDMY = function (val) {
    if (val === undefined || val === null) return "";
    if (val instanceof Date) {
        if (isNaN(val.getTime())) return "";
        return `${String(val.getDate()).padStart(2, "0")}/${String(val.getMonth() + 1).padStart(2, "0")}/${val.getFullYear()}`;
    }
    const raw = String(val).trim();
    if (!raw) return "";
    const dmy = raw.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:[,\sT].*)?$/);
    if (dmy) return `${dmy[1].padStart(2, "0")}/${dmy[2].padStart(2, "0")}/${dmy[3]}`;
    const ymd = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (ymd) return `${ymd[3]}/${ymd[2]}/${ymd[1]}`;
    const parsed = new Date(raw);
    if (!isNaN(parsed.getTime())) {
        return `${String(parsed.getDate()).padStart(2, "0")}/${String(parsed.getMonth() + 1).padStart(2, "0")}/${parsed.getFullYear()}`;
    }
    return raw;
};

window.hrisFormatDmyInput = function (el) {
    const digits = String(el.value || "").replace(/\D/g, "").slice(0, 8);
    if (digits.length > 4) el.value = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
    else if (digits.length > 2) el.value = `${digits.slice(0, 2)}/${digits.slice(2)}`;
    else el.value = digits;
};

window.hrisIsValidDmy = function (str) {
    const m = String(str || "").trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!m) return false;
    const dd = Number(m[1]), mm = Number(m[2]), yyyy = Number(m[3]);
    if (mm < 1 || mm > 12 || dd < 1 || dd > 31 || yyyy < 1930 || yyyy > 2100) return false;
    const dt = new Date(yyyy, mm - 1, dd);
    return dt.getFullYear() === yyyy && dt.getMonth() === mm - 1 && dt.getDate() === dd;
};

window.hrisMaskSecret = function (val, keepLast = 4) {
    const s = String(val || "").trim();
    if (!s) return "—";
    if (s.length <= keepLast) return s;
    return "•".repeat(s.length - keepLast) + s.slice(-keepLast);
};

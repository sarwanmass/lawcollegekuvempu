/**
 * ============================================================================
 * RKLC CLOUD STUDENT MANAGEMENT SYSTEM — CONFIGURATION & KSLU FEE CIRCULAR
 * Circular Ref: No. KSLU/ Reg/ Acad/ Admn-fee/2025-26/720 (Revised)
 * ============================================================================
 */
window.RKLC_SMS_CONFIG = {
    /**
     * Paste your deployed Google Apps Script Web App URL below before pushing to Netlify
     * (e.g. "https://script.google.com/macros/s/AKfycb.../exec").
     * You can also configure or override this directly from the Cloud Setup modal
     * on the Management Login screen.
     */
    GAS_WEB_APP_URL: "https://script.google.com/macros/s/AKfycbzedN6Y5jjJ_Lc5MtHR1n2AYDAW-xVNWaFz1_Q8vFPf1raIPUU49GjzP384giWXetfK/exec",

    DEFAULT_COLLEGE_PROFILE: {
        college_name: "Rashtrakavi Kuvempu College of Law",
        college_code: "RKLC",
        programme_code: "LLB-3Y",
        affiliation_no: "KSLU/CDC/Affln/2026-27/1092/C",
        sanctioned_intake: "120 (60+60)",
        academic_year: "2026-27",
        address: "No.10, Near Janapriya Apartment, Kadabagere, Bangalore - 562130"
    },

    COURSES: [
        "3-Year LL.B",
        "5-Year B.A. LL.B",
        "5-Year B.B.A. LL.B",
        "5-Year B.Com. LL.B"
    ],

    /**
     * Exact KSLU Fee Heads matching Circular + Proforma-1.
     * In UniFee, ONLY ticked items get considered in Total University Fee!
     * `proforma1Key` maps core statutory heads into Proforma-1 columns;
     * extra circular items (Eligibility, Migration, Transfer, Red Cross) are tracked
     * inside UniFee breakdown & receipt, separate from Proforma-1's 14 columns.
     */
    KSLU_FEE_CIRCULAR_ITEMS: [
        {
            key: "reg_fee",
            label: "Registration Fee",
            circularSl: "1",
            proforma1Key: "reg_fee",
            firstYearOnly: true,
            gmAmount: 2000,
            scStKaAmount: 1000,
            note: "1st Year only (GM: Rs.2000 | KA SC/ST: Rs.1000)"
        },
        {
            key: "adm_fee",
            label: "Admission Fee",
            circularSl: "2",
            proforma1Key: "adm_fee",
            firstYearOnly: false,
            gmAmount: 2800,
            scStKaAmount: 1400,
            note: "1st & Subsequent Year (GM: Rs.2800 | KA SC/ST: Rs.1400)"
        },
        {
            key: "sports_dev_fee",
            label: "Sports Development Fee",
            circularSl: "3",
            proforma1Key: "sports_dev_fee",
            firstYearOnly: false,
            gmAmount: 600,
            scStKaAmount: 600,
            note: "Mandatory all years"
        },
        {
            key: "college_dev_fee",
            label: "College Development Fee",
            circularSl: "4",
            proforma1Key: "college_dev_fee",
            firstYearOnly: false,
            gmAmount: 300,
            scStKaAmount: 300,
            note: "Mandatory all years"
        },
        {
            key: "swf_fee",
            label: "Students Welfare Fund",
            circularSl: "5",
            proforma1Key: "swf_fee",
            firstYearOnly: false,
            gmAmount: 300,
            scStKaAmount: 300,
            note: "Mandatory all years"
        },
        {
            key: "sports_fee",
            label: "Sports Fee",
            circularSl: "6",
            proforma1Key: "sports_fee",
            firstYearOnly: false,
            gmAmount: 360,
            scStKaAmount: 360,
            exemptScStBelow25: true,
            note: "Exempt (Rs.0) for KA SC/ST below Rs.2.50 Lakhs annual income"
        },
        {
            key: "ucg_fee",
            label: "University Career Guidance Fee",
            circularSl: "7",
            proforma1Key: "ucg_fee",
            firstYearOnly: false,
            gmAmount: 300,
            scStKaAmount: 300,
            note: "Mandatory all years"
        },
        {
            key: "saf_fee",
            label: "Students Aid Fund",
            circularSl: "8",
            proforma1Key: "saf_fee",
            firstYearOnly: false,
            gmAmount: 300,
            scStKaAmount: 300,
            note: "Mandatory all years"
        },
        {
            key: "tdwf_fee",
            label: "Teachers Development & Welfare Fund",
            circularSl: "9",
            proforma1Key: "tdwf_fee",
            firstYearOnly: false,
            gmAmount: 480,
            scStKaAmount: 480,
            note: "Mandatory all years"
        },
        {
            key: "youth_fest_fee",
            label: "Youth Festival",
            circularSl: "10",
            proforma1Key: "youth_fest_fee",
            firstYearOnly: false,
            gmAmount: 420,
            scStKaAmount: 420,
            note: "Mandatory all years"
        },
        {
            key: "moot_court_fee",
            label: "Moot Court Fee",
            circularSl: "11",
            proforma1Key: "moot_court_fee",
            firstYearOnly: false,
            gmAmount: 300,
            scStKaAmount: 300,
            note: "Mandatory all years"
        },
        {
            key: "knowledge_net_fee",
            label: "Knowledge Network Fee",
            circularSl: "12",
            proforma1Key: "knowledge_net_fee",
            firstYearOnly: false,
            gmAmount: 420,
            scStKaAmount: 420,
            note: "Mandatory all years"
        },
        {
            key: "special_fee_non_ka",
            label: "Special Fee (Non-Karnataka Student)",
            circularSl: "13A",
            proforma1Key: "special_fee",
            firstYearOnly: true,
            gmAmount: 3000,
            scStKaAmount: 3000,
            note: "1st Year Non-Karnataka Students only"
        },
        {
            key: "special_fee_foreign",
            label: "Special Fee (Foreign Student)",
            circularSl: "13B",
            proforma1Key: "special_fee",
            firstYearOnly: true,
            gmAmount: 10800,
            scStKaAmount: 10800,
            note: "1st Year Foreign Students only"
        },
        {
            key: "elig_karnataka",
            label: "Eligibility Fee — Karnataka University/Boards",
            circularSl: "14A",
            proforma1Key: null,
            firstYearOnly: true,
            gmAmount: 600,
            scStKaAmount: 600,
            note: "Tick if applicable (Circular 14A)"
        },
        {
            key: "elig_non_karnataka",
            label: "Eligibility Fee — Non-Karnataka University/Boards",
            circularSl: "14B",
            proforma1Key: null,
            firstYearOnly: true,
            gmAmount: 4200,
            scStKaAmount: 4200,
            note: "Tick if applicable (Circular 14B)"
        },
        {
            key: "elig_foreign",
            label: "Eligibility Fee — Foreign University/Boards",
            circularSl: "14C",
            proforma1Key: null,
            firstYearOnly: true,
            gmAmount: 19200,
            scStKaAmount: 19200,
            note: "Tick if applicable (Circular 14C)"
        },
        {
            key: "migration_fee",
            label: "Migration Certificate Fee",
            circularSl: "15a",
            proforma1Key: null,
            firstYearOnly: false,
            gmAmount: 1800,
            scStKaAmount: 1800,
            note: "Tick if Migration Certificate required"
        },
        {
            key: "transfer_fee",
            label: "Admission Transfer Fee",
            circularSl: "15b",
            proforma1Key: null,
            firstYearOnly: false,
            gmAmount: 12000,
            scStKaAmount: 12000,
            note: "Tick only for Admission Transfer students"
        },
        {
            key: "red_cross_fee",
            label: "Red Cross Fee",
            circularSl: "15c",
            proforma1Key: null,
            firstYearOnly: false,
            gmAmount: 50,
            scStKaAmount: 50,
            note: "Tick if collected under UniFee"
        },
        {
            key: "penal_fee",
            label: "Penal Fee for Late Admission",
            circularSl: "16",
            proforma1Key: "penal_fee",
            firstYearOnly: false,
            gmAmount: 500,
            scStKaAmount: 500,
            note: "Tick if With Fine / Late Admission applies"
        }
    ],

    /**
     * Exact Proforma-1 Matrix Rows (Page 1 & Page 2 of KSLU Proforma-1)
     */
    PROFORMA1_GROUPS: [
        { section: "Karnataka students", label: "SC - A\nBelow 2.5 Lakhs", domicile: "KARNATAKA", category: "SC-A", income: "BELOW_2.5L" },
        { section: "Karnataka students", label: "SC - B\nBelow 2.5 Lakhs", domicile: "KARNATAKA", category: "SC-B", income: "BELOW_2.5L" },
        { section: "Karnataka students", label: "SC - C\nBelow 2.5 Lakhs", domicile: "KARNATAKA", category: "SC-C", income: "BELOW_2.5L" },
        { section: "Karnataka students", label: "SC - A\nAbove 2.5 Lakhs", domicile: "KARNATAKA", category: "SC-A", income: "2.5L_TO_10L" },
        { section: "Karnataka students", label: "SC - B\nAbove 2.5 Lakhs", domicile: "KARNATAKA", category: "SC-B", income: "2.5L_TO_10L" },
        { section: "Karnataka students", label: "SC - C\nAbove 2.5 Lakhs", domicile: "KARNATAKA", category: "SC-C", income: "2.5L_TO_10L" },
        { section: "Karnataka students", label: "SC - A\nAbove 10 Lakhs", domicile: "KARNATAKA", category: "SC-A", income: "ABOVE_10L" },
        { section: "Karnataka students", label: "SC - B\nAbove 10 Lakhs", domicile: "KARNATAKA", category: "SC-B", income: "ABOVE_10L" },
        { section: "Karnataka students", label: "SC - C\nAbove 10 Lakhs", domicile: "KARNATAKA", category: "SC-C", income: "ABOVE_10L" },
        { section: "Karnataka students", label: "ST\nBelow 2.5 Lakhs", domicile: "KARNATAKA", category: "ST", income: "BELOW_2.5L" },
        { section: "Karnataka students", label: "ST\nAbove 2.5 Lakhs", domicile: "KARNATAKA", category: "ST", income: "2.5L_TO_10L" },
        { section: "Karnataka students", label: "ST\nAbove 10 Lakhs", domicile: "KARNATAKA", category: "ST", income: "ABOVE_10L" },
        { section: "Karnataka students", label: "Cat-I", domicile: "KARNATAKA", category: "Cat-I", income: "ANY" },
        { section: "Karnataka students", label: "2A", domicile: "KARNATAKA", category: "2A", income: "ANY" },
        { section: "Karnataka students", label: "2B", domicile: "KARNATAKA", category: "2B", income: "ANY" },
        { section: "Karnataka students", label: "3A", domicile: "KARNATAKA", category: "3A", income: "ANY" },
        { section: "Karnataka students", label: "3B", domicile: "KARNATAKA", category: "3B", income: "ANY" },
        { section: "Karnataka students", label: "GM", domicile: "KARNATAKA", category: "GM", income: "ANY" },
        { section: "Non-Karnataka students", label: "GM", domicile: "NON_KARNATAKA", category: "ANY", income: "ANY" },
        { section: "Foreign Students", label: "GM", domicile: "FOREIGN", category: "ANY", income: "ANY" }
    ],

    PROFORMA1_FEE_COLUMNS: [
        { key: "reg_fee", label: "Registration fee" },
        { key: "adm_fee", label: "Admission fee" },
        { key: "sports_dev_fee", label: "Sports Development fee" },
        { key: "college_dev_fee", label: "College Development fee" },
        { key: "swf_fee", label: "Students Welfare Fund" },
        { key: "sports_fee", label: "Sports Fee" },
        { key: "ucg_fee", label: "University Career Guidance fee" },
        { key: "saf_fee", label: "Students Aid Fund" },
        { key: "tdwf_fee", label: "Teachers Development & welfare fund" },
        { key: "youth_fest_fee", label: "Youth Festival" },
        { key: "moot_court_fee", label: "Moot Court Fee" },
        { key: "knowledge_net_fee", label: "Knowledge network fee" },
        { key: "penal_fee", label: "Penal Fee for late admission" },
        { key: "special_fee", label: "Special Fee" }
    ]
};

/**
 * Formats any date or ISO timestamp strictly as DD/MM/YYYY with zero timings.
 */
window.formatDateDMY = function (val) {
    if (val === undefined || val === null) return "";
    if (val instanceof Date) {
        if (isNaN(val.getTime())) return "";
        const dd = String(val.getDate()).padStart(2, "0");
        const mm = String(val.getMonth() + 1).padStart(2, "0");
        const yyyy = val.getFullYear();
        return `${dd}/${mm}/${yyyy}`;
    }
    const raw = String(val).trim();
    if (!raw) return "";

    // Already DD/MM/YYYY (optionally with time after space/comma)
    const dmyMatch = raw.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:[,\sT].*)?$/);
    if (dmyMatch) {
        return `${dmyMatch[1].padStart(2, "0")}/${dmyMatch[2].padStart(2, "0")}/${dmyMatch[3]}`;
    }

    // Pure YYYY-MM-DD (avoid UTC shift)
    const ymdMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (ymdMatch) {
        return `${ymdMatch[3]}/${ymdMatch[2]}/${ymdMatch[1]}`;
    }

    // ISO timestamp or Date string -> convert to local date only (no time)
    const parsed = new Date(raw);
    if (!isNaN(parsed.getTime())) {
        const dd = String(parsed.getDate()).padStart(2, "0");
        const mm = String(parsed.getMonth() + 1).padStart(2, "0");
        const yyyy = parsed.getFullYear();
        return `${dd}/${mm}/${yyyy}`;
    }

    // Fallback: strip time segment if present
    return raw.replace(/[T,\s]+\d{1,2}:\d{2}(:\d{2})?.*$/, "").trim();
};

/**
 * Converts stored date / ISO string into YYYY-MM-DD for HTML <input type="date">.
 */
window.toInputDateYMD = function (val) {
    const dmy = window.formatDateDMY(val);
    const m = dmy.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    return m ? `${m[3]}-${m[2]}-${m[1]}` : "";
};

/**
 * Auto-formats typed digits into DD/MM/YYYY inside text date inputs.
 */
window.formatDmyInput = function (el) {
    const digits = String(el.value || "").replace(/\D/g, "").slice(0, 8);
    let out = digits;
    if (digits.length > 4) {
        out = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
    } else if (digits.length > 2) {
        out = `${digits.slice(0, 2)}/${digits.slice(2)}`;
    }
    el.value = out;
};

window.isValidDmyDate = function (str) {
    const m = String(str || "").trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (!m) return false;
    const dd = Number(m[1]), mm = Number(m[2]), yyyy = Number(m[3]);
    if (mm < 1 || mm > 12 || dd < 1 || dd > 31 || yyyy < 1900 || yyyy > 2100) return false;
    const dt = new Date(yyyy, mm - 1, dd);
    return dt.getFullYear() === yyyy && dt.getMonth() === mm - 1 && dt.getDate() === dd;
};

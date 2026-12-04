/**
 * ============================================================================
 * RKLC CLOUD STUDENT MANAGEMENT SYSTEM — KSLU PROFORMA 1–4 GENERATORS
 * Generates exact KSLU Proforma 1, 2, 3, 4 with A3 Landscape Print & Excel (.xls)
 * ============================================================================
 */

function filterStudentsForProforma(course, year, acadYear) {
    return (SMS_STATE.students || []).filter(s => {
        if (course && course !== 'ALL' && s.course !== course) return false;
        if (year && year !== 'ALL' && String(s.study_year) !== String(year)) return false;
        if (acadYear && String(s.academic_year || '').trim() !== String(acadYear).trim()) return false;
        return true;
    }).sort((a, b) => {
        const da = toInputDateYMD(a.date_of_admission || a.created_at) || String(a.created_at || '');
        const db = toInputDateYMD(b.date_of_admission || b.created_at) || String(b.created_at || '');
        return da.localeCompare(db);
    });
}

function resolveProforma1GroupKey(student) {
    const dom = student.domicile_type || 'KARNATAKA';
    if (dom === 'FOREIGN') return 'FOREIGN|ANY|ANY';
    if (dom === 'NON_KARNATAKA') return 'NON_KARNATAKA|ANY|ANY';

    let cat = student.category || 'GM';
    if (cat === 'SC') cat = 'SC-A';
    if (cat === 'OBC' || cat === 'General') cat = 'GM';

    if (['SC-A', 'SC-B', 'SC-C', 'ST'].includes(cat)) {
        const inc = student.income_slab || 'ABOVE_10L';
        return `KARNATAKA|${cat}|${inc}`;
    }
    return `KARNATAKA|${cat}|ANY`;
}

/* --------------------------------------------------------------------------
   PROFORMA-1: CONSOLIDATED STATEMENT OF FEES COLLECTED
   -------------------------------------------------------------------------- */
function buildProforma1Html(forExport = false) {
    const profile = getCollegeProfile();
    const course = document.getElementById('p1-course').value;
    const year = document.getElementById('p1-year').value;
    const acadYear = document.getElementById('p1-acad-year').value.trim() || profile.academic_year;
    const list = filterStudentsForProforma(course, year, acadYear);

    const groups = window.RKLC_SMS_CONFIG.PROFORMA1_GROUPS;
    const feeCols = window.RKLC_SMS_CONFIG.PROFORMA1_FEE_COLUMNS;
    const genders = ['Male', 'Female', 'Transgender'];

    // Build aggregation matrix: groupKey -> gender -> { count, fees: {}, total, minority }
    const matrix = {};
    groups.forEach(g => {
        const gKey = `${g.domicile}|${g.category}|${g.income}`;
        matrix[gKey] = {};
        genders.forEach(gen => {
            const fees = {};
            feeCols.forEach(c => { fees[c.key] = 0; });
            matrix[gKey][gen] = { count: 0, fees, total: 0, minority: 0 };
        });
    });

    const grand = { count: 0, fees: {}, total: 0, minority: 0 };
    feeCols.forEach(c => { grand.fees[c.key] = 0; });

    list.forEach(s => {
        const gKey = resolveProforma1GroupKey(s);
        const gen = genders.includes(s.gender) ? s.gender : 'Male';
        const bucket = (matrix[gKey] && matrix[gKey][gen]) ? matrix[gKey][gen] : matrix['KARNATAKA|GM|ANY'][gen];
        const bd = s.unifee_proforma1_breakdown || {};

        bucket.count += 1;
        grand.count += 1;

        let rowTotal = 0;
        feeCols.forEach(c => {
            const val = Number(bd[c.key] || 0);
            bucket.fees[c.key] += val;
            grand.fees[c.key] += val;
            rowTotal += val;
        });

        bucket.total += rowTotal;
        grand.total += rowTotal;

        if (String(s.is_minority || '').toLowerCase() === 'yes') {
            bucket.minority += 1;
            grand.minority += 1;
        }
    });

    let lastSection = '';
    const rowsHtml = [];

    groups.forEach(g => {
        if (g.section !== lastSection) {
            lastSection = g.section;
            rowsHtml.push(`<tr><td colspan="${4 + feeCols.length}" class="proforma-section-banner">${escapeHtml(g.section)}</td></tr>`);
        }
        const gKey = `${g.domicile}|${g.category}|${g.income}`;
        genders.forEach((gen, gIdx) => {
            const cell = matrix[gKey][gen];
            const particularCell = gIdx === 0
                ? `<td rowspan="3" style="font-weight:700;white-space:pre-line;">${escapeHtml(g.label)}</td>`
                : '';
            const feeCells = feeCols.map(c => `<td class="right">${cell.fees[c.key] || ''}</td>`).join('');
            rowsHtml.push(`
                <tr>
                    ${particularCell}
                    <td>${gen}</td>
                    <td><strong>${cell.count || ''}</strong></td>
                    ${feeCells}
                    <td class="right"><strong>${cell.total || ''}</strong></td>
                    <td>${cell.minority || ''}</td>
                </tr>
            `);
        });
    });

    const grandCells = feeCols.map(c => `<td class="right"><strong>${grand.fees[c.key]}</strong></td>`).join('');

    return `
        <div class="proforma-sheet-title">Proforma-1: Fees collected from the students admitted to the Law Courses</div>
        <div class="proforma-sheet-sub">(Consolidated statement to be submitted at the time of admission approval)</div>
        <div class="proforma-meta-row">
            <span>College Name: ${escapeHtml(profile.college_name)}</span>
            <span>Course: ${escapeHtml(course)}</span>
            <span>Year: ${escapeHtml(year === 'ALL' ? '1,2,3,4,5' : year)}</span>
            <span>Academic Year: ${escapeHtml(acadYear)}</span>
        </div>
        <table class="proforma-grid-table" ${forExport ? 'border="1"' : ''}>
            <thead>
                <tr>
                    <th>Particular</th>
                    <th>Gender</th>
                    <th>NO. OF STUDENTS</th>
                    ${feeCols.map(c => `<th>${escapeHtml(c.label)}</th>`).join('')}
                    <th>TOTAL FEES PAID</th>
                    <th>Out of Minority</th>
                </tr>
            </thead>
            <tbody>
                ${rowsHtml.join('')}
                <tr style="background:#f1f5f9;font-weight:700;">
                    <td colspan="2">Grand Total</td>
                    <td>${grand.count}</td>
                    ${grandCells}
                    <td class="right">${grand.total}</td>
                    <td>${grand.minority}</td>
                </tr>
            </tbody>
        </table>
        <div style="margin-top:10px;font-size:12px;"><strong>Note:</strong> Prepare year wise &amp; course wise statement separately (in excel, A3 size paper only)</div>
        <div class="proforma-footer-sign">
            <span>Date: ${formatDateDMY(new Date())}</span>
            <span style="text-align:center;">Principal<br>(Seal &amp; Signature)</span>
        </div>
    `;
}

window.renderProforma1 = function () {
    const el = document.getElementById('proforma1-preview');
    if (el) el.innerHTML = buildProforma1Html(false);
};

window.exportProforma1Excel = function () {
    exportHtmlAsA3Excel(buildProforma1Html(true), 'KSLU_Proforma_1_Fees_Collected');
};

/* --------------------------------------------------------------------------
   PROFORMA-2: FRESH ADMISSIONS (1ST YEAR) — 10 PER PAGE, TIMES NEW ROMAN 14PT
   -------------------------------------------------------------------------- */
function buildProforma2Html(forExport = false) {
    const profile = getCollegeProfile();
    const course = document.getElementById('p2-course').value;
    const acadYear = document.getElementById('p2-acad-year').value.trim() || profile.academic_year;
    const list = filterStudentsForProforma(course, '1', acadYear);

    const chunkSize = 10;
    const chunks = [];
    for (let i = 0; i < list.length; i += chunkSize) {
        chunks.push(list.slice(i, i + chunkSize));
    }
    if (chunks.length === 0) chunks.push([]);

    const pagesHtml = chunks.map((chunk, pageIdx) => {
        const startSl = pageIdx * chunkSize;
        const bodyRows = chunk.length
            ? chunk.map((s, idx) => {
                const natText = s.domicile_type === 'FOREIGN'
                    ? `${s.nationality || 'Foreign'} (${s.foreign_country || ''}, PP: ${s.foreign_passport_no || ''}, Dt: ${formatDateDMY(s.foreign_passport_date)}, Visa: ${formatDateDMY(s.foreign_visa_valid_upto)}, ${s.foreign_email || ''})`
                    : (s.nationality || 'Indian');
                const eligText = s.eligibility_cert_no ? `${s.eligibility_cert_no} (${formatDateDMY(s.eligibility_cert_date)})` : 'N.A.';
                const pwdText = s.is_divyangjan === 'Yes' ? `Yes (${s.pwd_cert_details || 'Enclosed'})` : 'No';
                return `
                    <tr>
                        <td>${startSl + idx + 1}</td>
                        <td class="left"><strong>${escapeHtml(s.candidate_name)}</strong></td>
                        <td class="left">${escapeHtml(s.father_name)}</td>
                        <td class="left">${escapeHtml(s.mother_name)}</td>
                        <td>${escapeHtml(formatDateDMY(s.dob))}</td>
                        <td>${escapeHtml(s.gender)}</td>
                        <td class="left">${escapeHtml(natText)}</td>
                        <td>${escapeHtml(s.religion)}</td>
                        <td>${escapeHtml(s.category)}</td>
                        <td>${escapeHtml(s.belongs_to_state)}</td>
                        <td>${escapeHtml(s.qualifying_exam_name)}</td>
                        <td class="left">${escapeHtml(s.qualifying_board_university)}</td>
                        <td>${escapeHtml(s.qualifying_marks_obtained)}</td>
                        <td>${escapeHtml(s.qualifying_marks_max)}</td>
                        <td>${escapeHtml(s.qualifying_percentage)}</td>
                        <td>${escapeHtml(eligText)}</td>
                        <td>${escapeHtml(pwdText)}</td>
                        <td>${escapeHtml(formatDateDMY(s.date_of_admission))}</td>
                    </tr>
                `;
            }).join('')
            : `<tr><td colspan="18" style="padding:18px;">No 1st Year Fresh Admissions recorded for ${escapeHtml(course)} (${escapeHtml(acadYear)}).</td></tr>`;

        return `
            <div class="${pageIdx > 0 ? 'proforma-page-break' : ''}">
                <div class="proforma-sheet-title">Proforma-2:-Consolidated admission list separately showing admissions (Fresh Admissions)</div>
                <div class="proforma-sheet-sub">(Consolidated admission statement to be submitted at the time of admission approval)</div>
                <div class="proforma-meta-row">
                    <span>COLLEGE NAME: ${escapeHtml(profile.college_name)}</span>
                    <span>AFFILIATION NOTIFICATION NO.: ${escapeHtml(profile.affiliation_no)}</span>
                </div>
                <div class="proforma-meta-row">
                    <span>COURSE: ${escapeHtml(course)}</span>
                    <span>YEAR: 1ST YEAR</span>
                    <span>INTAKE SANCTIONED: ${escapeHtml(profile.sanctioned_intake)}</span>
                    <span>ADMITTED: ${list.length}</span>
                    <span>YEAR: ${escapeHtml(acadYear)}</span>
                </div>
                <table class="proforma-grid-table p2-font14" ${forExport ? 'border="1"' : ''}>
                    <thead>
                        <tr>
                            <th>Sl. No</th>
                            <th>Name of the candidate (as in qualifying exam marks card) IN BLOCK LETTERS</th>
                            <th>Father's Name</th>
                            <th>Mother's Name</th>
                            <th>Date of Birth</th>
                            <th>Gender</th>
                            <th>Nationality (If foreign student Mention country, Passport No. &amp; Date, Visa Valid up to, mail ID)</th>
                            <th>Religion</th>
                            <th>Category - SC-A, SC-B, SC-C / ST / Cat-1 / 2A / 2B / 3A / 3B / (OBC) / GM</th>
                            <th>Belongs to which state</th>
                            <th>Name of the qualifying examination passed (BA/B.Com/B.Sc.etc)</th>
                            <th>Name of the Board/ University</th>
                            <th>Total no. of Marks obtained</th>
                            <th>Total no. of Marks prescribed</th>
                            <th>% of marks secured</th>
                            <th>Eligibility certificate No and date (Photo copy should be enclosed)</th>
                            <th>Divyangjan (Photo copy of PWD certificate should be enclosed)</th>
                            <th>Date of admission</th>
                        </tr>
                    </thead>
                    <tbody>${bodyRows}</tbody>
                </table>
                <div style="margin-top:10px;font-size:12px;">
                    <strong>NOTE:</strong> 1) per page 10 students name entry only, Font- Times New Roman, Font size 14 | 2) Prepare course wise proforma separately | 3) Continuous Sl. No (without, with &amp; special fine) | 4) Sorted as per date of admission | 5) A3 size paper only (Page ${pageIdx + 1} of ${chunks.length})
                </div>
                <div class="proforma-footer-sign">
                    <span>Date: ${new Date().toLocaleDateString('en-IN')}</span>
                    <span style="text-align:center;">Principal<br>(Seal &amp; Signature)</span>
                </div>
            </div>
        `;
    }).join('');

    return pagesHtml;
}

window.renderProforma2 = function () {
    const el = document.getElementById('proforma2-preview');
    if (el) el.innerHTML = buildProforma2Html(false);
};

window.exportProforma2Excel = function () {
    exportHtmlAsA3Excel(buildProforma2Html(true), 'KSLU_Proforma_2_Fresh_Admissions');
};

/* --------------------------------------------------------------------------
   PROFORMA-3: SUBSEQUENT YEAR ADMISSIONS (2/3/4/5 YEAR)
   -------------------------------------------------------------------------- */
function buildProforma3Html(forExport = false) {
    const profile = getCollegeProfile();
    const course = document.getElementById('p3-course').value;
    const year = document.getElementById('p3-year').value;
    const acadYear = document.getElementById('p3-acad-year').value.trim() || profile.academic_year;

    const list = filterStudentsForProforma(course, year, acadYear).filter(s => String(s.study_year) !== '1');

    const bodyRows = list.length
        ? list.map((s, idx) => {
            const natText = s.domicile_type === 'FOREIGN'
                ? `${s.nationality || 'Foreign'} (${s.foreign_country || ''}, PP: ${s.foreign_passport_no || ''}, Visa: ${formatDateDMY(s.foreign_visa_valid_upto)})`
                : (s.nationality || 'Indian');
            const pwdText = s.is_divyangjan === 'Yes' ? `Yes (${s.pwd_cert_details || 'Enclosed'})` : 'No';
            return `
                <tr>
                    <td>${idx + 1}</td>
                    <td class="left"><strong>${escapeHtml(s.candidate_name)}</strong></td>
                    <td>${escapeHtml(s.admission_reg_no)}</td>
                    <td>${escapeHtml(s.gender)}</td>
                    <td class="left">${escapeHtml(natText)}</td>
                    <td>${escapeHtml(s.prev_sem_odd_passed || '—')}</td>
                    <td>${escapeHtml(s.prev_sem_even_passed || '—')}</td>
                    <td>${escapeHtml(s.promotional_eligibility || 'Yes')}</td>
                    <td>${escapeHtml(pwdText)}</td>
                    <td>${escapeHtml(s.transfer_kslu_perm_no_date || 'N.A.')}</td>
                </tr>
            `;
        }).join('')
        : `<tr><td colspan="10" style="padding:18px;">No Subsequent Year Admissions recorded for ${escapeHtml(course)} (Year ${escapeHtml(year)}).</td></tr>`;

    return `
        <div class="proforma-sheet-title">Proforma-3:-Consolidated admission list separately showing admissions</div>
        <div class="proforma-sheet-sub">(Consolidated admission statement to be submitted at the time of admission approval) — (Only for Subsequent year admissions)</div>
        <div class="proforma-meta-row">
            <span>College Name: ${escapeHtml(profile.college_name)}</span>
            <span>Course: ${escapeHtml(course)}</span>
            <span>Year: ${escapeHtml(year === 'ALL' ? '2/3/4/5' : year)} (2/3/4/5 yrs LL.B. Course)</span>
            <span>Year: ${escapeHtml(acadYear)}</span>
        </div>
        <table class="proforma-grid-table" ${forExport ? 'border="1"' : ''}>
            <thead>
                <tr>
                    <th rowspan="2">Sl. No</th>
                    <th rowspan="2">Name of the candidate (as in last exam marks card) IN BLOCK LETTERS</th>
                    <th rowspan="2">Registration Number</th>
                    <th rowspan="2">Gender</th>
                    <th rowspan="2">Nationality (If foreign student Mention country, Passport No. &amp; Date, Visa Valid up to, mail ID)</th>
                    <th colspan="2">Marks cards of all previous semesters to be enclosed and total number of subjects passed in last year.</th>
                    <th rowspan="2">Whether student has the promotional eligibility (Yes/No)</th>
                    <th rowspan="2">Divyangjan (Photo copy of PWD certificate should be enclosed)</th>
                    <th rowspan="2">Admission Transfer KSLU Permission letter no. &amp; date (certificate should be enclosed)</th>
                </tr>
                <tr>
                    <th>1/3/5/7 sem</th>
                    <th>2/4/6/8 sem</th>
                </tr>
            </thead>
            <tbody>${bodyRows}</tbody>
        </table>
        <div style="margin-top:10px;font-size:12px;">
            <strong>Note:</strong> 1) Prepare year wise and course wise proforma separately | 2) Continuous Sl. No (without, with &amp; special fine) | 3) Prepare A3 size paper only
        </div>
        <div class="proforma-footer-sign">
            <span>Date: ${formatDateDMY(new Date())}</span>
            <span style="text-align:center;">Principal<br>(Seal &amp; Signature)</span>
        </div>
    `;
}

window.renderProforma3 = function () {
    const el = document.getElementById('proforma3-preview');
    if (el) el.innerHTML = buildProforma3Html(false);
};

window.exportProforma3Excel = function () {
    exportHtmlAsA3Excel(buildProforma3Html(true), 'KSLU_Proforma_3_Subsequent_Admissions');
};

/* --------------------------------------------------------------------------
   PROFORMA-4: CONSOLIDATED PAYMENT DETAILS OF SBI COLLECT
   -------------------------------------------------------------------------- */
function buildProforma4Html(forExport = false) {
    const profile = getCollegeProfile();
    const acadYear = profile.academic_year || '2026-27';
    const challans = SMS_STATE.challans || [];
    const showDeleteCol = !forExport && isPrincipal();

    let totalStudents = 0;
    let totalAmount = 0;

    const bodyRows = challans.length
        ? challans.map((c, idx) => {
            totalStudents += Number(c.no_of_students || 0);
            totalAmount += Number(c.amount || 0);
            return `
                <tr>
                    <td>${idx + 1}</td>
                    <td><strong>${escapeHtml(c.challan_ref_no)}</strong></td>
                    <td>${escapeHtml(formatDateDMY(c.dated))}</td>
                    <td>${escapeHtml(c.course)}</td>
                    <td>${escapeHtml(c.study_year)}</td>
                    <td>${Number(c.no_of_students || 0)}</td>
                    <td class="right"><strong>${Number(c.amount || 0).toLocaleString('en-IN')}</strong></td>
                    ${showDeleteCol ? `<td><button class="btn btn-outline sms-btn-sm" style="color:#dc2626;border-color:#dc2626;" onclick="principalDeleteChallan('${escapeHtml(c.id)}')">Delete</button></td>` : ''}
                </tr>
            `;
        }).join('')
        : `<tr><td colspan="${showDeleteCol ? 8 : 7}" style="padding:18px;">No SBI Collect Challans recorded yet.</td></tr>`;

    return `
        <div class="proforma-sheet-title">Proforma-4: CONSOLIDATED PAYMENT DETAILS OF SBI COLLECT FOR ${escapeHtml(acadYear)}</div>
        <div class="proforma-sheet-sub">PAYMENT OF DETAILS OF SBI COLLECT FOR ${escapeHtml(acadYear)} — ${escapeHtml(profile.college_name)}</div>
        <table class="proforma-grid-table" style="margin-top:12px;" ${forExport ? 'border="1"' : ''}>
            <thead>
                <tr>
                    <th>Sl. No.</th>
                    <th>CHALLAN REFERENCE NO.</th>
                    <th>DATED</th>
                    <th>COURSE</th>
                    <th>YEAR</th>
                    <th>NO. OF STUDENTS</th>
                    <th>AMOUNT</th>
                    ${showDeleteCol ? '<th>Principal Action</th>' : ''}
                </tr>
            </thead>
            <tbody>
                ${bodyRows}
                <tr style="background:#f1f5f9;font-weight:700;">
                    <td colspan="5">Grand Total</td>
                    <td>${totalStudents}</td>
                    <td class="right">${totalAmount.toLocaleString('en-IN')}</td>
                    ${showDeleteCol ? '<td></td>' : ''}
                </tr>
            </tbody>
        </table>
        <div class="proforma-footer-sign">
            <span>Date: ${formatDateDMY(new Date())}</span>
            <span style="text-align:center;">Principal<br>(Seal &amp; Signature)</span>
        </div>
    `;
}

window.renderProforma4 = function () {
    const el = document.getElementById('proforma4-preview');
    if (el) el.innerHTML = buildProforma4Html(false);

    const recEl = document.getElementById('proforma4-reconcile-bar');
    if (recEl) {
        const totalUniFee = (SMS_STATE.students || []).reduce((a, s) => a + Number(s.unifee_total_considered || 0), 0);
        const totalSbi = (SMS_STATE.challans || []).reduce((a, c) => a + Number(c.amount || 0), 0);
        const diff = totalUniFee - totalSbi;
        recEl.innerHTML = `
            <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;align-items:center;">
                <div><strong>Total Students Admitted:</strong> ${(SMS_STATE.students || []).length}</div>
                <div><strong>Total Ticked UniFee Collected:</strong> ${formatInr(totalUniFee)}</div>
                <div><strong>Total SBI Collect Remitted:</strong> ${formatInr(totalSbi)}</div>
                <div><strong>Difference:</strong> <span style="font-weight:700;color:${diff === 0 ? '#10b981' : '#f59e0b'};">${formatInr(diff)}</span></div>
            </div>
        `;
    }
};

window.exportProforma4Excel = function () {
    exportHtmlAsA3Excel(buildProforma4Html(true), 'KSLU_Proforma_4_SBI_Collect');
};

/* --------------------------------------------------------------------------
   SHARED A3 LANDSCAPE PRINT & EXCEL (.XLS) EXPORTERS
   -------------------------------------------------------------------------- */
window.printProforma = function (containerId, title) {
    const contentEl = document.getElementById(containerId);
    if (!contentEl) return;
    const html = `<!DOCTYPE html><html><head><title>${escapeHtml(title)}</title>
    <style>
        @page { size: A3 landscape; margin: 8mm; }
        body { font-family: "Times New Roman", Times, serif; color: #000; margin: 0; }
        .proforma-sheet-title { text-align: center; font-weight: 700; font-size: 16px; margin-bottom: 3px; text-decoration: underline; }
        .proforma-sheet-sub { text-align: center; font-style: italic; font-size: 13px; margin-bottom: 10px; }
        .proforma-meta-row { display: flex; justify-content: space-between; font-weight: 700; font-size: 13px; margin-bottom: 6px; }
        .proforma-grid-table { width: 100%; border-collapse: collapse; font-size: 11px; }
        .proforma-grid-table.p2-font14 { font-size: 14px; }
        .proforma-grid-table th, .proforma-grid-table td { border: 1px solid #000; padding: 4px; text-align: center; vertical-align: middle; }
        .proforma-grid-table th { background: #f1f5f9; }
        .proforma-grid-table td.left { text-align: left; }
        .proforma-grid-table td.right { text-align: right; }
        .proforma-section-banner { background: #e2e8f0; font-weight: 700; text-align: left !important; padding-left: 8px !important; }
        .proforma-footer-sign { display: flex; justify-content: space-between; margin-top: 26px; font-size: 13px; font-weight: 700; }
        .proforma-page-break { page-break-before: always; }
    </style></head><body>${contentEl.innerHTML}
    <script>window.onload = () => setTimeout(() => window.print(), 300);<\/script></body></html>`;
    const w = window.open('', '_blank');
    w.document.write(html);
    w.document.close();
};

function exportHtmlAsA3Excel(innerHtml, baseFilename) {
    const excelDoc = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office"
              xmlns:x="urn:schemas-microsoft-com:office:excel"
              xmlns="http://www.w3.org/TR/REC-html40">
        <head>
            <meta charset="UTF-8">
            <!--[if gte mso 9]><xml>
            <x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet>
            <x:Name>KSLU_Proforma</x:Name>
            <x:WorksheetOptions>
                <x:Print><x:ValidPrinterInfo/><x:PaperSizeIndex>8</x:PaperSizeIndex></x:Print>
                <x:PageSetup><x:Layout x:Orientation="Landscape"/></x:PageSetup>
            </x:WorksheetOptions>
            </x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook>
            </xml><![endif]-->
            <style>
                body, table, th, td { font-family: "Times New Roman", Times, serif; }
                table { border-collapse: collapse; }
                th, td { border: 1px solid #000000; padding: 4px; }
                .p2-font14 { font-size: 14pt; }
            </style>
        </head>
        <body>${innerHtml}</body>
        </html>`;
    downloadBlobFile(excelDoc, `${baseFilename}_${new Date().toISOString().slice(0, 10)}.xls`, 'application/vnd.ms-excel');
}

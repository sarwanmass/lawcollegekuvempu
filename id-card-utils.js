/**
 * ============================================================================
 * RKLC SHARED ID CARD & CODE 128B BARCODE GENERATOR
 * Used by both Student Management (admin.html) & Staff HRIS (hris.html)
 * ============================================================================
 */
(function (global) {
    const CODE128_PATTERNS = [
        '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
        '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
        '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
        '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
        '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
        '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
        '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
        '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
        '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
        '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
        '114131', '311141', '411131', '211412', '211214', '211232', '2331112'
    ];

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function encodeCode128BSvg(input, height = 34, labelText = null) {
        const sanitized = String(input || 'RKLC')
            .replace(/[^\x20-\x7E]/g, ' ')
            .trim() || 'RKLC';

        const values = [104]; // Start Code B
        let checksum = 104;

        for (let i = 0; i < sanitized.length; i++) {
            const code = sanitized.charCodeAt(i) - 32;
            values.push(code);
            checksum += code * (i + 1);
        }

        values.push(checksum % 103);
        values.push(106); // Stop

        const quietZone = 8;
        let cursor = quietZone;
        const rects = [];

        for (const val of values) {
            const pattern = CODE128_PATTERNS[val];
            for (let j = 0; j < pattern.length; j++) {
                const w = Number(pattern[j]);
                if (j % 2 === 0) {
                    rects.push(`<rect x="${cursor}" y="1" width="${w}" height="${height - 2}" fill="#0f172a" />`);
                }
                cursor += w;
            }
        }

        const totalModules = cursor + quietZone;
        const displayLabel = escapeHtml(labelText || sanitized);

        return `
            <div style="width:100%;text-align:center;">
                <svg viewBox="0 0 ${totalModules} ${height}" preserveAspectRatio="none"
                     style="width:100%;height:${height}px;display:block;background:#ffffff;"
                     aria-label="Barcode ${displayLabel}">
                    <rect x="0" y="0" width="${totalModules}" height="${height}" fill="#ffffff" />
                    ${rects.join('')}
                </svg>
                <div style="font-size:5.8px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#0f172a;letter-spacing:0.03em;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                    ${displayLabel}
                </div>
            </div>
        `;
    }

    function normalizeDrivePhoto(url) {
        const str = String(url || '').trim();
        if (!str) return '';
        if (str.startsWith('data:') || str.startsWith('assets/')) return str;
        const match = str.match(/[?&]id=([a-zA-Z0-9_-]+)/) || str.match(/\/d\/([a-zA-Z0-9_-]+)/);
        if (match && str.includes('drive.google.com')) {
            return `https://drive.google.com/thumbnail?id=${match[1]}&sz=w400`;
        }
        return str;
    }

    function formatCloudAddress(rawJson, fallback = 'Kadabagere, Bangalore - 562130') {
        if (!rawJson) return fallback;
        if (typeof rawJson === 'string') {
            const trimmed = rawJson.trim();
            if (!trimmed) return fallback;
            if (trimmed.startsWith('{')) {
                try {
                    const obj = JSON.parse(trimmed);
                    return [obj.line1, obj.line2, obj.area, obj.city, obj.district, obj.state, obj.pincode || obj.pin]
                        .filter(Boolean).join(', ') || fallback;
                } catch (_) {
                    return trimmed;
                }
            }
            return trimmed;
        }
        if (typeof rawJson === 'object') {
            return [rawJson.line1, rawJson.line2, rawJson.city, rawJson.state, rawJson.pincode || rawJson.pin]
                .filter(Boolean).join(', ') || fallback;
        }
        return fallback;
    }

    function calculateCourseValidTill(academicYearOrDate, courseName = '3-Year LL.B') {
        const duration = String(courseName || '').includes('5') ? 5 : 3;
        const m = String(academicYearOrDate || '2026').match(/\d{4}/);
        const startYear = m ? Number(m[0]) : 2026;
        return {
            startYear,
            endYear: startYear + duration,
            duration,
            validTillDmy: `31/07/${startYear + duration}`,
            validTillIso: `${startYear + duration}-07-31`
        };
    }

    function getInitials(name) {
        return String(name || 'RK')
            .replace(/^(Prof\.|Dr\.|Adv\.|Sri|Smt\.)\s+/gi, '')
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map(w => (w[0] || '').toUpperCase())
            .join('');
    }

    function renderCollegeIdCardHtml({ mode = 'STUDENT', record, collegeProfile = {}, barcodeMode = 'FULL', customValidTill = '' }) {
        if (!record) return '';
        const isStudent = mode === 'STUDENT';

        const collegeName = (collegeProfile.college_name || 'RASHTRAKAVI KUVEMPU COLLEGE OF LAW').toUpperCase();
        const collegeAddress = collegeProfile.address || 'No.10, Near Janapriya Apartment, Kadabagere, Bangalore - 562130';
        const collegeSubtitle = 'Affiliated to Karnataka State Law University \u2022 Recognized by Govt. of Karnataka \u2022 Approved by Bar Council of India';

        const fullName = isStudent ? (record.candidate_name || record.full_name || '\u2014') : (record.full_name || '\u2014');
        const idNumber = isStudent
            ? (record.roll_no || record.admission_reg_no || record.application_no || record.id || 'PENDING')
            : (record.emp_id || 'PENDING');

        const course = record.course || '3-Year LL.B';
        const validityInfo = calculateCourseValidTill(record.academic_year || record.date_of_admission || '2026-27', course);
        const validTill = customValidTill
            || (isStudent ? validityInfo.validTillDmy : (record.id_valid_till || (String(record.staff_type || '').includes('Visiting') ? '30/06/2027' : '31/07/2029')));

        const address = isStudent
            ? formatCloudAddress(record.present_address_json || record.permanent_address_json || record.address)
            : (record.present_address || record.permanent_address || 'Kadabagere, Bangalore - 562130');

        const contactInfo = isStudent
            ? [record.mobile, record.email].filter(Boolean).join(' | ')
            : [record.mobile, record.official_email].filter(Boolean).join(' | ');

        const photoUrl = normalizeDrivePhoto(record.photo_drive_url || record.photo_data_url || '');
        const initials = getInitials(fullName);

        const fullBarcodePayload = isStudent
            ? `RKLC|STU|${idNumber}|${fullName}|${course}|VT:${validTill}|${record.mobile || ''}`
            : `RKLC|FAC|${idNumber}|${fullName}|${record.designation || ''}|VT:${validTill}|${record.mobile || ''}`;
        const barcodeVal = barcodeMode === 'ID_ONLY' ? idNumber : fullBarcodePayload;

        const detailRows = isStudent
            ? [
                ['Student Name', `<strong>${escapeHtml(fullName)}</strong>`],
                ['Roll Number', `<strong style="font-family:ui-monospace,monospace;">${escapeHtml(idNumber)}</strong>`],
                ['Course', `<strong>${escapeHtml(course)}</strong> (${validityInfo.startYear}\u2013${validityInfo.endYear})`],
                ['Valid Till', `<strong style="color:#b91c1c;">${escapeHtml(validTill)}</strong>`],
                ['Address', `<span style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${escapeHtml(address)}</span>`],
                ['Contact', `<strong>${escapeHtml(contactInfo || '\u2014')}</strong>`]
              ]
            : [
                ['Faculty Name', `<strong>${escapeHtml(fullName)}</strong>`],
                ['Employee ID', `<strong style="font-family:ui-monospace,monospace;">${escapeHtml(idNumber)}</strong>`],
                ['Designation', `<strong>${escapeHtml(record.designation || 'Faculty')}</strong>`],
                ['Department', escapeHtml(record.department || 'Law Faculty')],
                ['Valid Till', `<strong style="color:#b91c1c;">${escapeHtml(validTill)}</strong>`],
                ['Address', `<span style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${escapeHtml(address)}</span>`],
                ['Contact', `<strong>${escapeHtml(contactInfo || '\u2014')}</strong>`]
              ];

        const detailsGridHtml = detailRows.map(([lbl, val]) => `
            <div style="color:#475569;font-weight:700;text-align:left;white-space:nowrap;">${lbl}:</div>
            <div style="color:#0f172a;text-align:left;word-break:break-word;min-width:0;">${val}</div>
        `).join('');

        return `
        <div class="rklc-id-card" style="width:2.125in;height:3.375in;box-sizing:border-box;background:#ffffff;border:1.5px solid #1d4ed8;border-radius:8px;overflow:hidden;box-shadow:0 6px 18px rgba(5,9,20,0.22);font-family:'Inter',-apple-system,sans-serif;text-align:left;break-inside:avoid;page-break-inside:avoid;color:#0f172a;display:flex;flex-direction:column;justify-content:space-between;">
            <!-- Top Header: Centered Emblem + College Name + Recognition + Address -->
            <div style="background:linear-gradient(135deg,#050914 0%,#0d1e38 100%);color:#ffffff;padding:5px 6px 4px;border-bottom:2px solid #2563eb;text-align:center;">
                <div style="display:flex;justify-content:center;align-items:center;gap:5px;">
                    <img src="assets/images/branding/college_emblem.png" alt="RKLC Emblem"
                         style="width:22px;height:22px;border-radius:50%;background:#ffffff;padding:1px;border:1.5px solid #2563eb;box-shadow:0 0 6px rgba(212,175,55,0.65);object-fit:contain;flex-shrink:0;" />
                    <div style="font-family:'Outfit',sans-serif;font-size:7.6px;font-weight:800;letter-spacing:0.02em;color:#ffffff;line-height:1.12;text-align:center;">
                        ${escapeHtml(collegeName)}
                    </div>
                </div>
                <div style="font-size:5.1px;color:#93c5fd;margin-top:2px;line-height:1.15;text-align:center;">
                    ${escapeHtml(collegeSubtitle)}
                </div>
                <div style="font-size:5.1px;color:#e2d1b9;margin-top:2px;line-height:1.15;text-align:center;">
                    ${escapeHtml(collegeAddress)} &bull; Ph: 9886129222
                </div>
            </div>

            <!-- Card Type Strip -->
            <div style="background:#f1f5f9;color:#1e3a8a;text-align:center;font-size:6.8px;font-weight:800;letter-spacing:0.12em;padding:2px 4px;border-bottom:1px solid #cbd5e1;">
                ${isStudent ? 'STUDENT ID CARD' : 'FACULTY IDENTITY CARD'}
            </div>

            <!-- Centered Framed Portrait Photo -->
            <div style="padding:4px 6px;display:flex;justify-content:center;background:#ffffff;">
                <div style="width:60px;height:68px;border:1.2px solid #0f172a;border-radius:3px;overflow:hidden;background:#f8fafc;display:flex;align-items:center;justify-content:center;">
                    ${photoUrl
                        ? `<img src="${escapeHtml(photoUrl)}" alt="${escapeHtml(fullName)}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" style="width:100%;height:100%;object-fit:cover;" />
                           <div style="display:none;width:100%;height:100%;flex-direction:column;align-items:center;justify-content:center;color:#1e3a8a;font-weight:800;font-size:16px;">${escapeHtml(initials)}<span style="font-size:6px;color:#64748b;margin-top:2px;">PHOTO</span></div>`
                        : `<div style="display:flex;width:100%;height:100%;flex-direction:column;align-items:center;justify-content:center;color:#1e3a8a;font-weight:800;font-size:16px;">${escapeHtml(initials)}<span style="font-size:6px;color:#64748b;margin-top:2px;">PHOTO</span></div>`
                    }
                </div>
            </div>

            <!-- Royal Blue Highlight Name Banner -->
            <div style="background:linear-gradient(135deg,#1d4ed8 0%,#0f3d91 100%);color:#ffffff;padding:4px 7px;text-align:center;border-top:1.5px solid #93c5fd;">
                <div style="font-family:'Outfit',sans-serif;font-size:8.4px;font-weight:800;letter-spacing:0.02em;text-transform:uppercase;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                    ${escapeHtml(fullName)}
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;margin-top:2px;font-size:6.6px;font-weight:700;color:#e0f2fe;">
                    <span style="font-family:ui-monospace,monospace;">Roll: ${escapeHtml(idNumber)}</span>
                    <span>${isStudent ? escapeHtml(course) : escapeHtml(record.designation || 'Faculty')}</span>
                </div>
                <div style="margin-top:1.5px;font-size:6.5px;font-weight:700;color:#fde68a;">
                    Valid Till: ${escapeHtml(validTill)}
                </div>
            </div>

            <!-- Left-Aligned Single-Side Details Block -->
            <div style="padding:4px 7px 2px;display:grid;grid-template-columns:52px 1fr;gap:1.5px 4px;font-size:6.4px;line-height:1.22;text-align:left;background:#ffffff;flex:1;">
                ${detailsGridHtml}
            </div>

            <!-- Principal Signature Row -->
            <div style="padding:1px 7px 2px;display:flex;justify-content:space-between;align-items:flex-end;font-size:5.6px;color:#475569;text-align:left;">
                <span>${isStudent ? `Batch ${validityInfo.startYear} (${validityInfo.duration}-Yr)` : (record.bar_council_no ? `BCI: ${escapeHtml(record.bar_council_no)}` : 'Authorized Staff')}</span>
                <div style="text-align:center;">
                    <img src="assets/images/branding/principal_signature.png" alt="Principal Signature"
                         style="height:18px;width:auto;display:block;margin:0 auto 1px;" />
                    <div style="border-top:0.8px solid #64748b;padding-top:1px;font-weight:700;color:#0f172a;font-size:5.8px;">Principal</div>
                </div>
            </div>

            <!-- Full-Width Code 128 Barcode -->
            <div style="background:#f8fafc;border-top:1px dashed #cbd5e1;padding:3px 6px 2px;">
                ${encodeCode128BSvg(barcodeVal, 17, barcodeVal)}
            </div>
        </div>`;
    }

    global.RklcIdCard = {
        encodeCode128BSvg,
        calculateCourseValidTill,
        renderCollegeIdCardHtml,
        formatCloudAddress,
        normalizeDrivePhoto
    };
})(window);

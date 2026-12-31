/**
 * ============================================================================
 * RKLC SHARED ID CARD, SHEET IMPOSITION (A4 / 12x18), 300-DPI JPEG & PDF ENGINE
 * Fixed Card Size: 2.125 x 3.375 inches (Vertical Portrait, Single-Sided)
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

    const SHEET_PRESETS = {
        SINGLE: {
            id: 'SINGLE',
            label: 'Individual Card (2.125 x 3.375 in)',
            pageCss: '2.35in 3.6in',
            widthIn: 2.125,
            heightIn: 3.375,
            cols: 1,
            rows: 1,
            perPage: 1,
            gapXIn: 0,
            gapYIn: 0,
            marginXIn: 0,
            marginYIn: 0
        },
        A4: {
            id: 'A4',
            label: 'A4 Sheet (Fits 9 Cards: 3 x 3)',
            pageCss: 'A4 portrait',
            widthIn: 8.27,
            heightIn: 11.69,
            cols: 3,
            rows: 3,
            perPage: 9,
            gapXIn: 0.24,
            gapYIn: 0.22,
            marginXIn: 0.70,
            marginYIn: 0.56
        },
        '12X18': {
            id: '12X18',
            label: '12 x 18" Sheet (Fits 25 Cards: 5 x 5)',
            pageCss: '12in 18in portrait',
            widthIn: 12,
            heightIn: 18,
            cols: 5,
            rows: 5,
            perPage: 25,
            gapXIn: 0.16,
            gapYIn: 0.14,
            marginXIn: 0.36,
            marginYIn: 0.28
        }
    };

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function encodeCode128Bars(input) {
        const sanitized = String(input || 'RKLC')
            .replace(/[^\x20-\x7E]/g, ' ')
            .trim() || 'RKLC';

        const values = [104];
        let checksum = 104;
        for (let i = 0; i < sanitized.length; i++) {
            const code = sanitized.charCodeAt(i) - 32;
            values.push(code);
            checksum += code * (i + 1);
        }
        values.push(checksum % 103);
        values.push(106);

        const quietZone = 8;
        let cursor = quietZone;
        const bars = [];
        for (const val of values) {
            const pattern = CODE128_PATTERNS[val];
            for (let j = 0; j < pattern.length; j++) {
                const w = Number(pattern[j]);
                if (j % 2 === 0) bars.push({ x: cursor, width: w });
                cursor += w;
            }
        }
        return { bars, totalModules: cursor + quietZone, sanitized };
    }

    function encodeCode128BSvg(input, height = 17, labelText = null) {
        const { bars, totalModules, sanitized } = encodeCode128Bars(input);
        const rects = bars.map(b => `<rect x="${b.x}" y="1" width="${b.width}" height="${height - 2}" fill="#0f172a" />`);
        const displayLabel = escapeHtml(labelText || sanitized);

        return `
            <div style="width:100%;text-align:center;">
                <svg viewBox="0 0 ${totalModules} ${height}" preserveAspectRatio="none"
                     style="width:100%;height:${height}px;display:block;background:#ffffff;"
                     aria-label="Barcode ${displayLabel}">
                    <rect x="0" y="0" width="${totalModules}" height="${height}" fill="#ffffff" />
                    ${rects.join('')}
                </svg>
                <div style="font-size:5.6px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#0f172a;letter-spacing:0.03em;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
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

    function extractCardFields({ mode = 'STUDENT', record, collegeProfile = {}, barcodeMode = 'FULL', customValidTill = '' }) {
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

        return {
            isStudent,
            collegeName,
            collegeAddress,
            collegeSubtitle,
            fullName,
            idNumber,
            course,
            validityInfo,
            validTill,
            address,
            contactInfo,
            photoUrl,
            initials,
            barcodeVal
        };
    }

    function renderCollegeIdCardHtml({ mode = 'STUDENT', record, collegeProfile = {}, barcodeMode = 'FULL', customValidTill = '' }) {
        if (!record) return '';
        const d = extractCardFields({ mode, record, collegeProfile, barcodeMode, customValidTill });

        const detailRows = d.isStudent
            ? [
                ['Student Name', `<strong>${escapeHtml(d.fullName)}</strong>`],
                ['Roll Number', `<strong style="font-family:ui-monospace,monospace;">${escapeHtml(d.idNumber)}</strong>`],
                ['Course', `<strong>${escapeHtml(d.course)}</strong> (${d.validityInfo.startYear}\u2013${d.validityInfo.endYear})`],
                ['Valid Till', `<strong style="color:#b91c1c;">${escapeHtml(d.validTill)}</strong>`],
                ['Address', `<span style="display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${escapeHtml(d.address)}</span>`],
                ['Contact', `<strong>${escapeHtml(d.contactInfo || '\u2014')}</strong>`]
              ]
            : [
                ['Employee ID', `<strong style="font-family:ui-monospace,monospace;">${escapeHtml(d.idNumber)}</strong>`],
                ['Department', escapeHtml(record.department || 'Law Faculty')],
                ['Valid Till', `<strong style="color:#b91c1c;">${escapeHtml(d.validTill)}</strong>`],
                ['Address', `<span style="display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;">${escapeHtml(d.address)}</span>`],
                ['Contact', `<strong>${escapeHtml(d.contactInfo || '\u2014')}</strong>`]
              ];

        const detailsGridHtml = detailRows.map(([lbl, val]) => `
            <div style="color:#475569;font-weight:700;text-align:left;white-space:nowrap;">${lbl}:</div>
            <div style="color:#0f172a;text-align:left;word-break:break-word;min-width:0;">${val}</div>
        `).join('');

        return `
        <div class="rklc-id-card" style="width:2.125in;height:3.375in;box-sizing:border-box;background:#ffffff;border:1.5px solid #1d4ed8;border-radius:8px;overflow:hidden;box-shadow:0 6px 18px rgba(5,9,20,0.22);font-family:'Inter',-apple-system,sans-serif;text-align:left;break-inside:avoid;page-break-inside:avoid;color:#0f172a;display:flex;flex-direction:column;justify-content:space-between;">
            <!-- Top Header: Prominent Emblem + Centered College Name + Recognition + Address -->
            <div style="background:linear-gradient(135deg,#050914 0%,#0d1e38 100%);color:#ffffff;padding:5px 6px 4px;border-bottom:2px solid #2563eb;text-align:center;">
                <div style="display:flex;justify-content:center;align-items:center;gap:6px;">
                    <img src="assets/images/branding/college_emblem.png" alt="RKLC Emblem"
                         style="width:34px;height:34px;border-radius:50%;background:#ffffff;padding:1.5px;border:1.5px solid #2563eb;box-shadow:0 0 8px rgba(212,175,55,0.75);object-fit:contain;flex-shrink:0;" />
                    <div style="font-family:'Outfit',sans-serif;font-size:7.6px;font-weight:800;letter-spacing:0.02em;color:#ffffff;line-height:1.15;text-align:center;">
                        ${escapeHtml(d.collegeName)}
                    </div>
                </div>
                <div style="font-size:4.9px;color:#93c5fd;margin-top:2px;line-height:1.15;text-align:center;">
                    ${escapeHtml(d.collegeSubtitle)}
                </div>
                <div style="font-size:4.9px;color:#e2d1b9;margin-top:1.5px;line-height:1.15;text-align:center;">
                    ${escapeHtml(d.collegeAddress)} &bull; Ph: 9886129222
                </div>
            </div>

            <!-- Card Type Strip -->
            <div style="background:#f1f5f9;color:#1e3a8a;text-align:center;font-size:6.6px;font-weight:800;letter-spacing:0.12em;padding:1.5px 4px;border-bottom:1px solid #cbd5e1;">
                ${d.isStudent ? 'STUDENT ID CARD' : 'FACULTY IDENTITY CARD'}
            </div>

            <!-- Centered Framed Portrait Photo -->
            <div style="padding:3px 6px;display:flex;justify-content:center;background:#ffffff;">
                <div style="width:56px;height:62px;border:1.2px solid #0f172a;border-radius:3px;overflow:hidden;background:#f8fafc;display:flex;align-items:center;justify-content:center;">
                    ${d.photoUrl
                        ? `<img src="${escapeHtml(d.photoUrl)}" alt="${escapeHtml(d.fullName)}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" style="width:100%;height:100%;object-fit:cover;" />
                           <div style="display:none;width:100%;height:100%;flex-direction:column;align-items:center;justify-content:center;color:#1e3a8a;font-weight:800;font-size:15px;">${escapeHtml(d.initials)}<span style="font-size:5.5px;color:#64748b;margin-top:2px;">PHOTO</span></div>`
                        : `<div style="display:flex;width:100%;height:100%;flex-direction:column;align-items:center;justify-content:center;color:#1e3a8a;font-weight:800;font-size:15px;">${escapeHtml(d.initials)}<span style="font-size:5.5px;color:#64748b;margin-top:2px;">PHOTO</span></div>`
                    }
                </div>
            </div>

            <!-- Royal Blue Highlight Name Banner -->
            <div style="background:linear-gradient(135deg,#1d4ed8 0%,#0f3d91 100%);color:#ffffff;padding:3.5px 7px;text-align:center;border-top:1.5px solid #93c5fd;">
                <div style="font-family:'Outfit',sans-serif;font-size:8px;font-weight:800;letter-spacing:0.02em;text-transform:uppercase;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                    ${escapeHtml(d.fullName)}
                </div>
                ${d.isStudent ? `
                <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;margin-top:1.5px;font-size:6.3px;font-weight:700;color:#e0f2fe;">
                    <span style="font-family:ui-monospace,monospace;">Roll: ${escapeHtml(d.idNumber)}</span>
                    <span>${escapeHtml(d.course)}</span>
                </div>` : `
                <div style="margin-top:1.5px;font-size:6.8px;font-weight:700;color:#e0f2fe;line-height:1.15;">
                    ${escapeHtml(record.designation || 'Faculty')}
                </div>`}
                <div style="margin-top:1px;font-size:6px;font-weight:700;color:#fde68a;">
                    Valid Till: ${escapeHtml(d.validTill)}
                </div>
            </div>

            <!-- Left-Aligned Single-Side Details Block -->
            <div style="padding:3.5px 7px 1.5px;display:grid;grid-template-columns:52px 1fr;gap:1.5px 4px;font-size:6.2px;line-height:1.18;text-align:left;background:#ffffff;flex:1;">
                ${detailsGridHtml}
            </div>

            <!-- Principal Green Signature Row -->
            <div style="padding:1px 7px 1.5px;display:flex;justify-content:space-between;align-items:flex-end;font-size:5.4px;color:#475569;text-align:left;">
                <span>${d.isStudent ? `Batch ${d.validityInfo.startYear} (${d.validityInfo.duration}-Yr)` : (record.bar_council_no ? `BCI: ${escapeHtml(record.bar_council_no)}` : 'Authorized Staff')}</span>
                <div style="text-align:center;">
                    <img src="assets/images/branding/principal_signature.png" alt="Principal Signature"
                         style="height:17px;width:auto;display:block;margin:0 auto 1px;" />
                    <div style="border-top:0.8px solid #64748b;padding-top:1px;font-weight:700;color:#0f172a;font-size:5.6px;">Principal</div>
                </div>
            </div>

            <!-- Full-Width Code 128 Barcode -->
            <div style="background:#f8fafc;border-top:1px dashed #cbd5e1;padding:2.5px 6px 2px;">
                ${encodeCode128BSvg(d.barcodeVal, 15, d.barcodeVal)}
            </div>
        </div>`;
    }

    /* ------------------------------------------------------------------------
       HIGH-RESOLUTION 300 DPI CANVAS JPEG RENDERER (SINGLE, A4, 12x18 IN)
       ------------------------------------------------------------------------ */
    function loadImageSafe(src, tryCors = true) {
        return new Promise((resolve) => {
            if (!src) return resolve(null);
            const img = new Image();
            if (tryCors && /^https?:\/\//i.test(src)) {
                img.crossOrigin = 'anonymous';
            }
            img.onload = () => resolve(img);
            img.onerror = () => resolve(null);
            img.src = src;
        });
    }

    function drawWrappedLines(ctx, text, x, y, maxWidth, lineHeight, maxLines = 2) {
        const words = String(text || '').split(/\s+/);
        let line = '';
        let linesDrawn = 0;
        let curY = y;
        for (let i = 0; i < words.length; i++) {
            const test = line ? `${line} ${words[i]}` : words[i];
            if (ctx.measureText(test).width > maxWidth && line) {
                linesDrawn++;
                if (linesDrawn >= maxLines) {
                    let clipped = line;
                    while (ctx.measureText(clipped + '...').width > maxWidth && clipped.length > 0) {
                        clipped = clipped.slice(0, -1);
                    }
                    ctx.fillText(clipped + '...', x, curY);
                    return curY + lineHeight;
                }
                ctx.fillText(line, x, curY);
                line = words[i];
                curY += lineHeight;
            } else {
                line = test;
            }
        }
        if (line) {
            ctx.fillText(line, x, curY);
            curY += lineHeight;
        }
        return curY;
    }

    function drawCardOnCanvas(ctx, ox, oy, dpi, { mode, record, collegeProfile, barcodeMode, customValidTill, emblemImg, sigImg, photoImg }) {
        const d = extractCardFields({ mode, record, collegeProfile, barcodeMode, customValidTill });
        const cw = Math.round(2.125 * dpi); // 638 px at 300 DPI
        const ch = Math.round(3.375 * dpi); // 1013 px at 300 DPI
        const s = dpi / 96; // scale from CSS px to target DPI

        ctx.save();
        ctx.translate(ox, oy);

        // Card outer clipping rounded rect
        const rad = 8 * s;
        ctx.beginPath();
        ctx.roundRect(0, 0, cw, ch, rad);
        ctx.clip();

        // White card background
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, cw, ch);

        // 1. Top Navy Header (0 -> 66*s)
        const hdrH = 66 * s;
        const grad = ctx.createLinearGradient(0, 0, cw, hdrH);
        grad.addColorStop(0, '#050914');
        grad.addColorStop(1, '#0d1e38');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, cw, hdrH);
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(0, hdrH - 2 * s, cw, 2 * s);

        // Prominent 34px Emblem
        const embSize = 34 * s;
        const embX = 8 * s;
        const embY = 6 * s;
        ctx.save();
        ctx.beginPath();
        ctx.arc(embX + embSize / 2, embY + embSize / 2, embSize / 2, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.lineWidth = 1.5 * s;
        ctx.strokeStyle = '#2563eb';
        ctx.stroke();
        ctx.clip();
        if (emblemImg) {
            ctx.drawImage(emblemImg, embX + 1.5 * s, embY + 1.5 * s, embSize - 3 * s, embSize - 3 * s);
        }
        ctx.restore();

        // Centered College Name & Subtitle
        const titleCenterX = embX + embSize + (cw - (embX + embSize + 6 * s)) / 2;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${7.6 * s}px Outfit, Arial, sans-serif`;
        drawWrappedLines(ctx, d.collegeName, titleCenterX, 8 * s, cw - embSize - 16 * s, 9 * s, 2);

        ctx.fillStyle = '#93c5fd';
        ctx.font = `600 ${4.8 * s}px Inter, Arial, sans-serif`;
        drawWrappedLines(ctx, d.collegeSubtitle, cw / 2, 42 * s, cw - 12 * s, 5.8 * s, 2);

        ctx.fillStyle = '#e2d1b9';
        ctx.font = `500 ${4.8 * s}px Inter, Arial, sans-serif`;
        ctx.fillText(`${d.collegeAddress} • Ph: 9886129222`, cw / 2, 56.5 * s, cw - 10 * s);

        // 2. Card Type Strip
        const stripY = hdrH;
        const stripH = 13 * s;
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(0, stripY, cw, stripH);
        ctx.fillStyle = '#1e3a8a';
        ctx.font = `800 ${6.6 * s}px Inter, Arial, sans-serif`;
        ctx.fillText(d.isStudent ? 'STUDENT ID CARD' : 'FACULTY IDENTITY CARD', cw / 2, stripY + 3 * s);

        // 3. Centered Framed Portrait Photo
        const photoW = 58 * s;
        const photoH = 64 * s;
        const photoX = (cw - photoW) / 2;
        const photoY = stripY + stripH + 4 * s;
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(photoX, photoY, photoW, photoH);
        if (photoImg) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(photoX, photoY, photoW, photoH);
            ctx.clip();
            const scale = Math.max(photoW / photoImg.width, photoH / photoImg.height);
            const dw = photoImg.width * scale;
            const dh = photoImg.height * scale;
            ctx.drawImage(photoImg, photoX + (photoW - dw) / 2, photoY + (photoH - dh) / 2, dw, dh);
            ctx.restore();
        } else {
            ctx.fillStyle = '#1e3a8a';
            ctx.font = `800 ${15 * s}px Outfit, Arial, sans-serif`;
            ctx.fillText(d.initials, cw / 2, photoY + 20 * s);
            ctx.fillStyle = '#64748b';
            ctx.font = `600 ${5.5 * s}px Inter, Arial, sans-serif`;
            ctx.fillText('PHOTO', cw / 2, photoY + 40 * s);
        }
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2 * s;
        ctx.strokeRect(photoX, photoY, photoW, photoH);

        // 4. Royal Blue Highlight Name Banner
        const banY = photoY + photoH + 4 * s;
        const banH = 38 * s;
        const bGrad = ctx.createLinearGradient(0, banY, cw, banY + banH);
        bGrad.addColorStop(0, '#1d4ed8');
        bGrad.addColorStop(1, '#0f3d91');
        ctx.fillStyle = bGrad;
        ctx.fillRect(0, banY, cw, banH);
        ctx.fillStyle = '#93c5fd';
        ctx.fillRect(0, banY, cw, 1.5 * s);

        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${8 * s}px Outfit, Arial, sans-serif`;
        ctx.fillText(d.fullName.toUpperCase(), cw / 2, banY + 4 * s, cw - 14 * s);

        ctx.fillStyle = '#e0f2fe';
        ctx.font = `700 ${6.4 * s}px Inter, Arial, sans-serif`;
        if (d.isStudent) {
            ctx.textAlign = 'left';
            ctx.fillText(`Roll: ${d.idNumber}`, 8 * s, banY + 15.5 * s, cw / 2 - 8 * s);
            ctx.textAlign = 'right';
            ctx.fillText(d.course, cw - 8 * s, banY + 15.5 * s, cw / 2 - 8 * s);
        } else {
            ctx.textAlign = 'center';
            ctx.fillText(record.designation || 'Faculty', cw / 2, banY + 15.5 * s, cw - 14 * s);
        }

        ctx.textAlign = 'center';
        ctx.fillStyle = '#fde68a';
        ctx.font = `700 ${6.1 * s}px Inter, Arial, sans-serif`;
        ctx.fillText(`Valid Till: ${d.validTill}`, cw / 2, banY + 26 * s);

        // 5. Left-Aligned Single-Side Details Block
        const rows = d.isStudent
            ? [
                ['Student Name', d.fullName],
                ['Roll Number', d.idNumber],
                ['Course', `${d.course} (${d.validityInfo.startYear}-${d.validityInfo.endYear})`],
                ['Valid Till', d.validTill],
                ['Address', d.address],
                ['Contact', d.contactInfo || '—']
              ]
            : [
                ['Employee ID', d.idNumber],
                ['Department', record.department || 'Law Faculty'],
                ['Valid Till', d.validTill],
                ['Address', d.address],
                ['Contact', d.contactInfo || '—']
              ];

        let curY = banY + banH + 5 * s;
        const lblX = 8 * s;
        const valX = 62 * s;
        const valMaxW = cw - valX - 7 * s;
        ctx.textAlign = 'left';
        rows.forEach(([lbl, val]) => {
            ctx.fillStyle = '#475569';
            ctx.font = `700 ${6.1 * s}px Inter, Arial, sans-serif`;
            ctx.fillText(`${lbl}:`, lblX, curY);
            ctx.fillStyle = lbl === 'Valid Till' ? '#b91c1c' : '#0f172a';
            ctx.font = `${lbl === 'Student Name' || lbl === 'Faculty Name' || lbl === 'Roll Number' || lbl === 'Employee ID' || lbl === 'Valid Till' ? '700' : '500'} ${6.1 * s}px Inter, Arial, sans-serif`;
            curY = drawWrappedLines(ctx, val, valX, curY, valMaxW, 7.6 * s, lbl === 'Address' ? 2 : 1);
            curY += 1.2 * s;
        });

        // 6. Barcode Footer & Principal Green Signature
        const bcAreaH = 29 * s;
        const bcY = ch - bcAreaH;
        const sigRowY = bcY - 24 * s;

        ctx.fillStyle = '#475569';
        ctx.font = `500 ${5.4 * s}px Inter, Arial, sans-serif`;
        ctx.textAlign = 'left';
        ctx.fillText(
            d.isStudent ? `Batch ${d.validityInfo.startYear} (${d.validityInfo.duration}-Yr)` : (record.bar_council_no ? `BCI: ${record.bar_council_no}` : 'Authorized Staff'),
            8 * s,
            sigRowY + 14 * s
        );

        const sigRightX = cw - 8 * s;
        if (sigImg) {
            const sh = 16 * s;
            const sw = (sigImg.width / sigImg.height) * sh;
            ctx.drawImage(sigImg, sigRightX - sw, sigRowY - 1 * s, sw, sh);
        }
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 0.8 * s;
        ctx.beginPath();
        ctx.moveTo(sigRightX - 38 * s, sigRowY + 16 * s);
        ctx.lineTo(sigRightX, sigRowY + 16 * s);
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.font = `700 ${5.6 * s}px Inter, Arial, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('Principal', sigRightX - 19 * s, sigRowY + 17.5 * s);

        // Barcode area
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, bcY, cw, bcAreaH);
        const { bars, totalModules } = encodeCode128Bars(d.barcodeVal);
        const bcPadX = 6 * s;
        const bcDrawW = cw - bcPadX * 2;
        const modW = bcDrawW / totalModules;
        ctx.fillStyle = '#0f172a';
        bars.forEach(b => {
            ctx.fillRect(bcPadX + b.x * modW, bcY + 3 * s, Math.max(1, b.width * modW), 15 * s);
        });
        ctx.font = `500 ${5.5 * s}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(d.barcodeVal, cw / 2, bcY + 20 * s, cw - 12 * s);

        ctx.restore();

        // Card crisp border at (ox, oy)
        ctx.save();
        ctx.translate(ox, oy);
        ctx.strokeStyle = '#1d4ed8';
        ctx.lineWidth = 1.5 * s;
        ctx.beginPath();
        ctx.roundRect(0, 0, cw, ch, rad);
        ctx.stroke();
        ctx.restore();
    }

    async function downloadIdCardsJpeg({ mode = 'STUDENT', records = [], collegeProfile = {}, barcodeMode = 'FULL', customValidTill = '', sheetType = 'SINGLE' }) {
        if (!records || records.length === 0) return { count: 0 };
        const preset = SHEET_PRESETS[sheetType] || SHEET_PRESETS.SINGLE;
        const dpi = 300;

        const [emblemImg, sigImg] = await Promise.all([
            loadImageSafe('assets/images/branding/college_emblem.png', false),
            loadImageSafe('assets/images/branding/principal_signature.png', false)
        ]);

        // Preload photos (without CORS block issues — falls back gracefully to initials if Drive blocks canvas CORS)
        const photos = await Promise.all(records.map(r => {
            const url = normalizeDrivePhoto(r.photo_drive_url || r.photo_data_url || '');
            return loadImageSafe(url, true);
        }));

        const pages = [];
        for (let i = 0; i < records.length; i += preset.perPage) {
            pages.push({
                recs: records.slice(i, i + preset.perPage),
                imgs: photos.slice(i, i + preset.perPage)
            });
        }

        for (let pIdx = 0; pIdx < pages.length; pIdx++) {
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(preset.widthIn * dpi);
            canvas.height = Math.round(preset.heightIn * dpi);
            const ctx = canvas.getContext('2d');

            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            const page = pages[pIdx];
            for (let k = 0; k < page.recs.length; k++) {
                const col = k % preset.cols;
                const row = Math.floor(k / preset.cols);
                const ox = Math.round((preset.marginXIn + col * (2.125 + preset.gapXIn)) * dpi);
                const oy = Math.round((preset.marginYIn + row * (3.375 + preset.gapYIn)) * dpi);

                drawCardOnCanvas(ctx, ox, oy, dpi, {
                    mode,
                    record: page.recs[k],
                    collegeProfile,
                    barcodeMode,
                    customValidTill,
                    emblemImg,
                    sigImg,
                    photoImg: page.imgs[k]
                });
            }

            const dataUrl = canvas.toDataURL('image/jpeg', 0.96);
            const a = document.createElement('a');
            const firstId = mode === 'STUDENT'
                ? (page.recs[0].roll_no || page.recs[0].admission_reg_no || page.recs[0].id || 'Card')
                : (page.recs[0].emp_id || 'Faculty');
            a.download = preset.id === 'SINGLE'
                ? `RKLC-${mode}-ID-${firstId}-300DPI.jpg`
                : `RKLC-${mode}-Sheet-${preset.id}-Page${pIdx + 1}-300DPI.jpg`;
            a.href = dataUrl;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        }

        return { count: pages.length, preset };
    }

    function openPrintSheetWindow({ mode = 'STUDENT', records = [], collegeProfile = {}, barcodeMode = 'FULL', customValidTill = '', sheetType = 'A4', title = 'ID Cards' }) {
        if (!records || records.length === 0) return false;
        const preset = SHEET_PRESETS[sheetType] || SHEET_PRESETS.A4;

        const pagesHtml = [];
        for (let i = 0; i < records.length; i += preset.perPage) {
            const slice = records.slice(i, i + preset.perPage);
            const cardsHtml = slice.map(r =>
                renderCollegeIdCardHtml({ mode, record: r, collegeProfile, barcodeMode, customValidTill })
            ).join('');

            if (preset.id === 'SINGLE') {
                pagesHtml.push(`<div class="sheet-single">${cardsHtml}</div>`);
            } else {
                pagesHtml.push(`
                    <div class="sheet-page" style="
                        width:${preset.widthIn}in;
                        height:${preset.heightIn}in;
                        padding:${preset.marginYIn}in ${preset.marginXIn}in;
                        display:grid;
                        grid-template-columns:repeat(${preset.cols}, 2.125in);
                        grid-auto-rows:3.375in;
                        column-gap:${preset.gapXIn}in;
                        row-gap:${preset.gapYIn}in;
                        background:#ffffff;
                        box-sizing:border-box;
                        page-break-after:always;
                        break-after:page;
                    ">${cardsHtml}</div>
                `);
            }
        }

        const w = window.open('', '_blank', 'width=1050,height=780');
        if (!w) return false;

        w.document.write(`<!DOCTYPE html><html><head><title>${escapeHtml(title)} (${escapeHtml(preset.label)})</title>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Outfit:wght@600;700;800&display=swap" rel="stylesheet">
        <style>
            @page { size: ${preset.pageCss}; margin: 0; }
            body { margin: 0; padding: 14px; background: #e2e8f0; font-family: 'Inter', sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .toolbar { background: #0f172a; color: #fff; padding: 10px 16px; border-radius: 8px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; }
            .sheet-page { margin: 0 auto 18px; box-shadow: 0 8px 24px rgba(0,0,0,0.18); }
            .sheet-single { display: flex; flex-wrap: wrap; gap: 16px; justify-content: center; }
            .rklc-id-card { box-shadow: none !important; }
            @media print {
                body { background: #ffffff; padding: 0; margin: 0; }
                .no-print { display: none !important; }
                .sheet-page { margin: 0; box-shadow: none; }
                .sheet-page:last-child { page-break-after: auto; break-after: auto; }
            }
        </style></head><body>
        <div class="toolbar no-print">
            <div>
                <strong>${escapeHtml(title)}</strong> &bull; ${escapeHtml(preset.label)} &bull; ${records.length} Card(s) across ${pagesHtml.length} Page(s)
            </div>
            <div style="display:flex;gap:8px;">
                <button onclick="window.print()" style="padding:8px 16px;background:#2563eb;color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:700;">Print / Save as PDF</button>
            </div>
        </div>
        ${pagesHtml.join('')}
        </body></html>`);
        w.document.close();
        return true;
    }

    global.RklcIdCard = {
        SHEET_PRESETS,
        encodeCode128BSvg,
        calculateCourseValidTill,
        renderCollegeIdCardHtml,
        openPrintSheetWindow,
        downloadIdCardsJpeg,
        formatCloudAddress,
        normalizeDrivePhoto
    };
})(window);

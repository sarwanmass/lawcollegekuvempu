/**
 * ============================================================================
 * RKLC SHARED ID CARD, SHEET IMPOSITION (INDIVIDUAL / A4 / 12x18),
 * DIRECT 300-DPI JPEG DOWNLOAD & DIRECT BINARY PDF DOWNLOAD ENGINE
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

    function encodeCode128BSvg(input, height = 16, labelText = null) {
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
                <div style="font-size:5.4px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#0f172a;letter-spacing:0.03em;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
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

    function formatCloudAddress(rawJson, fallback = 'No.10, Near Janapriya Apartment, Kadabagere, Bangalore - 562130') {
        if (!rawJson) return fallback;
        if (typeof rawJson === 'string') {
            const trimmed = rawJson.trim();
            if (!trimmed) return fallback;
            if (trimmed.startsWith('{')) {
                try {
                    const obj = JSON.parse(trimmed);
                    return [
                        obj.house_no, obj.door_no, obj.line1, obj.line2, obj.street,
                        obj.area, obj.landmark, obj.city, obj.taluk, obj.district,
                        obj.state, obj.pincode || obj.pin
                    ].filter(Boolean).join(', ') || fallback;
                } catch (_) {
                    return trimmed;
                }
            }
            return trimmed;
        }
        if (typeof rawJson === 'object') {
            return [
                rawJson.house_no, rawJson.door_no, rawJson.line1, rawJson.line2,
                rawJson.street, rawJson.area, rawJson.city, rawJson.district,
                rawJson.state, rawJson.pincode || rawJson.pin
            ].filter(Boolean).join(', ') || fallback;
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
            : formatCloudAddress(record.present_address || record.permanent_address);

        // Mobile phone only (no email ID as requested)
        const contactPhone = String(record.mobile || '').trim() || '\u2014';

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
            contactPhone,
            photoUrl,
            initials,
            barcodeVal
        };
    }

    function renderCollegeIdCardHtml({ mode = 'STUDENT', record, collegeProfile = {}, barcodeMode = 'FULL', customValidTill = '' }) {
        if (!record) return '';
        const d = extractCardFields({ mode, record, collegeProfile, barcodeMode, customValidTill });

        // Non-repeating rows below the banner (Name, Roll/Course/Designation, Valid Till are in banner; full address + phone below)
        const detailRows = d.isStudent
            ? [
                ['Address', escapeHtml(d.address)],
                ['Contact', `<strong>${escapeHtml(d.contactPhone)}</strong>`]
              ]
            : [
                ['Emp. ID', `<strong style="font-family:ui-monospace,monospace;">${escapeHtml(d.idNumber)}</strong>`],
                ['Dept', escapeHtml(record.department || 'Law Faculty')],
                ['Address', escapeHtml(d.address)],
                ['Contact', `<strong>${escapeHtml(d.contactPhone)}</strong>`]
              ];

        const detailsGridHtml = detailRows.map(([lbl, val]) => `
            <div style="color:#475569;font-weight:700;text-align:left;white-space:nowrap;">${lbl}:</div>
            <div style="color:#0f172a;text-align:left;word-break:break-word;min-width:0;">${val}</div>
        `).join('');

        return `
        <div class="rklc-id-card" style="width:2.125in;height:3.375in;box-sizing:border-box;background:#ffffff;border:1.5px solid #1d4ed8;border-radius:8px;overflow:hidden;box-shadow:0 6px 18px rgba(5,9,20,0.22);font-family:'Inter',-apple-system,sans-serif;text-align:left;break-inside:avoid;page-break-inside:avoid;color:#0f172a;display:flex;flex-direction:column;justify-content:space-between;">
            <!-- Top Header: Tightly Aligned Emblem + Centered Title + Recognition + Address -->
            <div style="background:linear-gradient(135deg,#050914 0%,#0d1e38 100%);color:#ffffff;padding:5px 6px 4px;border-bottom:2px solid #2563eb;text-align:center;">
                <div style="display:flex;justify-content:center;align-items:center;gap:5px;">
                    <img src="assets/images/branding/college_emblem.png" alt="RKLC Emblem"
                         style="width:32px;height:32px;border-radius:50%;background:#ffffff;padding:1.5px;border:1.5px solid #2563eb;box-shadow:0 0 8px rgba(212,175,55,0.75);object-fit:contain;flex-shrink:0;" />
                    <div style="font-family:'Outfit',sans-serif;font-size:7.6px;font-weight:800;letter-spacing:0.01em;color:#ffffff;line-height:1.12;text-align:center;">
                        ${escapeHtml(d.collegeName)}
                    </div>
                </div>
                <div style="font-size:4.8px;color:#93c5fd;margin-top:2px;line-height:1.15;text-align:center;">
                    ${escapeHtml(d.collegeSubtitle)}
                </div>
                <div style="font-size:4.8px;color:#e2d1b9;margin-top:1.5px;line-height:1.15;text-align:center;">
                    ${escapeHtml(d.collegeAddress)} &bull; Ph: 9886129222
                </div>
            </div>

            <!-- Card Type Strip -->
            <div style="background:#f1f5f9;color:#1e3a8a;text-align:center;font-size:6.5px;font-weight:800;letter-spacing:0.12em;padding:1.5px 4px;border-bottom:1px solid #cbd5e1;">
                ${d.isStudent ? 'STUDENT ID CARD' : 'FACULTY IDENTITY CARD'}
            </div>

            <!-- Centered Framed Portrait Photo -->
            <div style="padding:3px 6px;display:flex;justify-content:center;background:#ffffff;">
                <div style="width:54px;height:60px;border:1.2px solid #0f172a;border-radius:3px;overflow:hidden;background:#f8fafc;display:flex;align-items:center;justify-content:center;">
                    ${d.photoUrl
                        ? `<img src="${escapeHtml(d.photoUrl)}" alt="${escapeHtml(d.fullName)}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" style="width:100%;height:100%;object-fit:cover;" />
                           <div style="display:none;width:100%;height:100%;flex-direction:column;align-items:center;justify-content:center;color:#1e3a8a;font-weight:800;font-size:15px;">${escapeHtml(d.initials)}<span style="font-size:5.5px;color:#64748b;margin-top:2px;">PHOTO</span></div>`
                        : `<div style="display:flex;width:100%;height:100%;flex-direction:column;align-items:center;justify-content:center;color:#1e3a8a;font-weight:800;font-size:15px;">${escapeHtml(d.initials)}<span style="font-size:5.5px;color:#64748b;margin-top:2px;">PHOTO</span></div>`
                    }
                </div>
            </div>

            <!-- Royal Blue Highlight Banner (No repeated fields below!) -->
            <div style="background:linear-gradient(135deg,#1d4ed8 0%,#0f3d91 100%);color:#ffffff;padding:3.5px 7px;text-align:center;border-top:1.5px solid #93c5fd;">
                <div style="font-family:'Outfit',sans-serif;font-size:8px;font-weight:800;letter-spacing:0.02em;text-transform:uppercase;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                    ${escapeHtml(d.fullName)}
                </div>
                ${d.isStudent ? `
                <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;margin-top:1.5px;font-size:6.2px;font-weight:700;color:#e0f2fe;">
                    <span style="font-family:ui-monospace,monospace;">Roll: ${escapeHtml(d.idNumber)}</span>
                    <span>${escapeHtml(d.course)} (${d.validityInfo.startYear}\u2013${d.validityInfo.endYear})</span>
                </div>` : `
                <div style="margin-top:1.5px;font-size:6.8px;font-weight:700;color:#e0f2fe;line-height:1.15;">
                    ${escapeHtml(record.designation || 'Faculty')}
                </div>`}
                <div style="margin-top:1px;font-size:6px;font-weight:700;color:#fde68a;">
                    Valid Till: ${escapeHtml(d.validTill)}
                </div>
            </div>

            <!-- Left-Aligned Single-Side Details Block (Full Address, Contact - No Repeats, No Email) -->
            <div style="padding:4px 7px 2px;display:grid;grid-template-columns:42px 1fr;gap:2px 4px;font-size:6px;line-height:1.22;text-align:left;background:#ffffff;flex:1;align-content:start;">
                ${detailsGridHtml}
            </div>

            <!-- Principal Green Signature Row -->
            <div style="padding:1px 7px 1.5px;display:flex;justify-content:space-between;align-items:flex-end;font-size:5.3px;color:#475569;text-align:left;">
                <span>${d.isStudent ? `Batch ${d.validityInfo.startYear} (${d.validityInfo.duration}-Yr)` : (record.bar_council_no ? `BCI: ${escapeHtml(record.bar_council_no)}` : 'Authorized Staff')}</span>
                <div style="text-align:center;">
                    <img src="assets/images/branding/principal_signature.png" alt="Principal Signature"
                         style="height:17px;width:auto;display:block;margin:0 auto 1px;" />
                    <div style="border-top:0.8px solid #64748b;padding-top:1px;font-weight:700;color:#0f172a;font-size:5.5px;">Principal</div>
                </div>
            </div>

            <!-- Full-Width Code 128 Barcode -->
            <div style="background:#f8fafc;border-top:1px dashed #cbd5e1;padding:2.5px 6px 2px;">
                ${encodeCode128BSvg(d.barcodeVal, 15, d.barcodeVal)}
            </div>
        </div>`;
    }

    /* ------------------------------------------------------------------------
       HIGH-RESOLUTION 300 DPI CANVAS RENDERER + DIRECT JPEG & PDF DOWNLOAD
       ------------------------------------------------------------------------ */
    function drawRoundRectPath(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    }

    function loadImageSafe(src, tryCors = true) {
        return new Promise((resolve) => {
            if (!src) return resolve(null);
            const img = new Image();
            if (tryCors && /^https?:\/\//i.test(src)) {
                img.crossOrigin = 'anonymous';
            }
            const timer = setTimeout(() => resolve(null), 6000);
            img.onload = () => { clearTimeout(timer); resolve(img); };
            img.onerror = () => { clearTimeout(timer); resolve(null); };
            img.src = src;
        });
    }

    function drawWrappedLines(ctx, text, x, y, maxWidth, lineHeight, maxLines = 6) {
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
        const cw = Math.round(2.125 * dpi);
        const ch = Math.round(3.375 * dpi);
        const s = dpi / 96;

        ctx.save();
        ctx.translate(ox, oy);

        const rad = 8 * s;
        drawRoundRectPath(ctx, 0, 0, cw, ch, rad);
        ctx.clip();

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, cw, ch);

        // 1. Top Navy Header (tightly centered emblem + title + subtitle + address)
        const hdrH = 62 * s;
        const grad = ctx.createLinearGradient(0, 0, cw, hdrH);
        grad.addColorStop(0, '#050914');
        grad.addColorStop(1, '#0d1e38');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, cw, hdrH);
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(0, hdrH - 2 * s, cw, 2 * s);

        const embSize = 32 * s;
        const embX = 8 * s;
        const embY = 5 * s;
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

        // Center-align title cleanly in remaining header space with zero awkward gap
        const textAreaLeft = embX + embSize + 4 * s;
        const textAreaWidth = cw - textAreaLeft - 6 * s;
        const titleCenterX = textAreaLeft + textAreaWidth / 2;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${7.5 * s}px Outfit, Arial, sans-serif`;
        drawWrappedLines(ctx, d.collegeName, titleCenterX, 9 * s, textAreaWidth, 9 * s, 2);

        ctx.fillStyle = '#93c5fd';
        ctx.font = `600 ${4.7 * s}px Inter, Arial, sans-serif`;
        drawWrappedLines(ctx, d.collegeSubtitle, cw / 2, 40 * s, cw - 10 * s, 5.5 * s, 2);

        ctx.fillStyle = '#e2d1b9';
        ctx.font = `500 ${4.7 * s}px Inter, Arial, sans-serif`;
        ctx.fillText(`${d.collegeAddress} • Ph: 9886129222`, cw / 2, 53 * s, cw - 10 * s);

        // 2. Card Type Strip
        const stripY = hdrH;
        const stripH = 13 * s;
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(0, stripY, cw, stripH);
        ctx.fillStyle = '#1e3a8a';
        ctx.font = `800 ${6.5 * s}px Inter, Arial, sans-serif`;
        ctx.fillText(d.isStudent ? 'STUDENT ID CARD' : 'FACULTY IDENTITY CARD', cw / 2, stripY + 3 * s);

        // 3. Centered Framed Portrait Photo
        const photoW = 54 * s;
        const photoH = 60 * s;
        const photoX = (cw - photoW) / 2;
        const photoY = stripY + stripH + 3.5 * s;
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
            ctx.fillText(d.initials, cw / 2, photoY + 18 * s);
            ctx.fillStyle = '#64748b';
            ctx.font = `600 ${5.5 * s}px Inter, Arial, sans-serif`;
            ctx.fillText('PHOTO', cw / 2, photoY + 38 * s);
        }
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2 * s;
        ctx.strokeRect(photoX, photoY, photoW, photoH);

        // 4. Royal Blue Highlight Banner
        const banY = photoY + photoH + 3.5 * s;
        const banH = 37 * s;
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
        ctx.font = `700 ${6.2 * s}px Inter, Arial, sans-serif`;
        if (d.isStudent) {
            ctx.textAlign = 'left';
            ctx.fillText(`Roll: ${d.idNumber}`, 8 * s, banY + 15 * s, cw / 2 - 8 * s);
            ctx.textAlign = 'right';
            ctx.fillText(`${d.course} (${d.validityInfo.startYear}-${d.validityInfo.endYear})`, cw - 8 * s, banY + 15 * s, cw / 2 - 6 * s);
        } else {
            ctx.textAlign = 'center';
            ctx.fillText(record.designation || 'Faculty', cw / 2, banY + 15 * s, cw - 14 * s);
        }

        ctx.textAlign = 'center';
        ctx.fillStyle = '#fde68a';
        ctx.font = `700 ${6 * s}px Inter, Arial, sans-serif`;
        ctx.fillText(`Valid Till: ${d.validTill}`, cw / 2, banY + 25.5 * s);

        // 5. Non-Repeating Left-Aligned Details Block (Full Address + Contact Phone)
        const rows = d.isStudent
            ? [
                ['Address', d.address],
                ['Contact', d.contactPhone]
              ]
            : [
                ['Emp. ID', d.idNumber],
                ['Dept', record.department || 'Law Faculty'],
                ['Address', d.address],
                ['Contact', d.contactPhone]
              ];

        let curY = banY + banH + 6 * s;
        const lblX = 8 * s;
        const valX = 48 * s;
        const valMaxW = cw - valX - 7 * s;
        ctx.textAlign = 'left';
        rows.forEach(([lbl, val]) => {
            ctx.fillStyle = '#475569';
            ctx.font = `700 ${6.1 * s}px Inter, Arial, sans-serif`;
            ctx.fillText(`${lbl}:`, lblX, curY);
            ctx.fillStyle = '#0f172a';
            ctx.font = `${lbl === 'Contact' || lbl === 'Emp. ID' ? '700' : '500'} ${6.1 * s}px Inter, Arial, sans-serif`;
            curY = drawWrappedLines(ctx, val, valX, curY, valMaxW, 7.6 * s, lbl === 'Address' ? 5 : 2);
            curY += 2 * s;
        });

        // 6. Barcode Footer & Principal Green Signature
        const bcAreaH = 28 * s;
        const bcY = ch - bcAreaH;
        const sigRowY = bcY - 24 * s;

        ctx.fillStyle = '#475569';
        ctx.font = `500 ${5.3 * s}px Inter, Arial, sans-serif`;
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
        ctx.font = `700 ${5.5 * s}px Inter, Arial, sans-serif`;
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
            ctx.fillRect(bcPadX + b.x * modW, bcY + 3 * s, Math.max(1, b.width * modW), 14.5 * s);
        });
        ctx.font = `500 ${5.4 * s}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(d.barcodeVal, cw / 2, bcY + 19.5 * s, cw - 12 * s);

        ctx.restore();

        // Card crisp border at (ox, oy)
        ctx.save();
        ctx.translate(ox, oy);
        ctx.strokeStyle = '#1d4ed8';
        ctx.lineWidth = 1.5 * s;
        drawRoundRectPath(ctx, 0, 0, cw, ch, rad);
        ctx.stroke();
        ctx.restore();
    }

    function canvasToJpegBlob(canvas, quality = 0.95) {
        return new Promise((resolve, reject) => {
            if (typeof canvas.toBlob === 'function') {
                canvas.toBlob(blob => {
                    if (blob) resolve(blob);
                    else reject(new Error('Canvas JPEG conversion returned empty blob'));
                }, 'image/jpeg', quality);
            } else {
                const dataUrl = canvas.toDataURL('image/jpeg', quality);
                const bin = atob(dataUrl.split(',')[1]);
                const arr = new Uint8Array(bin.length);
                for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
                resolve(new Blob([arr], { type: 'image/jpeg' }));
            }
        });
    }

    function triggerBlobDownload(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 4000);
    }

    async function renderSheetPagesToJpegBytes({ mode, records, collegeProfile, barcodeMode, customValidTill, sheetType, dpi = 300 }) {
        const preset = SHEET_PRESETS[sheetType] || SHEET_PRESETS.A4;
        const [emblemImg, sigImg] = await Promise.all([
            loadImageSafe('assets/images/branding/college_emblem.png', false),
            loadImageSafe('assets/images/branding/principal_signature.png', false)
        ]);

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

        const outPages = [];
        for (let pIdx = 0; pIdx < pages.length; pIdx++) {
            const page = pages[pIdx];
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(preset.widthIn * dpi);
            canvas.height = Math.round(preset.heightIn * dpi);
            const ctx = canvas.getContext('2d');

            const drawPage = (usePhotos) => {
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, canvas.width, canvas.height);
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
                        photoImg: usePhotos ? page.imgs[k] : null
                    });
                }
            };

            drawPage(true);
            let blob;
            try {
                blob = await canvasToJpegBlob(canvas, 0.95);
            } catch (_) {
                // Retry without external cross-origin photos if browser tainted canvas
                drawPage(false);
                blob = await canvasToJpegBlob(canvas, 0.95);
            }

            const buf = new Uint8Array(await blob.arrayBuffer());
            outPages.push({
                blob,
                bytes: buf,
                widthPx: canvas.width,
                heightPx: canvas.height,
                widthPt: Math.round(preset.widthIn * 72 * 100) / 100,
                heightPt: Math.round(preset.heightIn * 72 * 100) / 100,
                firstRec: page.recs[0]
            });
        }

        return { preset, outPages };
    }

    /**
     * Pure-JS PDF 1.4 binary builder embedding exact-size JPEG pages (no print popup).
     */
    function buildPdfFromJpegPages(pages) {
        const enc = new TextEncoder();
        const chunks = [];
        const offsets = [0]; // object 0 unused
        let pos = 0;

        function pushBytes(u8) {
            chunks.push(u8);
            pos += u8.length;
        }
        function pushStr(s) {
            pushBytes(enc.encode(s));
        }

        pushStr('%PDF-1.4\n');
        pushBytes(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));

        const pageCount = pages.length;
        // Objects: 1 = Catalog, 2 = Pages, then 3 per page: Page, Content, Image
        const pageObjIds = [];
        for (let i = 0; i < pageCount; i++) {
            pageObjIds.push(3 + i * 3);
        }

        // Obj 1: Catalog
        offsets[1] = pos;
        pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

        // Obj 2: Pages
        offsets[2] = pos;
        pushStr(`2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map(id => id + ' 0 R').join(' ')}] /Count ${pageCount} >>\nendobj\n`);

        for (let i = 0; i < pageCount; i++) {
            const pg = pages[i];
            const pageId = 3 + i * 3;
            const contentId = pageId + 1;
            const imgId = pageId + 2;

            // Page object
            offsets[pageId] = pos;
            pushStr(
                `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pg.widthPt} ${pg.heightPt}] ` +
                `/Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
            );

            // Content stream
            const streamStr = `q\n${pg.widthPt} 0 0 ${pg.heightPt} 0 0 cm\n/Im0 Do\nQ\n`;
            offsets[contentId] = pos;
            pushStr(`${contentId} 0 obj\n<< /Length ${streamStr.length} >>\nstream\n${streamStr}endstream\nendobj\n`);

            // Image XObject
            offsets[imgId] = pos;
            pushStr(
                `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${pg.widthPx} /Height ${pg.heightPx} ` +
                `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.bytes.length} >>\nstream\n`
            );
            pushBytes(pg.bytes);
            pushStr('\nendstream\nendobj\n');
        }

        const xrefPos = pos;
        const totalObjs = offsets.length;
        pushStr(`xref\n0 ${totalObjs}\n0000000000 65535 f \n`);
        for (let i = 1; i < totalObjs; i++) {
            pushStr(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
        }
        pushStr(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

        return new Blob(chunks, { type: 'application/pdf' });
    }

    async function downloadIdCardsJpeg({ mode = 'STUDENT', records = [], collegeProfile = {}, barcodeMode = 'FULL', customValidTill = '', sheetType = 'SINGLE' }) {
        if (!records || records.length === 0) return { count: 0 };
        const { preset, outPages } = await renderSheetPagesToJpegBytes({
            mode, records, collegeProfile, barcodeMode, customValidTill, sheetType, dpi: 300
        });

        for (let i = 0; i < outPages.length; i++) {
            const p = outPages[i];
            const firstId = mode === 'STUDENT'
                ? (p.firstRec.roll_no || p.firstRec.admission_reg_no || p.firstRec.id || 'Card')
                : (p.firstRec.emp_id || 'Faculty');
            const filename = preset.id === 'SINGLE'
                ? `RKLC-${mode}-ID-${firstId}-300DPI.jpg`
                : `RKLC-${mode}-Sheet-${preset.id}-Page${i + 1}-300DPI.jpg`;
            triggerBlobDownload(p.blob, filename);
            if (outPages.length > 1) {
                await new Promise(r => setTimeout(r, 250));
            }
        }
        return { count: outPages.length, preset };
    }

    async function downloadIdCardsPdf({ mode = 'STUDENT', records = [], collegeProfile = {}, barcodeMode = 'FULL', customValidTill = '', sheetType = 'A4' }) {
        if (!records || records.length === 0) return { count: 0 };
        // Use 240 DPI for multi-page sheet PDFs so memory stays crisp & fast, 300 DPI for single
        const dpi = sheetType === 'SINGLE' ? 300 : 240;
        const { preset, outPages } = await renderSheetPagesToJpegBytes({
            mode, records, collegeProfile, barcodeMode, customValidTill, sheetType, dpi
        });

        const pdfBlob = buildPdfFromJpegPages(outPages);
        const firstId = mode === 'STUDENT'
            ? (records[0].roll_no || records[0].admission_reg_no || records[0].id || 'Card')
            : (records[0].emp_id || 'Faculty');
        const filename = preset.id === 'SINGLE'
            ? `RKLC-${mode}-ID-${firstId}.pdf`
            : `RKLC-${mode}-Sheet-${preset.id}.pdf`;

        triggerBlobDownload(pdfBlob, filename);
        return { count: outPages.length, preset, filename };
    }

    global.RklcIdCard = {
        SHEET_PRESETS,
        encodeCode128BSvg,
        calculateCourseValidTill,
        renderCollegeIdCardHtml,
        downloadIdCardsJpeg,
        downloadIdCardsPdf,
        buildPdfFromJpegPages,
        formatCloudAddress,
        normalizeDrivePhoto
    };
})(window);

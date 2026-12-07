const MONTH_MAP = {
    jan: 1, january: 1,
    feb: 2, february: 2,
    mar: 3, march: 3,
    apr: 4, april: 4,
    may: 5,
    jun: 6, june: 6,
    jul: 7, july: 7,
    aug: 8, august: 8,
    sep: 9, sept: 9, september: 9,
    oct: 10, october: 10,
    nov: 11, november: 11,
    dec: 12, december: 12,
};

function isValidCalendarDate(year, month, day) {
    if (year < 1900 || year > 2150 || month < 1 || month > 12 || day < 1 || day > 31) {
        return false;
    }
    const dt = new Date(year, month - 1, day);
    return dt.getFullYear() === year && dt.getMonth() === month - 1 && dt.getDate() === day;
}

function formatYmd(year, month, day) {
    return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function expandTwoDigitYear(yy, hint = 'expiry') {
    const num = Number(yy);
    if (hint === 'dob') {
        const currentYY = new Date().getFullYear() % 100;
        return num > currentYY ? 1900 + num : 2000 + num;
    }
    return num >= 70 ? 1900 + num : 2000 + num;
}

/**
 * Extract normalized ISO dates (YYYY-MM-DD) from an arbitrary line of text,
 * handling DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, YYYY-MM-DD, MM/DD/YYYY (when day > 12),
 * and written month formats ("15 Aug 2030", "Aug 15, 2030").
 */
export function extractDatesFromLine(line, yearHint = 'expiry') {
    if (!line) return [];
    const results = [];
    const seen = new Set();

    const pushMatch = (index, year, month, day, raw) => {
        if (!isValidCalendarDate(year, month, day)) return;
        const iso = formatYmd(year, month, day);
        const key = `${index}:${iso}`;
        if (!seen.has(key)) {
            seen.add(key);
            results.push({ index, iso, raw });
        }
    };

    // 1. YYYY-MM-DD or YYYY/MM/DD
    for (const match of line.matchAll(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/g)) {
        pushMatch(match.index, Number(match[1]), Number(match[2]), Number(match[3]), match[0]);
    }

    // 2. DD/MM/YYYY or MM/DD/YYYY (supports DD-MM-YY too)
    for (const match of line.matchAll(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/g)) {
        const first = Number(match[1]);
        const second = Number(match[2]);
        const yearRaw = match[3];
        const year = yearRaw.length === 2 ? expandTwoDigitYear(yearRaw, yearHint) : Number(yearRaw);

        // Prefer DD/MM/YYYY (standard in India / international IDs), switch only if second > 12
        if (second > 12 && first >= 1 && first <= 12) {
            pushMatch(match.index, year, first, second, match[0]);
        } else {
            pushMatch(match.index, year, second, first, match[0]);
        }
    }

    // 3. DD MMM YYYY / DD MMMM YYYY (e.g. "15 Aug 2030", "15-August-2030")
    for (const match of line.matchAll(/\b(\d{1,2})[\s,-]+([A-Za-z]{3,9})[\s,-]+(\d{2,4})\b/g)) {
        const month = MONTH_MAP[match[2].toLowerCase()];
        if (!month) continue;
        const day = Number(match[1]);
        const year = match[3].length === 2 ? expandTwoDigitYear(match[3], yearHint) : Number(match[3]);
        pushMatch(match.index, year, month, day, match[0]);
    }

    // 4. MMM DD, YYYY (e.g. "Aug 15, 2030", "December 31 2027")
    for (const match of line.matchAll(/\b([A-Za-z]{3,9})[\s.-]+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/gi)) {
        const month = MONTH_MAP[match[1].toLowerCase()];
        if (!month) continue;
        const day = Number(match[2]);
        const year = Number(match[3]);
        pushMatch(match.index, year, month, day, match[0]);
    }

    return results.sort((a, b) => a.index - b.index);
}

const CATEGORY_RULES = [
    {
        category: 'Passport',
        title: 'Passport Renewal',
        patterns: [/\bpassport\b/i, /\brepublic\s+of\s+india\b/i, /\bp<[a-z]{3}/i, /\bsurname\b.*\bgiven\s+name/i],
    },
    {
        category: 'Driving Licence',
        title: 'Driving Licence Renewal',
        patterns: [/\bdriving\s+licen[cs]e\b/i, /\bdl\s*no\.?\b/i, /\bunion\s+of\s+india\s+driving\b/i, /\bmotor\s+vehicles\s+act\b/i, /\blmv\b.*\bmcwg\b/i],
    },
    {
        category: 'Health Insurance',
        title: 'Health Insurance Policy',
        patterns: [/\bhealth\s+insurance\b/i, /\bmediclaim\b/i, /\bfamily\s+floater\b/i, /\bsum\s+insured\b/i, /\bcashless\s+hospital/i],
    },
    {
        category: 'Life Insurance',
        title: 'Life Insurance Policy',
        patterns: [/\blife\s+insurance\b/i, /\bterm\s+insurance\b/i, /\bsum\s+assured\b/i, /\blic\s+of\s+india\b/i],
    },
    {
        category: 'Vehicle Insurance',
        title: 'Vehicle Insurance Policy',
        patterns: [/\bvehicle\s+insurance\b/i, /\bmotor\s+insurance\b/i, /\btwo\s*wheeler\s+policy\b/i, /\bprivate\s+car\s+policy\b/i, /\bidv\b.*\bpolicy\b/i, /\bthird\s+party\s+liability\b/i],
    },
    {
        category: 'Vehicle Registration',
        title: 'Vehicle Registration (RC)',
        patterns: [/\bcertificate\s+of\s+registration\b/i, /\bvehicle\s+registration\b/i, /\bform\s*23\b/i, /\bregn\.?\s*(no|number)\b/i, /\bchassis\s+no\b.*\bengine\s+no\b/i],
    },
    {
        category: 'Domain and Hosting',
        title: 'Domain & Hosting Renewal',
        patterns: [/\bdomain\s+(name|renewal|registration)\b/i, /\bweb\s+hosting\b/i, /\bwhois\b/i, /\bnameserver\b/i, /\bssl\s+certificate\b/i, /\bgodaddy\b|\bnamecheap\b|\bcloudflare\b/i],
    },
    {
        category: 'Software Subscription',
        title: 'Software Subscription Renewal',
        patterns: [/\bsoftware\s+subscription\b/i, /\bsubscription\s+(invoice|plan|renewal)\b/i, /\blicense\s+key\b/i, /\bsaas\b/i, /\badobe\b|\bmicrosoft\s*365\b|\bjetbrains\b|\bfigma\b/i],
    },
    {
        category: 'Membership',
        title: 'Membership Renewal',
        patterns: [/\bmembership\b/i, /\bmember\s+id\b/i, /\bgym\s+membership\b/i, /\bclub\s+membership\b/i],
    },
];

export function detectDocumentCategory(text) {
    if (!text) return { category: null, suggestedTitle: '' };
    const normalized = text.replace(/\s+/g, ' ');
    for (const rule of CATEGORY_RULES) {
        if (rule.patterns.some((re) => re.test(normalized))) {
            return { category: rule.category, suggestedTitle: rule.title };
        }
    }
    return { category: null, suggestedTitle: '' };
}

export function extractDocumentNumber(text, category = null) {
    if (!text) return '';

    const labeledPatterns = [
        /(?:passport\s*(?:no|number|#)|p\.?\s*no\.?)\s*[:.-]?\s*([A-Z0-9]{6,12})/i,
        /(?:d\.?\s*l\.?\s*(?:no|number)|licen[cs]e\s*(?:no|number))\s*[:.-]?\s*([A-Z]{2}[-\s]?\d{2}[-\s]?(?:19|20)\d{2}[A-Z0-9-]{4,12}|[A-Z0-9-]{8,20})/i,
        /(?:policy\s*(?:no|number|#)|certificate\s*(?:no|number|#))\s*[:.-]?\s*([A-Z0-9/-]{6,26})/i,
        /(?:reg(?:istration|n)?\.?\s*(?:no|number))\s*[:.-]?\s*([A-Z]{2}[-\s]?\d{1,2}[-\s]?[A-Z]{1,3}[-\s]?\d{3,4})/i,
        /(?:document|membership|member|subscription|invoice)\s*(?:no|number|id|#)\s*[:.-]?\s*([A-Z0-9-]{4,24})/i,
    ];

    for (const pattern of labeledPatterns) {
        const match = text.match(pattern);
        if (match && match[1]) {
            return match[1].trim();
        }
    }

    if (category === 'Passport') {
        const mrzPassport = text.match(/\b([A-Z]\d{7})\b/);
        if (mrzPassport) return mrzPassport[1];
    }
    if (category === 'Vehicle Registration') {
        const rcMatch = text.match(/\b([A-Z]{2}[-\s]?\d{2}[-\s]?[A-Z]{1,3}[-\s]?\d{4})\b/);
        if (rcMatch) return rcMatch[1].replace(/\s+/g, '');
    }

    return '';
}

export function extractRenewalCost(text) {
    if (!text) return null;
    const costMatch = text.match(
        /(?:total\s*(?:amount|payable|premium|fee)?|net\s*premium|renewal\s*(?:amount|fee|cost)|grand\s*total|amount\s*paid)\s*[:.-]?\s*(?:₹|INR|Rs\.?|\$)?\s*([\d,]+(?:\.\d{1,2})?)/i
    );
    if (!costMatch || !costMatch[1]) return null;
    const numeric = Number(costMatch[1].replace(/,/g, ''));
    return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
}

const DOB_REGEX = /\b(d\.?o\.?b\.?|date\s*of\s*birth|birth\s*date|born|year\s*of\s*birth)\b/i;
const EXPIRY_REGEX = /\b(date\s*of\s*expir(?:y|ation)|expir(?:y|es|ation)\s*(?:date|on)?|exp\.?\s*(?:date|dt)?|valid\s*(?:thru|through|till|upto|up\s*to)|validity(?:\s*\((?:nt|tr)\))?|nt\s*validity|tr\s*validity|policy\s*end\s*(?:date)?|end\s*date|next\s*(?:billing|renewal)\s*date|renewal\s*date|due\s*date)\b/i;
const ISSUE_REGEX = /\b(date\s*of\s*issue|issue\s*date|issued\s*(?:on|date)|d\.?o\.?i\.?|valid\s*from|effective\s*(?:date|from)|commencement\s*date|policy\s*start\s*(?:date)?|start\s*date|reg(?:istration)?\.?\s*date|date\s*of\s*reg(?:istration)?)\b/i;

function parseMrzDates(text) {
    // Machine Readable Zone line 2 often contains: <passport9><chk><nat3><DOB:YYMMDD><chk><sex1><EXP:YYMMDD><chk>
    const mrzLine = text.match(/[A-Z0-9<]{9}\d[A-Z]{3}(\d{6})\d[MFX<](\d{6})\d/);
    if (!mrzLine) return { dob: null, expiryDate: null };

    const parseYymmdd = (six, hint) => {
        const y = expandTwoDigitYear(six.slice(0, 2), hint);
        const m = Number(six.slice(2, 4));
        const d = Number(six.slice(4, 6));
        return isValidCalendarDate(y, m, d) ? formatYmd(y, m, d) : null;
    };

    return {
        dob: parseYymmdd(mrzLine[1], 'dob'),
        expiryDate: parseYymmdd(mrzLine[2], 'expiry'),
    };
}

/**
 * Parse extracted OCR or PDF text into structured renewal candidate fields.
 * Never invents or guesses an expiry date when OCR does not detect one explicitly.
 */
export function parseDocumentText(rawText) {
    const text = String(rawText || '').trim();
    if (!text) {
        return {
            title: '',
            category: null,
            documentNumber: '',
            issueDate: '',
            expiryDate: '',
            renewalCost: null,
            notes: '',
            detectedSignals: [],
            warnings: ['No readable text was found in this document. Please fill in the details manually.'],
        };
    }

    const { category, suggestedTitle } = detectDocumentCategory(text);
    const documentNumber = extractDocumentNumber(text, category);
    const renewalCost = extractRenewalCost(text);

    const lines = text
        .split(/\r?\n/)
        .map((line) => line.replace(/\s+/g, ' ').trim())
        .filter(Boolean);

    const expiryCandidates = [];
    const issueCandidates = [];
    const ignoredDobDates = new Set();
    const detectedSignals = [];

    // Check passport MRZ fallback first (collect, labeled high confidence)
    const mrz = parseMrzDates(text);
    if (mrz.dob) ignoredDobDates.add(mrz.dob);
    if (mrz.expiryDate) {
        expiryCandidates.push(mrz.expiryDate);
        detectedSignals.push(`MRZ expiry detected (${mrz.expiryDate})`);
    }

    for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i];
        const nextLine = lines[i + 1] || '';

        // 1. Handle explicit range on a single line: "Valid From <date1> To/Till/Thru <date2>"
        const rangeDates = extractDatesFromLine(line, 'expiry');
        if (
            rangeDates.length >= 2 &&
            /\b(from|period|validity|coverage|cover)\b/i.test(line) &&
            /\b(to|till|thru|through|until|upto|up\s*to|-)\b/i.test(line) &&
            !DOB_REGEX.test(line)
        ) {
            issueCandidates.push(rangeDates[0].iso);
            expiryCandidates.push(rangeDates[rangeDates.length - 1].iso);
            detectedSignals.push(`Validity range detected (${rangeDates[0].iso} -> ${rangeDates[rangeDates.length - 1].iso})`);
            continue;
        }

        const hasDob = DOB_REGEX.test(line);
        const hasIssue = ISSUE_REGEX.test(line);
        const hasExpiry = EXPIRY_REGEX.test(line);

        // Track DOB dates explicitly so they are never promoted to expiry dates
        if (hasDob && !hasIssue && !hasExpiry) {
            for (const d of extractDatesFromLine(line, 'dob')) {
                ignoredDobDates.add(d.iso);
            }
            if (!extractDatesFromLine(line, 'dob').length && nextLine && !ISSUE_REGEX.test(nextLine) && !EXPIRY_REGEX.test(nextLine)) {
                for (const d of extractDatesFromLine(nextLine, 'dob')) {
                    ignoredDobDates.add(d.iso);
                }
            }
            continue;
        }

        // Mixed line containing both Issue & Expiry (common on Indian Passports/DLs side-by-side layout)
        if (hasIssue && hasExpiry) {
            const dates = extractDatesFromLine(line, 'expiry');
            if (dates.length >= 2) {
                const sorted = [...dates].sort((a, b) => a.iso.localeCompare(b.iso));
                issueCandidates.push(sorted[0].iso);
                expiryCandidates.push(sorted[sorted.length - 1].iso);
                detectedSignals.push(`Paired issue/expiry dates detected (${sorted[0].iso} / ${sorted[sorted.length - 1].iso})`);
                continue;
            }
        }

        if (hasExpiry) {
            let dates = extractDatesFromLine(line, 'expiry');
            if (!dates.length && nextLine && !DOB_REGEX.test(nextLine) && !ISSUE_REGEX.test(nextLine)) {
                dates = extractDatesFromLine(nextLine, 'expiry');
            }
            for (const d of dates) {
                if (!ignoredDobDates.has(d.iso)) {
                    expiryCandidates.push(d.iso);
                    detectedSignals.push(`Expiry label matched on "${line.slice(0, 60)}"`);
                }
            }
        }

        if (hasIssue) {
            let dates = extractDatesFromLine(line, 'issue');
            if (!dates.length && nextLine && !DOB_REGEX.test(nextLine) && !EXPIRY_REGEX.test(nextLine)) {
                dates = extractDatesFromLine(nextLine, 'issue');
            }
            for (const d of dates) {
                if (!ignoredDobDates.has(d.iso)) {
                    issueCandidates.push(d.iso);
                    detectedSignals.push(`Issue label matched on "${line.slice(0, 60)}"`);
                }
            }
        }
    }

    // Remove any DOB overlap just in case
    const validIssues = [...new Set(issueCandidates)].filter((d) => !ignoredDobDates.has(d)).sort();
    const validExpiries = [...new Set(expiryCandidates)].filter((d) => !ignoredDobDates.has(d)).sort();

    // If paired dates landed in both arrays or multiple expiry dates (e.g. NT & TR validity), keep earliest issue and latest expiry
    const issueDate = validIssues.length > 0 ? validIssues[0] : '';
    let expiryDate = validExpiries.length > 0 ? validExpiries[validExpiries.length - 1] : '';

    // Sanity guard: if detected expiryDate is somehow identical to issueDate and there are no multiple candidates, don't duplicate it as expiry
    if (expiryDate && issueDate && expiryDate === issueDate && validExpiries.length === 1 && !detectedSignals.some((s) => s.startsWith('Expiry'))) {
        expiryDate = '';
    }

    const warnings = [];
    if (!expiryDate) {
        warnings.push('Could not reliably detect an expiry date from the document. Please verify and enter the expiry date manually.');
    }
    if (!category) {
        warnings.push('Could not automatically identify the document category. Please select the appropriate category.');
    }

    return {
        title: suggestedTitle,
        category,
        documentNumber,
        issueDate,
        expiryDate,
        renewalCost,
        notes: '',
        detectedSignals,
        warnings,
    };
}

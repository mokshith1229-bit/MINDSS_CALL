import * as XLSX from 'xlsx';

const SSF = XLSX.SSF;
const utils = XLSX.utils;

const serialToIsoDate = (serial) => {
  if (SSF && typeof SSF.parse_date_code === 'function') {
    const parsed = SSF.parse_date_code(serial);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }
  const d = new Date(Date.UTC(1899, 11, 30) + Math.round(serial) * 86400000);
  return isNaN(d.getTime()) ? String(serial) : d.toISOString().slice(0, 10);
};

export const TARGET_FIELDS = [
  { key: 'serialNumber', label: 'S.No.', required: false },
  { key: 'date', label: 'Date', required: true },
  { key: 'presenterName', label: 'Name of Presenter / Applicant / Proposer', required: false },
  { key: 'proposerName', label: 'Proposer Name', required: false },
  { key: 'department', label: 'Department', required: false },
  { key: 'attendedMembers', label: 'Attended Member', required: false },
  { key: 'presentationTitle', label: 'Presentation Title', required: true },
  { key: 'abstract', label: 'Abstract', required: false },
];

const HEADER_SYNONYMS = {
  serialNumber: [
    's no',
    'sno',
    'sl no',
    'slno',
    'sr no',
    'srno',
    'si no',
    'serial number',
    'serial no',
    'serial',
    'item no',
    '#',
  ],
  date: [
    'presentation date',
    'date of presentation',
    'date',
    'presented date',
    'submitted date',
    'session date',
    'dt',
  ],
  presenterName: [
    'name of presenter / applicant / proposer',
    'name of presenter',
    'presenter name',
    'presenter',
    'applicant name',
    'applicant',
    'author',
    'speaker',
    'employee name',
    'submitted by',
    'name',
  ],
  proposerName: [
    'proposer name',
    'name of proposer',
    'proposer',
    'proposed by',
  ],
  department: [
    'department',
    'dept',
    'division',
    'vertical',
    'unit',
    'team',
  ],
  attendedMembers: [
    'attended member',
    'attended members',
    'attendees',
    'attendee',
    'members attended',
    'participants',
    'participant',
    'attended by',
    'attended',
  ],
  presentationTitle: [
    'presentation title',
    'title of presentation',
    'title',
    'topic',
    'subject',
    'project title',
    'idea title',
    'presentation',
    'name of presentation',
  ],
  abstract: [
    'abstract',
    'presentation abstract',
    'summary',
    'description',
    'overview',
    'synopsis',
    'brief',
    'details',
  ],
};

const normalizeHeader = (header) =>
  String(header || '')
    .toLowerCase()
    .replace(/[._/\\\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Automatically map Excel headers to presentation record fields without duplicates.
 */
export const autoMapHeaders = (headers = []) => {
  const mapping = {
    serialNumber: '',
    date: '',
    presenterName: '',
    proposerName: '',
    department: '',
    attendedMembers: '',
    presentationTitle: '',
    abstract: '',
  };
  const usedHeaders = new Set();

  // Pass 1: exact match against synonyms
  TARGET_FIELDS.forEach(({ key }) => {
    const synonyms = HEADER_SYNONYMS[key] || [];
    for (const syn of synonyms) {
      const match = headers.find(
        (h) => !usedHeaders.has(h) && normalizeHeader(h) === syn
      );
      if (match) {
        mapping[key] = match;
        usedHeaders.add(match);
        break;
      }
    }
  });

  // Pass 2: partial/includes match for anything still unmapped
  TARGET_FIELDS.forEach(({ key }) => {
    if (mapping[key]) return;
    const synonyms = HEADER_SYNONYMS[key] || [];
    for (const syn of synonyms) {
      const match = headers.find((h) => {
        if (usedHeaders.has(h)) return false;
        const norm = normalizeHeader(h);
        return norm.includes(syn) || syn.includes(norm);
      });
      if (match) {
        mapping[key] = match;
        usedHeaders.add(match);
        break;
      }
    }
  });

  return mapping;
};

const pad2 = (n) => String(n).padStart(2, '0');

/**
 * Extract cell display/normalized value cleanly, handling Excel date serials accurately.
 */
export const readWorksheetRows = (workbook, sheetName) => {
  const ws = workbook.Sheets[sheetName];
  if (!ws || !ws['!ref']) {
    return { headers: [], rows: [] };
  }

  const range = utils.decode_range(ws['!ref']);
  const rawMatrix = [];

  for (let R = range.s.r; R <= range.e.r; R++) {
    const rowValues = [];
    for (let C = range.s.c; C <= range.e.c; C++) {
      const cellRef = utils.encode_cell({ r: R, c: C });
      const cell = ws[cellRef];
      if (!cell) {
        rowValues.push('');
        continue;
      }

      let val = cell.v;
      if (cell.t === 'd' && val instanceof Date) {
        val = `${val.getFullYear()}-${pad2(val.getMonth() + 1)}-${pad2(val.getDate())}`;
      } else if (cell.t === 'n' && cell.z && SSF && typeof SSF.is_date === 'function' && SSF.is_date(cell.z)) {
        val = serialToIsoDate(cell.v);
      } else if (val === undefined || val === null) {
        val = cell.w || '';
      }

      rowValues.push(val);
    }
    rawMatrix.push(rowValues);
  }

  // Locate first non-empty header row
  let headerRowIdx = 0;
  while (
    headerRowIdx < rawMatrix.length &&
    !rawMatrix[headerRowIdx].some((v) => v !== null && v !== undefined && String(v).trim() !== '')
  ) {
    headerRowIdx++;
  }

  if (headerRowIdx >= rawMatrix.length) {
    return { headers: [], rows: [] };
  }

  const rawHeaders = rawMatrix[headerRowIdx];
  const seenHeaders = {};
  const headers = rawHeaders.map((h, i) => {
    const base = h !== null && h !== undefined && String(h).trim() !== ''
      ? String(h).trim()
      : `Column_${i + 1}`;
    if (seenHeaders[base]) {
      seenHeaders[base] += 1;
      return `${base} (${seenHeaders[base]})`;
    }
    seenHeaders[base] = 1;
    return base;
  });

  // Trim trailing completely empty columns generated by formatting
  let lastNonEmptyCol = headers.length - 1;
  while (lastNonEmptyCol >= 0) {
    const colHeader = rawHeaders[lastNonEmptyCol];
    const hasHeader = colHeader !== null && colHeader !== undefined && String(colHeader).trim() !== '';
    const hasAnyData = rawMatrix.slice(headerRowIdx + 1).some(
      (r) => r[lastNonEmptyCol] !== null && r[lastNonEmptyCol] !== undefined && String(r[lastNonEmptyCol]).trim() !== ''
    );
    if (hasHeader || hasAnyData) break;
    lastNonEmptyCol--;
  }

  const activeHeaders = headers.slice(0, lastNonEmptyCol + 1);
  const rows = [];

  for (let r = headerRowIdx + 1; r < rawMatrix.length; r++) {
    const rowArr = rawMatrix[r];
    const hasContent = activeHeaders.some((_, colIdx) => {
      const val = rowArr[colIdx];
      return val !== null && val !== undefined && String(val).trim() !== '';
    });
    if (!hasContent) continue;

    const rowObj = { _excelRowNumber: r + 1 };
    activeHeaders.forEach((h, colIdx) => {
      const val = rowArr[colIdx];
      rowObj[h] = val !== null && val !== undefined ? val : '';
    });
    rows.push(rowObj);
  }

  return { headers: activeHeaders, rows };
};

/**
 * Transform parsed raw Excel rows into mapped presentation record payloads,
 * preserving unmapped columns in extraFields.
 */
export const mapRowsForImport = (rawRows = [], headers = [], columnMapping = {}) => {
  const mappedHeadersSet = new Set(Object.values(columnMapping).filter(Boolean));
  const unmappedColumns = headers.filter((h) => !mappedHeadersSet.has(h));

  const mappedRows = rawRows.map((raw, idx) => {
    const extraFields = {};
    unmappedColumns.forEach((col) => {
      const val = raw[col];
      if (val !== null && val !== undefined && String(val).trim() !== '') {
        extraFields[col] = typeof val === 'string' ? val.trim() : val;
      }
    });

    const rawDateVal = columnMapping.date ? raw[columnMapping.date] : '';
    // Handle case where user mapped a numeric column as Date that wasn't auto-formatted as date
    let normalizedDateVal = rawDateVal;
    if (typeof rawDateVal === 'number' && rawDateVal > 1000 && rawDateVal < 100000) {
      normalizedDateVal = serialToIsoDate(rawDateVal);
    }

    return {
      rowNumber: raw._excelRowNumber || idx + 2,
      serialNumber: columnMapping.serialNumber && raw[columnMapping.serialNumber] !== undefined
        ? String(raw[columnMapping.serialNumber]).trim()
        : '',
      date: normalizedDateVal !== null && normalizedDateVal !== undefined ? String(normalizedDateVal).trim() : '',
      presenterName: columnMapping.presenterName && raw[columnMapping.presenterName] !== undefined
        ? String(raw[columnMapping.presenterName]).trim()
        : '',
      proposerName: columnMapping.proposerName && raw[columnMapping.proposerName] !== undefined
        ? String(raw[columnMapping.proposerName]).trim()
        : '',
      department: columnMapping.department && raw[columnMapping.department] !== undefined
        ? String(raw[columnMapping.department]).trim()
        : '',
      attendedMembers: columnMapping.attendedMembers && raw[columnMapping.attendedMembers] !== undefined
        ? String(raw[columnMapping.attendedMembers]).trim()
        : '',
      presentationTitle: columnMapping.presentationTitle && raw[columnMapping.presentationTitle] !== undefined
        ? String(raw[columnMapping.presentationTitle]).trim()
        : '',
      abstract: columnMapping.abstract && raw[columnMapping.abstract] !== undefined
        ? String(raw[columnMapping.abstract]).trim()
        : '',
      extraFields,
    };
  });

  return { mappedRows, unmappedColumns };
};

export const formatDisplayDate = (dateVal) => {
  if (!dateVal) return '—';
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
  } catch {
    return '—';
  }
};

export const toDateInputValue = (dateVal) => {
  if (!dateVal) return '';
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return '';
    return d.toISOString().slice(0, 10);
  } catch {
    return '';
  }
};

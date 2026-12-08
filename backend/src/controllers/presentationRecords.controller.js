const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const mongoose = require('mongoose');
const PresentationRecord = require('../models/PresentationRecord.model');
const PresentationImportBatch = require('../models/PresentationImportBatch.model');
const PresentationUploadChunk = require('../models/PresentationUploadChunk.model');
const AuditLog = require('../models/AuditLog.model');
const ApiResponse = require('../utils/ApiResponse');
const ApiError = require('../utils/ApiError');
const {
  isS3Configured,
  uploadBuffer,
  deleteFile,
  generatePresignedDownloadUrl,
  createMultipartUpload,
  uploadMultipartPart,
  completeMultipartUpload,
  abortMultipartUpload,
} = require('../services/s3.service');

const MAX_IMPORT_ROWS = 5000;
const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25MB (Excel)
const MAX_PDF_SIZE_BYTES = 200 * 1024 * 1024; // 200MB (PDF)

const buildUserMeta = (user) => {
  if (!user) return null;
  return {
    id: user._id || null,
    name: user.name || '',
    email: user.email || '',
    role: user.role || '',
  };
};

const recordAudit = async (req, action, details = {}) => {
  try {
    if (!req.user) return;
    await AuditLog.create({
      user: req.user._id,
      action,
      resource: 'PresentationRecord',
      details,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
  } catch (err) {
    console.error('PresentationRecord audit log error:', err.message);
  }
};

/**
 * Parse and validate a date input into a normalized UTC midnight Date object.
 * Supports Date instances, Excel serial numbers, YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, etc.
 */
const parsePresentationDate = (rawValue) => {
  if (rawValue === null || rawValue === undefined || rawValue === '') {
    return null;
  }

  if (rawValue instanceof Date) {
    if (isNaN(rawValue.getTime())) return null;
    return new Date(Date.UTC(rawValue.getUTCFullYear(), rawValue.getUTCMonth(), rawValue.getUTCDate()));
  }

  // Handle numeric Excel date serials (roughly 1900-2173)
  if (typeof rawValue === 'number' && Number.isFinite(rawValue) && rawValue > 0 && rawValue < 100000) {
    const utcMs = Date.UTC(1899, 11, 30) + Math.round(rawValue) * 86400000;
    const d = new Date(utcMs);
    if (!isNaN(d.getTime())) {
      return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    }
  }

  const str = String(rawValue).trim();
  if (!str) return null;

  // Numeric string representing Excel serial
  if (/^\d{4,5}(\.\d+)?$/.test(str)) {
    const serial = parseFloat(str);
    if (serial > 1000 && serial < 100000) {
      const utcMs = Date.UTC(1899, 11, 30) + Math.round(serial) * 86400000;
      const d = new Date(utcMs);
      if (!isNaN(d.getTime())) {
        return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
      }
    }
  }

  // ISO YYYY-MM-DD (optionally with time)
  const isoMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/);
  if (isoMatch) {
    const year = parseInt(isoMatch[1], 10);
    const month = parseInt(isoMatch[2], 10);
    const day = parseInt(isoMatch[3], 10);
    const d = new Date(Date.UTC(year, month - 1, day));
    if (d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day) {
      return d;
    }
    return null;
  }

  // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY (with fallback to MM/DD/YYYY if month > 12)
  const dmyMatch = str.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})$/);
  if (dmyMatch) {
    let p1 = parseInt(dmyMatch[1], 10);
    let p2 = parseInt(dmyMatch[2], 10);
    let year = parseInt(dmyMatch[3], 10);
    if (year < 100) {
      year += year >= 70 ? 1900 : 2000;
    }
    let day = p1;
    let month = p2;
    if (p2 > 12 && p1 <= 12) {
      // MM/DD/YYYY
      month = p1;
      day = p2;
    }
    const d = new Date(Date.UTC(year, month - 1, day));
    if (d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day) {
      return d;
    }
    return null;
  }

  // Natural date strings like "15 Mar 2024", "March 15, 2024"
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime()) && parsed.getFullYear() >= 1900 && parsed.getFullYear() <= 2150) {
    return new Date(Date.UTC(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()));
  }

  return null;
};

const normalizeText = (val) => {
  if (val === null || val === undefined) return '';
  return String(val).replace(/\s+/g, ' ').trim();
};

const buildDuplicateKey = (dateObj, presentationTitle, presenterName) => {
  const datePart = dateObj ? dateObj.toISOString().slice(0, 10) : '';
  const titlePart = normalizeText(presentationTitle).toLowerCase();
  const presenterPart = normalizeText(presenterName).toLowerCase();
  return `${datePart}||${titlePart}||${presenterPart}`;
};

const computeKPIs = async () => {
  const [totalPresentations, pdfAttachments, uniquePresentersAgg, departmentAgg] = await Promise.all([
    PresentationRecord.countDocuments({}),
    PresentationRecord.countDocuments({ pdfFileKey: { $nin: [null, ''] } }),
    PresentationRecord.aggregate([
      {
        $project: {
          normPresenter: {
            $toLower: { $trim: { input: { $ifNull: ['$presenterName', ''] } } },
          },
        },
      },
      {
        $match: {
          normPresenter: { $nin: ['', '-', '—', 'n/a', 'na', 'none', 'unknown'] },
        },
      },
      {
        $group: {
          _id: '$normPresenter',
        },
      },
      {
        $count: 'count',
      },
    ]),
    PresentationRecord.aggregate([
      {
        $project: {
          rawDept: { $trim: { input: { $ifNull: ['$department', ''] } } },
          normPresenter: {
            $toLower: { $trim: { input: { $ifNull: ['$presenterName', ''] } } },
          },
          hasPdf: {
            $cond: [
              {
                $and: [
                  { $ne: ['$pdfFileKey', null] },
                  { $ne: ['$pdfFileKey', ''] },
                ],
              },
              1,
              0,
            ],
          },
        },
      },
      {
        $project: {
          displayDept: {
            $cond: [
              { $in: [{ $toLower: '$rawDept' }, ['', '-', '—', 'n/a', 'na', 'none']] },
              'Unspecified',
              '$rawDept',
            ],
          },
          normDept: {
            $cond: [
              { $in: [{ $toLower: '$rawDept' }, ['', '-', '—', 'n/a', 'na', 'none']] },
              '__unspecified__',
              { $toLower: '$rawDept' },
            ],
          },
          normPresenter: 1,
          hasPdf: 1,
        },
      },
      {
        $group: {
          _id: '$normDept',
          department: { $first: '$displayDept' },
          count: { $sum: 1 },
          pdfCount: { $sum: '$hasPdf' },
          presentersSet: { $addToSet: '$normPresenter' },
        },
      },
      {
        $project: {
          _id: 0,
          department: 1,
          count: 1,
          pdfCount: 1,
          uniquePresenters: {
            $size: {
              $filter: {
                input: '$presentersSet',
                as: 'p',
                cond: { $not: [{ $in: ['$$p', ['', '-', '—', 'n/a', 'na', 'none', 'unknown']] }] },
              },
            },
          },
        },
      },
      { $sort: { count: -1, department: 1 } },
    ]),
  ]);

  const totalPresenters = uniquePresentersAgg[0]?.count || 0;
  const totalHours = totalPresentations * 2;
  const departmentBreakdown = (departmentAgg || []).map((item) => ({
    ...item,
    percentage: totalPresentations > 0 ? Math.round((item.count / totalPresentations) * 1000) / 10 : 0,
  }));

  return {
    totalPresentations,
    totalPresenters,
    totalHours,
    pdfAttachments,
    departmentBreakdown,
  };
};

const storeBufferFile = async (file, folderPrefix) => {
  const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
  const safeOriginal = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
  const objectKey = `uploads/${folderPrefix}/${uniqueSuffix}-${safeOriginal}`;

  if (isS3Configured()) {
    await uploadBuffer(file.buffer, objectKey, file.mimetype);
    return {
      storageProvider: 's3',
      objectKey,
    };
  }

  // Local fallback for dev without S3 creds
  const uploadsDir = path.resolve('uploads', folderPrefix);
  fs.mkdirSync(uploadsDir, { recursive: true });
  const localFileName = `${uniqueSuffix}-${safeOriginal}`;
  const localFullPath = path.join(uploadsDir, localFileName);
  fs.writeFileSync(localFullPath, file.buffer);
  return {
    storageProvider: 'local',
    objectKey: `${folderPrefix}/${localFileName}`,
  };
};

const removeStoredFile = async (storageProvider, objectKey) => {
  if (!objectKey) return;
  try {
    if (storageProvider === 's3') {
      await deleteFile(objectKey);
    } else if (storageProvider === 'local') {
      const localPath = path.resolve('uploads', objectKey);
      if (fs.existsSync(localPath)) {
        fs.unlinkSync(localPath);
      }
    }
  } catch (err) {
    console.warn(`Failed to delete stored file (${storageProvider}: ${objectKey}):`, err.message);
  }
};

const validateAndClassifyImportRows = async (rawRows) => {
  if (!Array.isArray(rawRows)) {
    throw new ApiError(400, 'Import rows must be an array');
  }
  if (rawRows.length === 0) {
    throw new ApiError(400, 'No rows provided for import');
  }
  if (rawRows.length > MAX_IMPORT_ROWS) {
    throw new ApiError(400, `Import exceeds maximum limit of ${MAX_IMPORT_ROWS} rows per batch`);
  }

  // Fetch minimal projection of existing records for fast duplicate checking
  const existingRecords = await PresentationRecord.find({})
    .select('date presentationTitle presenterName')
    .lean();

  const existingKeys = new Set(
    existingRecords.map((rec) =>
      buildDuplicateKey(new Date(rec.date), rec.presentationTitle, rec.presenterName)
    )
  );
  const seenInBatch = new Set();

  const validRows = [];
  const duplicateRows = [];
  const invalidRows = [];

  rawRows.forEach((raw, idx) => {
    const rowNumber = raw.rowNumber || idx + 1;
    const serialNumber = normalizeText(raw.serialNumber);
    const rawDate = raw.date;
    const presenterName = normalizeText(raw.presenterName);
    const proposerName = normalizeText(raw.proposerName);
    const department = normalizeText(raw.department);
    const attendedMembers = normalizeText(raw.attendedMembers);
    const presentationTitle = normalizeText(raw.presentationTitle);
    const abstract = raw.abstract !== null && raw.abstract !== undefined
      ? String(raw.abstract).trim()
      : '';
    const extraFields = raw.extraFields && typeof raw.extraFields === 'object' ? raw.extraFields : {};

    const reasons = [];
    const parsedDate = parsePresentationDate(rawDate);
    if (!parsedDate) {
      reasons.push(
        rawDate === null || rawDate === undefined || String(rawDate).trim() === ''
          ? 'Missing presentation date'
          : `Invalid date value "${String(rawDate).trim()}"`
      );
    }

    if (!presentationTitle) {
      reasons.push('Missing presentation title');
    }

    if (reasons.length > 0) {
      invalidRows.push({
        rowNumber,
        presentationTitle: presentationTitle || '(Untitled)',
        presenterName,
        reasons,
      });
      return;
    }

    const dupKey = buildDuplicateKey(parsedDate, presentationTitle, presenterName);
    if (existingKeys.has(dupKey)) {
      duplicateRows.push({
        rowNumber,
        presentationTitle,
        presenterName,
        date: parsedDate.toISOString().slice(0, 10),
        reason: 'Already exists in database',
      });
      return;
    }

    if (seenInBatch.has(dupKey)) {
      duplicateRows.push({
        rowNumber,
        presentationTitle,
        presenterName,
        date: parsedDate.toISOString().slice(0, 10),
        reason: 'Duplicate row within uploaded spreadsheet',
      });
      return;
    }

    seenInBatch.add(dupKey);
    validRows.push({
      rowNumber,
      serialNumber,
      date: parsedDate,
      presenterName,
      proposerName,
      department,
      attendedMembers,
      presentationTitle,
      abstract,
      extraFields,
    });
  });

  return {
    totalDetected: rawRows.length,
    validRows,
    duplicateRows,
    invalidRows,
  };
};

// @desc    Get KPI summary for Presentation Records
// @route   GET /api/v1/presentation-records/kpis
// @access  Private (Authorized internal roles)
exports.getKPIs = async (req, res, next) => {
  try {
    const kpis = await computeKPIs();
    res.status(200).json(new ApiResponse(200, kpis, 'KPI summary retrieved successfully'));
  } catch (err) {
    next(err);
  }
};

// @desc    Get paginated presentation records with search, date filters & sorting
// @route   GET /api/v1/presentation-records
// @access  Private (Authorized internal roles)
exports.getPresentationRecords = async (req, res, next) => {
  try {
    const {
      search = '',
      department = '',
      startDate = '',
      endDate = '',
      sortBy = 'date',
      sortOrder = 'desc',
      page = 1,
      limit = 25,
    } = req.query;

    const query = {};

    if (department && department.trim()) {
      const deptTrimmed = department.trim();
      if (deptTrimmed.toLowerCase() === 'unspecified') {
        query.$and = [
          {
            $or: [
              { department: { $exists: false } },
              { department: null },
              { department: { $in: ['', '-', '—', 'n/a', 'na', 'none', 'N/A', 'NA'] } },
            ],
          },
        ];
      } else {
        const escapedDept = deptTrimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        query.department = new RegExp(`^\\s*${escapedDept}\\s*$`, 'i');
      }
    }

    if (search && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      query.$or = [
        { serialNumber: regex },
        { presenterName: regex },
        { proposerName: regex },
        { department: regex },
        { attendedMembers: regex },
        { presentationTitle: regex },
      ];
    }

    if (startDate || endDate) {
      query.date = {};
      if (startDate) {
        const parsedStart = parsePresentationDate(startDate);
        if (parsedStart) {
          query.date.$gte = parsedStart;
        }
      }
      if (endDate) {
        const parsedEnd = parsePresentationDate(endDate);
        if (parsedEnd) {
          const endOfDay = new Date(parsedEnd.getTime() + 86399999);
          query.date.$lte = endOfDay;
        }
      }
      if (Object.keys(query.date).length === 0) {
        delete query.date;
      }
    }

    const allowedSortFields = ['serialNumber', 'date', 'presenterName', 'proposerName', 'department', 'attendedMembers', 'presentationTitle', 'createdAt', 'updatedAt'];
    const safeSortBy = allowedSortFields.includes(sortBy) ? sortBy : 'date';
    const safeSortOrder = sortOrder === 'asc' ? 1 : -1;

    const parsedPage = Math.max(1, parseInt(page, 10) || 1);
    const parsedLimit = Math.min(200, Math.max(1, parseInt(limit, 10) || 25));
    const skip = (parsedPage - 1) * parsedLimit;

    let findQuery = PresentationRecord.find(query)
      .sort({ [safeSortBy]: safeSortOrder, createdAt: -1 })
      .skip(skip)
      .limit(parsedLimit)
      .lean();
    if (safeSortBy === 'serialNumber') {
      findQuery = findQuery.collation({ locale: 'en', numericOrdering: true });
    }

    const [records, totalFiltered, kpis] = await Promise.all([
      findQuery,
      PresentationRecord.countDocuments(query),
      computeKPIs(),
    ]);

    res.status(200).json(
      new ApiResponse(
        200,
        {
          records,
          pagination: {
            total: totalFiltered,
            page: parsedPage,
            limit: parsedLimit,
            totalPages: Math.ceil(totalFiltered / parsedLimit) || 1,
          },
          kpis,
        },
        'Presentation records retrieved successfully'
      )
    );
  } catch (err) {
    next(err);
  }
};

// @desc    Get single presentation record by ID
// @route   GET /api/v1/presentation-records/:id
// @access  Private (Authorized internal roles)
exports.getPresentationRecordById = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(new ApiError(400, 'Invalid presentation record ID'));
    }

    const record = await PresentationRecord.findById(req.params.id).lean();
    if (!record) {
      return next(new ApiError(404, 'Presentation record not found'));
    }

    res.status(200).json(new ApiResponse(200, { record }, 'Presentation record retrieved'));
  } catch (err) {
    next(err);
  }
};

// @desc    Create a single presentation record manually (Developer only)
// @route   POST /api/v1/presentation-records
// @access  Private (DEVELOPER only)
exports.createPresentationRecord = async (req, res, next) => {
  try {
    const { serialNumber, date, presenterName, proposerName, department, attendedMembers, presentationTitle, abstract, extraFields } = req.body;

    const parsedDate = parsePresentationDate(date);
    if (!parsedDate) {
      return next(new ApiError(400, 'A valid presentation date is required'));
    }

    const cleanTitle = normalizeText(presentationTitle);
    if (!cleanTitle) {
      return next(new ApiError(400, 'Presentation title is required'));
    }

    const cleanSerial = normalizeText(serialNumber);
    const cleanPresenter = normalizeText(presenterName);
    const cleanProposer = normalizeText(proposerName);
    const cleanDepartment = normalizeText(department);
    const cleanAttendedMembers = normalizeText(attendedMembers);
    const cleanAbstract = abstract !== undefined && abstract !== null ? String(abstract).trim() : '';

    const userMeta = buildUserMeta(req.user);

    const record = await PresentationRecord.create({
      serialNumber: cleanSerial,
      date: parsedDate,
      presenterName: cleanPresenter,
      proposerName: cleanProposer,
      department: cleanDepartment,
      attendedMembers: cleanAttendedMembers,
      presentationTitle: cleanTitle,
      abstract: cleanAbstract,
      extraFields: extraFields && typeof extraFields === 'object' ? extraFields : {},
      createdBy: userMeta,
      updatedBy: userMeta,
      publicVisibility: {
        status: 'Published',
        publishedAt: new Date(),
        publishedBy: userMeta?.email || userMeta?.name || 'System',
        allowPdfDownload: true,
      },
    });

    await recordAudit(req, 'CREATE_PRESENTATION_RECORD', {
      recordId: record._id,
      presentationTitle: cleanTitle,
      presenterName: cleanPresenter,
      date: parsedDate.toISOString().slice(0, 10),
    });

    const kpis = await computeKPIs();

    res.status(201).json(
      new ApiResponse(201, { record, kpis }, 'Presentation record created successfully')
    );
  } catch (err) {
    next(err);
  }
};

// @desc    Validate mapped Excel rows against DB & in-file duplicates before import
// @route   POST /api/v1/presentation-records/import/validate
// @access  Private (DEVELOPER only)
exports.validateBulkImport = async (req, res, next) => {
  try {
    const { rows } = req.body;
    const analysis = await validateAndClassifyImportRows(rows);

    res.status(200).json(
      new ApiResponse(
        200,
        {
          totalDetected: analysis.totalDetected,
          validCount: analysis.validRows.length,
          duplicateCount: analysis.duplicateRows.length,
          errorCount: analysis.invalidRows.length,
          duplicateDetails: analysis.duplicateRows.slice(0, 50),
          errorDetails: analysis.invalidRows.slice(0, 50),
        },
        'Import validation completed'
      )
    );
  } catch (err) {
    next(err);
  }
};

// @desc    Bulk import presentation records from Excel and preserve source file
// @route   POST /api/v1/presentation-records/import
// @access  Private (DEVELOPER only)
exports.bulkImportPresentations = async (req, res, next) => {
  try {
    let { rows, sheetName, availableSheets, columnMapping, unmappedColumns } = req.body;

    if (typeof rows === 'string') {
      try { rows = JSON.parse(rows); } catch { rows = null; }
    }
    if (typeof availableSheets === 'string') {
      try { availableSheets = JSON.parse(availableSheets); } catch { availableSheets = []; }
    }
    if (typeof columnMapping === 'string') {
      try { columnMapping = JSON.parse(columnMapping); } catch { columnMapping = {}; }
    }
    if (typeof unmappedColumns === 'string') {
      try { unmappedColumns = JSON.parse(unmappedColumns); } catch { unmappedColumns = []; }
    }

    if (!req.file) {
      return next(new ApiError(400, 'Original Excel file (.xlsx or .xls) is required'));
    }

    const analysis = await validateAndClassifyImportRows(rows);

    if (analysis.validRows.length === 0) {
      return res.status(200).json(
        new ApiResponse(
          200,
          {
            imported: false,
            summary: {
              totalDetected: analysis.totalDetected,
              successfullyImported: 0,
              skippedCount: analysis.duplicateRows.length + analysis.invalidRows.length,
              duplicateCount: analysis.duplicateRows.length,
              errorCount: analysis.invalidRows.length,
              duplicateDetails: analysis.duplicateRows.slice(0, 50),
              errorDetails: analysis.invalidRows.slice(0, 50),
            },
          },
          'No valid non-duplicate records found to import'
        )
      );
    }

    // Store original Excel file in private S3 (or local fallback)
    const storedExcel = await storeBufferFile(req.file, 'presentation-imports');
    const userMeta = buildUserMeta(req.user);

    const summaryStats = {
      totalDetected: analysis.totalDetected,
      successfullyImported: analysis.validRows.length,
      skippedCount: analysis.duplicateRows.length + analysis.invalidRows.length,
      duplicateCount: analysis.duplicateRows.length,
      errorCount: analysis.invalidRows.length,
    };

    const batch = await PresentationImportBatch.create({
      originalFileName: req.file.originalname,
      fileKey: storedExcel.objectKey,
      storageProvider: storedExcel.storageProvider,
      fileSize: req.file.size || 0,
      mimeType: req.file.mimetype || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      sheetName: sheetName || 'Sheet1',
      availableSheets: Array.isArray(availableSheets) ? availableSheets : [sheetName || 'Sheet1'],
      columnMapping: columnMapping || {},
      unmappedColumns: Array.isArray(unmappedColumns) ? unmappedColumns : [],
      stats: summaryStats,
      uploadedBy: userMeta,
    });

    const docsToInsert = analysis.validRows.map((item) => ({
      serialNumber: item.serialNumber || '',
      date: item.date,
      presenterName: item.presenterName,
      proposerName: item.proposerName,
      department: item.department,
      attendedMembers: item.attendedMembers || '',
      presentationTitle: item.presentationTitle,
      abstract: item.abstract,
      extraFields: item.extraFields || {},
      sourceExcelFileName: req.file.originalname,
      importBatchId: batch._id,
      createdBy: userMeta,
      updatedBy: userMeta,
      publicVisibility: {
        status: 'Published',
        publishedAt: new Date(),
        publishedBy: userMeta?.email || userMeta?.name || 'System',
        allowPdfDownload: true,
      },
    }));

    await PresentationRecord.insertMany(docsToInsert, { ordered: false });

    await recordAudit(req, 'BULK_IMPORT_PRESENTATIONS', {
      batchId: batch._id,
      originalFileName: req.file.originalname,
      sheetName: batch.sheetName,
      ...summaryStats,
    });

    const kpis = await computeKPIs();

    res.status(201).json(
      new ApiResponse(
        201,
        {
          imported: true,
          batch,
          kpis,
          summary: {
            ...summaryStats,
            sourceExcelFileName: req.file.originalname,
            batchId: batch._id,
            duplicateDetails: analysis.duplicateRows.slice(0, 50),
            errorDetails: analysis.invalidRows.slice(0, 50),
          },
        },
        `Successfully imported ${summaryStats.successfullyImported} presentation records`
      )
    );
  } catch (err) {
    next(err);
  }
};

// @desc    Update an existing presentation record (Developer only)
// @route   PUT /api/v1/presentation-records/:id
// @access  Private (DEVELOPER only)
exports.updatePresentationRecord = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(new ApiError(400, 'Invalid presentation record ID'));
    }

    const record = await PresentationRecord.findById(req.params.id);
    if (!record) {
      return next(new ApiError(404, 'Presentation record not found'));
    }

    const { serialNumber, date, presenterName, proposerName, department, attendedMembers, presentationTitle, abstract, extraFields } = req.body;

    const previousValues = {
      serialNumber: record.serialNumber,
      date: record.date,
      presenterName: record.presenterName,
      proposerName: record.proposerName,
      department: record.department,
      attendedMembers: record.attendedMembers,
      presentationTitle: record.presentationTitle,
      abstract: record.abstract,
    };

    if (serialNumber !== undefined) {
      record.serialNumber = normalizeText(serialNumber);
    }

    if (date !== undefined) {
      const parsedDate = parsePresentationDate(date);
      if (!parsedDate) {
        return next(new ApiError(400, 'Invalid presentation date'));
      }
      record.date = parsedDate;
    }

    if (presentationTitle !== undefined) {
      const cleanTitle = normalizeText(presentationTitle);
      if (!cleanTitle) {
        return next(new ApiError(400, 'Presentation title cannot be empty'));
      }
      record.presentationTitle = cleanTitle;
    }

    if (presenterName !== undefined) {
      record.presenterName = normalizeText(presenterName);
    }

    if (proposerName !== undefined) {
      record.proposerName = normalizeText(proposerName);
    }

    if (department !== undefined) {
      record.department = normalizeText(department);
    }

    if (attendedMembers !== undefined) {
      record.attendedMembers = normalizeText(attendedMembers);
    }

    if (abstract !== undefined) {
      record.abstract = abstract === null ? '' : String(abstract).trim();
    }

    if (extraFields !== undefined && typeof extraFields === 'object') {
      record.extraFields = extraFields;
    }

    record.updatedBy = buildUserMeta(req.user);
    await record.save();

    await recordAudit(req, 'UPDATE_PRESENTATION_RECORD', {
      recordId: record._id,
      previousValues,
      updatedValues: {
        date: record.date,
        presenterName: record.presenterName,
        proposerName: record.proposerName,
        department: record.department,
        presentationTitle: record.presentationTitle,
        abstract: record.abstract,
      },
    });

    const kpis = await computeKPIs();

    res.status(200).json(
      new ApiResponse(200, { record, kpis }, 'Presentation record updated successfully')
    );
  } catch (err) {
    next(err);
  }
};

const finalizeRecordPdfMetadata = async (req, record, { objectKey, originalname, mimetype, size, storageProvider }) => {
  const previousPdfKey = record.pdfFileKey;
  const previousStorageProvider = record.pdfStorageProvider;
  const userMeta = buildUserMeta(req.user);

  record.pdfFileKey = objectKey;
  record.pdfFileName = originalname;
  record.pdfMimeType = mimetype || 'application/pdf';
  record.pdfFileSize = size || 0;
  record.pdfStorageProvider = storageProvider;
  record.pdfUploadedAt = new Date();
  record.pdfUploadedBy = userMeta;
  record.updatedBy = userMeta;

  await record.save();

  // Remove previous PDF if replacing
  if (previousPdfKey && previousPdfKey !== objectKey) {
    await removeStoredFile(previousStorageProvider, previousPdfKey);
  }

  await recordAudit(req, previousPdfKey ? 'REPLACE_PRESENTATION_PDF' : 'UPLOAD_PRESENTATION_PDF', {
    recordId: record._id,
    pdfFileName: record.pdfFileName,
    pdfFileSize: record.pdfFileSize,
    replacedPreviousKey: previousPdfKey || null,
  });

  const kpis = await computeKPIs();
  return { record, kpis, replaced: Boolean(previousPdfKey) };
};

const savePresentationPdfAttachment = async (req, record, filePayload) => {
  const { buffer, originalname, mimetype, size } = filePayload;

  // Validate PDF magic bytes (%PDF-)
  const headerSlice = buffer.slice(0, 5).toString('utf8');
  if (headerSlice !== '%PDF-') {
    throw new ApiError(400, 'Invalid PDF content. The uploaded file is not a valid PDF document.');
  }

  if (size > MAX_PDF_SIZE_BYTES) {
    throw new ApiError(400, 'PDF file size exceeds the 200MB limit');
  }

  const storedPdf = await storeBufferFile(
    { buffer, originalname, mimetype: mimetype || 'application/pdf' },
    `presentation-pdfs/${record._id}`
  );

  return await finalizeRecordPdfMetadata(req, record, {
    objectKey: storedPdf.objectKey,
    originalname,
    mimetype,
    size: size || buffer.length || 0,
    storageProvider: storedPdf.storageProvider,
  });
};

// @desc    Upload or replace PDF attachment for a presentation record (Developer only)
// @route   POST /api/v1/presentation-records/:id/pdf
// @access  Private (DEVELOPER only)
exports.uploadPresentationPdf = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(new ApiError(400, 'Invalid presentation record ID'));
    }

    const record = await PresentationRecord.findById(req.params.id);
    if (!record) {
      return next(new ApiError(404, 'Presentation record not found'));
    }

    if (!req.file) {
      return next(new ApiError(400, 'PDF file is required'));
    }

    const result = await savePresentationPdfAttachment(req, record, {
      buffer: req.file.buffer,
      originalname: req.file.originalname,
      mimetype: req.file.mimetype,
      size: req.file.size,
    });

    res.status(200).json(
      new ApiResponse(
        200,
        { record: result.record, kpis: result.kpis },
        result.replaced ? 'PDF attachment replaced successfully' : 'PDF attachment uploaded successfully'
      )
    );
  } catch (err) {
    next(err);
  }
};

// @desc    Initialize a chunked PDF upload session (bypasses serverless payload size limits)
// @route   POST /api/v1/presentation-records/:id/pdf/chunked/init
// @access  Private (DEVELOPER only)
exports.initChunkedPresentationPdf = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(new ApiError(400, 'Invalid presentation record ID'));
    }

    const record = await PresentationRecord.findById(req.params.id).select('_id').lean();
    if (!record) {
      return next(new ApiError(404, 'Presentation record not found'));
    }

    const { fileName, fileSize, mimeType, totalChunks } = req.body || {};
    const cleanName = String(fileName || '').trim();
    const ext = path.extname(cleanName).toLowerCase();
    if (ext !== '.pdf') {
      return next(new ApiError(400, 'Invalid file type. Only PDF documents (.pdf) are allowed.'));
    }

    const normalizedMime = String(mimeType || 'application/pdf').toLowerCase();
    if (normalizedMime !== 'application/pdf') {
      return next(new ApiError(400, 'Invalid file type. Only application/pdf MIME type is allowed.'));
    }

    const parsedSize = Number(fileSize);
    if (!Number.isFinite(parsedSize) || parsedSize <= 0 || parsedSize > MAX_PDF_SIZE_BYTES) {
      return next(new ApiError(400, 'PDF file size must be between 1 byte and 200MB'));
    }

    const parsedChunks = Number(totalChunks);
    if (!Number.isInteger(parsedChunks) || parsedChunks < 1 || parsedChunks > 150) {
      return next(new ApiError(400, 'Invalid total chunk count'));
    }

    const uploadId = crypto.randomUUID();
    const safeOriginal = cleanName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
    const useS3 = isS3Configured();
    const objectKey = useS3
      ? `uploads/presentation-pdfs/${record._id}/${uniqueSuffix}-${safeOriginal}`
      : `presentation-pdfs/${record._id}/${uniqueSuffix}-${safeOriginal}`;
    const s3UploadId = useS3 ? await createMultipartUpload(objectKey, 'application/pdf') : null;

    await PresentationUploadChunk.create({
      uploadId,
      recordId: record._id,
      uploadedById: req.user._id,
      fileName: cleanName,
      fileSize: parsedSize,
      mimeType: 'application/pdf',
      totalChunks: parsedChunks,
      s3UploadId,
      objectKey,
      storageProvider: useS3 ? 's3' : 'local',
      s3Parts: [],
      chunkIndex: -1,
    });

    res.status(200).json(new ApiResponse(200, { uploadId }, 'Chunked PDF upload initialized'));
  } catch (err) {
    next(err);
  }
};

// @desc    Upload a single binary chunk for an active PDF upload session (streams 6MB pairs directly to S3)
// @route   POST /api/v1/presentation-records/:id/pdf/chunked/:uploadId/chunk/:chunkIndex
// @access  Private (DEVELOPER only)
exports.uploadChunkedPresentationPdfPart = async (req, res, next) => {
  try {
    const { id, uploadId, chunkIndex } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new ApiError(400, 'Invalid presentation record ID'));
    }

    const parsedIdx = Number(chunkIndex);
    if (!Number.isInteger(parsedIdx) || parsedIdx < 0) {
      return next(new ApiError(400, 'Invalid chunk index'));
    }

    if (!req.file || !req.file.buffer) {
      return next(new ApiError(400, 'Chunk payload is required'));
    }

    const session = await PresentationUploadChunk.findOne({ uploadId, chunkIndex: -1 }).lean();
    if (!session || session.recordId.toString() !== id || session.uploadedById.toString() !== req.user._id.toString()) {
      return next(new ApiError(404, 'Upload session not found or expired'));
    }

    if (parsedIdx >= session.totalChunks) {
      return next(new ApiError(400, 'Chunk index exceeds declared totalChunks'));
    }

    // Validate PDF magic header bytes immediately on the first chunk
    if (parsedIdx === 0) {
      const headerSlice = req.file.buffer.slice(0, 5).toString('utf8');
      if (headerSlice !== '%PDF-') {
        if (session.storageProvider === 's3' && session.s3UploadId) {
          abortMultipartUpload(session.objectKey, session.s3UploadId).catch(() => {});
        }
        await PresentationUploadChunk.deleteMany({ uploadId }).catch(() => {});
        return next(new ApiError(400, 'Invalid PDF content. The uploaded file is not a valid PDF document.'));
      }
    }

    // Pair 3MB chunks into >= 5MB S3 multipart parts on the fly so large files never wait on one final request
    if (session.storageProvider === 's3' && session.s3UploadId) {
      if (parsedIdx % 2 === 1) {
        const partNumber = Math.floor(parsedIdx / 2) + 1;
        const alreadyUploaded = (session.s3Parts || []).some((p) => p.PartNumber === partNumber);
        if (!alreadyUploaded) {
          const prevChunk = await PresentationUploadChunk.findOne({ uploadId, chunkIndex: parsedIdx - 1 }).lean();
          if (!prevChunk || !prevChunk.data) {
            return next(new ApiError(400, `Missing preceding chunk ${parsedIdx - 1}`));
          }
          const prevBuf = Buffer.isBuffer(prevChunk.data)
            ? prevChunk.data
            : Buffer.from(prevChunk.data.buffer || prevChunk.data);
          const combinedBuffer = Buffer.concat([prevBuf, req.file.buffer]);

          const partMeta = await uploadMultipartPart(session.objectKey, session.s3UploadId, partNumber, combinedBuffer);
          await PresentationUploadChunk.updateOne(
            { uploadId, chunkIndex: -1 },
            { $push: { s3Parts: partMeta } }
          );
          await PresentationUploadChunk.deleteOne({ uploadId, chunkIndex: parsedIdx - 1 });
        }
        return res.status(200).json(new ApiResponse(200, { chunkIndex: parsedIdx, partNumber }, 'Chunk uploaded to S3'));
      }
    }

    await PresentationUploadChunk.findOneAndUpdate(
      { uploadId, chunkIndex: parsedIdx },
      {
        $set: {
          recordId: session.recordId,
          uploadedById: session.uploadedById,
          chunkIndex: parsedIdx,
          data: req.file.buffer,
          createdAt: new Date(),
        },
      },
      { upsert: true }
    );

    res.status(200).json(new ApiResponse(200, { chunkIndex: parsedIdx }, 'Chunk uploaded'));
  } catch (err) {
    next(err);
  }
};

// @desc    Complete S3 multipart upload (or assemble local chunks) and attach PDF to record
// @route   POST /api/v1/presentation-records/:id/pdf/chunked/:uploadId/complete
// @access  Private (DEVELOPER only)
exports.completeChunkedPresentationPdf = async (req, res, next) => {
  const { id, uploadId } = req.params;
  let session = null;
  let completedS3 = false;
  try {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new ApiError(400, 'Invalid presentation record ID'));
    }

    const record = await PresentationRecord.findById(id);
    if (!record) {
      return next(new ApiError(404, 'Presentation record not found'));
    }

    session = await PresentationUploadChunk.findOne({ uploadId, chunkIndex: -1 }).lean();
    if (!session || session.recordId.toString() !== id || session.uploadedById.toString() !== req.user._id.toString()) {
      return next(new ApiError(404, 'Upload session not found or expired'));
    }

    let result;
    if (session.storageProvider === 's3' && session.s3UploadId) {
      const parts = [...(session.s3Parts || [])];

      // Upload final unpaired chunk (when totalChunks is odd) as the last S3 part (allowed < 5MB)
      if (session.totalChunks % 2 === 1) {
        const lastIdx = session.totalChunks - 1;
        const finalPartNum = Math.floor(lastIdx / 2) + 1;
        if (!parts.some((p) => p.PartNumber === finalPartNum)) {
          const tailChunk = await PresentationUploadChunk.findOne({ uploadId, chunkIndex: lastIdx }).lean();
          if (!tailChunk || !tailChunk.data) {
            return next(new ApiError(400, `Incomplete PDF upload: missing final chunk ${lastIdx}`));
          }
          const tailBuf = Buffer.isBuffer(tailChunk.data)
            ? tailChunk.data
            : Buffer.from(tailChunk.data.buffer || tailChunk.data);
          const tailPartMeta = await uploadMultipartPart(session.objectKey, session.s3UploadId, finalPartNum, tailBuf);
          parts.push(tailPartMeta);
        }
      }

      const expectedParts = Math.ceil(session.totalChunks / 2);
      if (parts.length !== expectedParts) {
        return next(new ApiError(400, `Incomplete PDF upload: ${parts.length} of ${expectedParts} S3 parts ready`));
      }

      await completeMultipartUpload(session.objectKey, session.s3UploadId, parts);
      completedS3 = true;

      result = await finalizeRecordPdfMetadata(req, record, {
        objectKey: session.objectKey,
        originalname: session.fileName,
        mimetype: session.mimeType || 'application/pdf',
        size: session.fileSize,
        storageProvider: 's3',
      });
    } else {
      // Local disk fallback (development without S3)
      const parts = await PresentationUploadChunk.find({
        uploadId,
        chunkIndex: { $gte: 0 },
      })
        .sort({ chunkIndex: 1 })
        .lean();

      if (parts.length !== session.totalChunks) {
        return next(new ApiError(400, `Incomplete PDF upload: received ${parts.length} of ${session.totalChunks} chunks`));
      }

      const buffers = parts.map((p) => (Buffer.isBuffer(p.data) ? p.data : Buffer.from(p.data.buffer || p.data)));
      const fullBuffer = Buffer.concat(buffers);

      result = await savePresentationPdfAttachment(req, record, {
        buffer: fullBuffer,
        originalname: session.fileName,
        mimetype: session.mimeType || 'application/pdf',
        size: fullBuffer.length,
      });
    }

    res.status(200).json(
      new ApiResponse(
        200,
        { record: result.record, kpis: result.kpis },
        result.replaced ? 'PDF attachment replaced successfully' : 'PDF attachment uploaded successfully'
      )
    );
  } catch (err) {
    if (!completedS3 && session?.storageProvider === 's3' && session?.s3UploadId) {
      abortMultipartUpload(session.objectKey, session.s3UploadId).catch(() => {});
    }
    next(err);
  } finally {
    PresentationUploadChunk.deleteMany({ uploadId }).catch((cleanupErr) => {
      console.error('Chunk cleanup error:', cleanupErr.message);
    });
  }
};

// @desc    Abort an in-progress chunked PDF upload session and clean up S3/DB temp data
// @route   DELETE /api/v1/presentation-records/:id/pdf/chunked/:uploadId
// @access  Private (DEVELOPER only)
exports.abortChunkedPresentationPdf = async (req, res, next) => {
  try {
    const { id, uploadId } = req.params;
    const session = await PresentationUploadChunk.findOne({ uploadId, chunkIndex: -1 }).lean();
    if (session && session.recordId.toString() === id && session.uploadedById.toString() === req.user._id.toString()) {
      if (session.storageProvider === 's3' && session.s3UploadId) {
        await abortMultipartUpload(session.objectKey, session.s3UploadId).catch(() => {});
      }
      await PresentationUploadChunk.deleteMany({ uploadId });
    }
    res.status(200).json(new ApiResponse(200, { aborted: true }, 'Upload session cleaned up'));
  } catch (err) {
    next(err);
  }
};

// @desc    Generate secure view or download URL (or stream local fallback) for attached PDF
// @route   GET /api/v1/presentation-records/:id/pdf
// @access  Private (Authorized internal roles)
exports.getPresentationPdfAccess = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(new ApiError(400, 'Invalid presentation record ID'));
    }

    const record = await PresentationRecord.findById(req.params.id).lean();
    if (!record) {
      return next(new ApiError(404, 'Presentation record not found'));
    }

    if (!record.pdfFileKey) {
      return next(new ApiError(404, 'No PDF document is attached to this presentation record'));
    }

    const mode = req.query.mode === 'download' ? 'download' : 'view';
    const safeFileName = (record.pdfFileName || 'presentation.pdf').replace(/["\r\n]/g, '_');

    if (record.pdfStorageProvider === 's3') {
      const disposition = mode === 'download'
        ? `attachment; filename="${safeFileName}"`
        : `inline; filename="${safeFileName}"`;

      const presignedUrl = await generatePresignedDownloadUrl(record.pdfFileKey, 900, {
        ResponseContentDisposition: disposition,
        ResponseContentType: 'application/pdf',
      });

      if (!presignedUrl) {
        return next(new ApiError(500, 'Failed to generate secure PDF access URL'));
      }

      return res.status(200).json(
        new ApiResponse(
          200,
          {
            url: presignedUrl,
            fileName: record.pdfFileName,
            storageProvider: 's3',
          },
          'Presigned PDF URL generated'
        )
      );
    }

    // Local fallback
    const localPath = path.resolve('uploads', record.pdfFileKey);
    if (!fs.existsSync(localPath)) {
      return next(new ApiError(404, 'PDF file not found on storage server'));
    }

    if (req.query.stream === 'true') {
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        mode === 'download' ? `attachment; filename="${safeFileName}"` : `inline; filename="${safeFileName}"`
      );
      return fs.createReadStream(localPath).pipe(res);
    }

    return res.status(200).json(
      new ApiResponse(
        200,
        {
          url: `/api/v1/presentation-records/${record._id}/pdf/stream?mode=${mode}`,
          fileName: record.pdfFileName,
          storageProvider: 'local',
        },
        'Local PDF access path generated'
      )
    );
  } catch (err) {
    next(err);
  }
};

// @desc    Stream local fallback PDF directly (used only when S3 is not configured locally)
// @route   GET /api/v1/presentation-records/:id/pdf/stream
// @access  Private (Authorized internal roles)
exports.streamLocalPresentationPdf = async (req, res, next) => {
  try {
    const record = await PresentationRecord.findById(req.params.id).lean();
    if (!record || !record.pdfFileKey || record.pdfStorageProvider !== 'local') {
      return next(new ApiError(404, 'Local PDF file not found'));
    }

    const localPath = path.resolve('uploads', record.pdfFileKey);
    if (!fs.existsSync(localPath)) {
      return next(new ApiError(404, 'PDF file missing on disk'));
    }

    const mode = req.query.mode === 'download' ? 'download' : 'view';
    const safeFileName = (record.pdfFileName || 'presentation.pdf').replace(/["\r\n]/g, '_');

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      mode === 'download' ? `attachment; filename="${safeFileName}"` : `inline; filename="${safeFileName}"`
    );
    fs.createReadStream(localPath).pipe(res);
  } catch (err) {
    next(err);
  }
};

// @desc    Remove PDF attachment from a presentation record (Developer only)
// @route   DELETE /api/v1/presentation-records/:id/pdf
// @access  Private (DEVELOPER only)
exports.deletePresentationPdf = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(new ApiError(400, 'Invalid presentation record ID'));
    }

    const record = await PresentationRecord.findById(req.params.id);
    if (!record) {
      return next(new ApiError(404, 'Presentation record not found'));
    }

    if (!record.pdfFileKey) {
      return next(new ApiError(400, 'No PDF attachment exists on this record'));
    }

    const removedKey = record.pdfFileKey;
    const removedName = record.pdfFileName;
    const provider = record.pdfStorageProvider;

    await removeStoredFile(provider, removedKey);

    record.pdfFileKey = null;
    record.pdfFileName = null;
    record.pdfMimeType = null;
    record.pdfFileSize = 0;
    record.pdfStorageProvider = null;
    record.pdfUploadedAt = null;
    record.pdfUploadedBy = null;
    record.updatedBy = buildUserMeta(req.user);

    await record.save();

    await recordAudit(req, 'REMOVE_PRESENTATION_PDF', {
      recordId: record._id,
      removedPdfFileName: removedName,
    });

    const kpis = await computeKPIs();

    res.status(200).json(
      new ApiResponse(200, { record, kpis }, 'PDF attachment removed successfully')
    );
  } catch (err) {
    next(err);
  }
};

// @desc    Delete a presentation record (Developer only)
// @route   DELETE /api/v1/presentation-records/:id
// @access  Private (DEVELOPER only)
exports.deletePresentationRecord = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(new ApiError(400, 'Invalid presentation record ID'));
    }

    const record = await PresentationRecord.findById(req.params.id);
    if (!record) {
      return next(new ApiError(404, 'Presentation record not found'));
    }

    if (record.pdfFileKey) {
      await removeStoredFile(record.pdfStorageProvider, record.pdfFileKey);
    }

    await PresentationRecord.findByIdAndDelete(req.params.id);

    await recordAudit(req, 'DELETE_PRESENTATION_RECORD', {
      recordId: req.params.id,
      presentationTitle: record.presentationTitle,
      presenterName: record.presenterName,
    });

    const kpis = await computeKPIs();

    res.status(200).json(
      new ApiResponse(200, { id: req.params.id, kpis }, 'Presentation record deleted successfully')
    );
  } catch (err) {
    next(err);
  }
};

// @desc    Get preserved Excel import batches
// @route   GET /api/v1/presentation-records/import-batches
// @access  Private (Authorized internal roles)
exports.getImportBatches = async (req, res, next) => {
  try {
    const batches = await PresentationImportBatch.find({})
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    res.status(200).json(
      new ApiResponse(200, { batches }, 'Import batches retrieved successfully')
    );
  } catch (err) {
    next(err);
  }
};

// @desc    Download preserved original Excel file for a batch
// @route   GET /api/v1/presentation-records/import-batches/:batchId/download
// @access  Private (Authorized internal roles)
exports.downloadImportBatchFile = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.batchId)) {
      return next(new ApiError(400, 'Invalid import batch ID'));
    }

    const batch = await PresentationImportBatch.findById(req.params.batchId).lean();
    if (!batch || !batch.fileKey) {
      return next(new ApiError(404, 'Original Excel file not found for this import batch'));
    }

    const safeFileName = (batch.originalFileName || 'presentations.xlsx').replace(/["\r\n]/g, '_');

    if (batch.storageProvider === 's3') {
      const url = await generatePresignedDownloadUrl(batch.fileKey, 900, {
        ResponseContentDisposition: `attachment; filename="${safeFileName}"`,
      });
      if (!url) {
        return next(new ApiError(500, 'Failed to generate download link'));
      }
      return res.status(200).json(
        new ApiResponse(200, { url, fileName: batch.originalFileName, storageProvider: 's3' }, 'Download link generated')
      );
    }

    const localPath = path.resolve('uploads', batch.fileKey);
    if (!fs.existsSync(localPath)) {
      return next(new ApiError(404, 'Original Excel file not found on storage server'));
    }

    return res.download(localPath, batch.originalFileName);
  } catch (err) {
    next(err);
  }
};

// @desc    Delete an Excel import batch and cascade-delete all imported presentation records (Developer only)
// @route   DELETE /api/v1/presentation-records/import-batches/:batchId
// @access  Private (DEVELOPER only)
exports.deleteImportBatch = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.batchId)) {
      return next(new ApiError(400, 'Invalid import batch ID'));
    }

    const batch = await PresentationImportBatch.findById(req.params.batchId);
    if (!batch) {
      return next(new ApiError(404, 'Import batch not found'));
    }

    // Find all presentation records created by this import batch and clean up attached PDFs
    const linkedRecords = await PresentationRecord.find({ importBatchId: batch._id }).lean();
    await Promise.all(
      linkedRecords
        .filter((rec) => rec.pdfFileKey)
        .map((rec) => removeStoredFile(rec.pdfStorageProvider, rec.pdfFileKey))
    );

    // Delete all linked presentation records from MongoDB
    const deleteResult = await PresentationRecord.deleteMany({ importBatchId: batch._id });
    const deletedRecordsCount = deleteResult.deletedCount || 0;

    // Clean up preserved original Excel file if no other batch references the same key
    if (batch.fileKey) {
      const sharedKeyCount = await PresentationImportBatch.countDocuments({
        _id: { $ne: batch._id },
        fileKey: batch.fileKey,
      });
      if (sharedKeyCount === 0) {
        await removeStoredFile(batch.storageProvider, batch.fileKey);
      }
    }

    await PresentationImportBatch.findByIdAndDelete(batch._id);

    await recordAudit(req, 'DELETE_PRESENTATION_IMPORT_BATCH', {
      batchId: batch._id.toString(),
      originalFileName: batch.originalFileName,
      sheetName: batch.sheetName,
      deletedRecordsCount,
    });

    const kpis = await computeKPIs();

    res.status(200).json(
      new ApiResponse(
        200,
        {
          batchId: batch._id.toString(),
          deletedRecordsCount,
          kpis,
        },
        `Deleted import batch "${batch.originalFileName}" and ${deletedRecordsCount} linked record(s)`
      )
    );
  } catch (err) {
    next(err);
  }
};

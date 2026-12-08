const express = require('express');
const path = require('path');
const multer = require('multer');
const ApiError = require('../utils/ApiError');
const { protect, authorize, checkFeatureAccess } = require('../middlewares/auth.middleware');
const {
  getKPIs,
  getPresentationRecords,
  getPresentationRecordById,
  createPresentationRecord,
  validateBulkImport,
  bulkImportPresentations,
  updatePresentationRecord,
  uploadPresentationPdf,
  initChunkedPresentationPdf,
  uploadChunkedPresentationPdfPart,
  completeChunkedPresentationPdf,
  abortChunkedPresentationPdf,
  getPresentationPdfAccess,
  streamLocalPresentationPdf,
  deletePresentationPdf,
  deletePresentationRecord,
  getImportBatches,
  downloadImportBatchFile,
  deleteImportBatch,
} = require('../controllers/presentationRecords.controller');

const router = express.Router();

const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB (Excel)
const MAX_PDF_SIZE = 200 * 1024 * 1024; // 200MB (PDF)

const excelMemoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const allowedExts = ['.xlsx', '.xls'];
    const allowedMimes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
      'application/excel',
      'application/x-excel',
      'application/x-msexcel',
      'application/octet-stream',
    ];
    if (allowedExts.includes(ext) && allowedMimes.includes((file.mimetype || '').toLowerCase())) {
      return cb(null, true);
    }
    cb(new ApiError(400, 'Invalid file type. Only .xlsx and .xls Excel files are allowed.'));
  },
});

const pdfMemoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PDF_SIZE },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = (file.mimetype || '').toLowerCase();
    if (ext === '.pdf' && mime === 'application/pdf') {
      return cb(null, true);
    }
    cb(new ApiError(400, 'Invalid file type. Only PDF documents (.pdf) are allowed.'));
  },
});

const chunkMemoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 },
});

const allViewerRoles = ['SUPER_ADMIN', 'ADMIN', 'EMPLOYEE', 'EVALUATOR', 'HOD', 'FINANCE', 'DEVELOPER'];

// All routes require authentication and module access
router.use(protect);
router.use(checkFeatureAccess('module.presentation_records'));

// Read-only / View / Download routes (authorized internal roles)
router.get('/kpis', authorize(...allViewerRoles), getKPIs);
router.get('/import-batches', authorize(...allViewerRoles), getImportBatches);
router.get('/import-batches/:batchId/download', authorize(...allViewerRoles), downloadImportBatchFile);
router.get('/', authorize(...allViewerRoles), getPresentationRecords);
router.get('/:id', authorize(...allViewerRoles), getPresentationRecordById);
router.get('/:id/pdf', authorize(...allViewerRoles), getPresentationPdfAccess);
router.get('/:id/pdf/stream', authorize(...allViewerRoles), streamLocalPresentationPdf);

// Developer-only mutating routes (Create, Bulk Import, Edit, PDF Upload/Replace/Delete, Record Delete)
router.post('/', authorize('DEVELOPER'), createPresentationRecord);
router.post('/import/validate', authorize('DEVELOPER'), validateBulkImport);
router.post('/import', authorize('DEVELOPER'), excelMemoryUpload.single('file'), bulkImportPresentations);
router.put('/:id', authorize('DEVELOPER'), updatePresentationRecord);
router.post('/:id/pdf', authorize('DEVELOPER'), pdfMemoryUpload.single('pdf'), uploadPresentationPdf);
router.post('/:id/pdf/chunked/init', authorize('DEVELOPER'), initChunkedPresentationPdf);
router.post('/:id/pdf/chunked/:uploadId/chunk/:chunkIndex', authorize('DEVELOPER'), chunkMemoryUpload.single('chunk'), uploadChunkedPresentationPdfPart);
router.post('/:id/pdf/chunked/:uploadId/complete', authorize('DEVELOPER'), completeChunkedPresentationPdf);
router.delete('/:id/pdf/chunked/:uploadId', authorize('DEVELOPER'), abortChunkedPresentationPdf);
router.delete('/:id/pdf', authorize('DEVELOPER'), deletePresentationPdf);
router.delete('/import-batches/:batchId', authorize('DEVELOPER'), deleteImportBatch);
router.delete('/:id', authorize('DEVELOPER'), deletePresentationRecord);

module.exports = router;

const mongoose = require('mongoose');

const userMetaSchema = new mongoose.Schema(
  {
    id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    name: { type: String, default: '' },
    email: { type: String, default: '' },
    role: { type: String, default: '' },
  },
  { _id: false }
);

const presentationRecordSchema = new mongoose.Schema(
  {
    serialNumber: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    date: {
      type: Date,
      required: [true, 'Presentation date is required'],
      index: true,
    },
    presenterName: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    proposerName: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    department: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    attendedMembers: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    presentationTitle: {
      type: String,
      required: [true, 'Presentation title is required'],
      trim: true,
      index: true,
    },
    abstract: {
      type: String,
      trim: true,
      default: '',
    },
    // Preserves any additional unmapped columns from imported Excel spreadsheets
    extraFields: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    // Private S3 / local storage metadata (never store permanent public URLs)
    pdfFileKey: {
      type: String,
      default: null,
    },
    pdfFileName: {
      type: String,
      default: null,
    },
    pdfMimeType: {
      type: String,
      default: null,
    },
    pdfFileSize: {
      type: Number,
      default: 0,
    },
    pdfStorageProvider: {
      type: String,
      enum: ['s3', 'local', null],
      default: null,
    },
    pdfUploadedAt: {
      type: Date,
      default: null,
    },
    pdfUploadedBy: {
      type: userMetaSchema,
      default: null,
    },
    // Excel import tracking
    sourceExcelFileName: {
      type: String,
      default: null,
    },
    importBatchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PresentationImportBatch',
      default: null,
      index: true,
    },
    // Audit fields
    createdBy: {
      type: userMetaSchema,
      default: null,
    },
    updatedBy: {
      type: userMetaSchema,
      default: null,
    },
    // Public Portal visibility control (auto-published; curators may unpublish anytime)
    publicVisibility: {
      status: {
        type: String,
        enum: ['Draft', 'Published', 'Unpublished'],
        default: 'Published',
      },
      publishedAt: {
        type: Date,
        default: Date.now,
      },
      publishedBy: {
        type: String,
        default: null,
      },
      allowPdfDownload: {
        type: Boolean,
        default: true,
      },
    },
  },
  {
    timestamps: true,
  }
);

presentationRecordSchema.index({ date: -1, createdAt: -1 });
presentationRecordSchema.index({ presenterName: 1, presentationTitle: 1 });

module.exports = mongoose.model('PresentationRecord', presentationRecordSchema);

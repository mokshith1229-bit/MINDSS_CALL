const mongoose = require('mongoose');

const presentationImportBatchSchema = new mongoose.Schema(
  {
    originalFileName: {
      type: String,
      required: true,
      trim: true,
    },
    fileKey: {
      type: String,
      default: null,
    },
    storageProvider: {
      type: String,
      enum: ['s3', 'local'],
      default: 'local',
    },
    fileSize: {
      type: Number,
      default: 0,
    },
    mimeType: {
      type: String,
      default: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    },
    sheetName: {
      type: String,
      default: 'Sheet1',
    },
    availableSheets: [
      {
        type: String,
      },
    ],
    columnMapping: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    unmappedColumns: [
      {
        type: String,
      },
    ],
    stats: {
      totalDetected: { type: Number, default: 0 },
      successfullyImported: { type: Number, default: 0 },
      skippedCount: { type: Number, default: 0 },
      duplicateCount: { type: Number, default: 0 },
      errorCount: { type: Number, default: 0 },
    },
    uploadedBy: {
      id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      name: { type: String, default: '' },
      email: { type: String, default: '' },
      role: { type: String, default: '' },
    },
  },
  {
    timestamps: true,
  }
);

presentationImportBatchSchema.index({ createdAt: -1 });

module.exports = mongoose.model('PresentationImportBatch', presentationImportBatchSchema);

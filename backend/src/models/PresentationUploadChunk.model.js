const mongoose = require('mongoose');

const presentationUploadChunkSchema = new mongoose.Schema({
  uploadId: {
    type: String,
    required: true,
    index: true,
  },
  recordId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PresentationRecord',
    required: true,
  },
  uploadedById: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  fileName: {
    type: String,
    default: '',
  },
  fileSize: {
    type: Number,
    default: 0,
  },
  mimeType: {
    type: String,
    default: 'application/pdf',
  },
  totalChunks: {
    type: Number,
    default: 0,
  },
  s3UploadId: {
    type: String,
    default: null,
  },
  objectKey: {
    type: String,
    default: '',
  },
  storageProvider: {
    type: String,
    default: 's3',
  },
  s3Parts: {
    type: [
      {
        _id: false,
        PartNumber: Number,
        ETag: String,
      },
    ],
    default: [],
  },
  chunkIndex: {
    type: Number,
    required: true, // -1 for session metadata doc, 0..N-1 for binary chunks
  },
  data: {
    type: Buffer,
    default: null,
  },
  createdAt: {
    type: Date,
    default: Date.now,
    expires: 3600, // Auto-purge abandoned upload chunks after 1 hour
  },
});

presentationUploadChunkSchema.index({ uploadId: 1, chunkIndex: 1 }, { unique: true });

module.exports = mongoose.model('PresentationUploadChunk', presentationUploadChunkSchema);

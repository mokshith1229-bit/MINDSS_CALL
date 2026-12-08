import React, { useState, useEffect, useRef } from 'react';
import {
  Drawer, Box, Typography, IconButton, TextField, Button,
  Stack, Divider, Paper, Alert, CircularProgress, Chip
} from '@mui/material';
import {
  Close as CloseIcon,
  Save as SaveIcon,
  PictureAsPdf as PdfIcon,
  CloudUpload as UploadIcon,
  Delete as DeleteIcon,
  Download as DownloadIcon,
  Visibility as ViewIcon,
} from '@mui/icons-material';
import { toDateInputValue, formatDisplayDate } from './excelMappingUtils';

const BRAND_GREEN = '#2E7D32';
const BRAND_GREEN_DARK = '#1B5E20';
const BORDER_COLOR = '#E2E8F0';
const MAX_PDF_SIZE = 200 * 1024 * 1024; // 200MB

const formatFileSize = (bytes) => {
  if (!bytes) return '';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};

const RecordEditDrawer = ({
  open,
  record, // null when creating new record
  onClose,
  onSave,
  onUploadPdf,
  onRemovePdf,
  onOpenPdf,
  onRequestDelete,
  submitting,
  pdfUploadProgress = null,
}) => {
  const isEditMode = Boolean(record?._id);
  const pdfInputRef = useRef(null);

  const [formData, setFormData] = useState({
    serialNumber: '',
    date: '',
    presenterName: '',
    proposerName: '',
    department: '',
    attendedMembers: '',
    presentationTitle: '',
    abstract: '',
  });
  const [pendingPdfFile, setPendingPdfFile] = useState(null);
  const [formError, setFormError] = useState('');
  const [pdfUploading, setPdfUploading] = useState(false);

  useEffect(() => {
    if (open) {
      if (record) {
        setFormData({
          serialNumber: record.serialNumber || '',
          date: toDateInputValue(record.date),
          presenterName: record.presenterName || '',
          proposerName: record.proposerName || '',
          department: record.department || '',
          attendedMembers: record.attendedMembers || '',
          presentationTitle: record.presentationTitle || '',
          abstract: record.abstract || '',
        });
      } else {
        setFormData({
          serialNumber: '',
          date: new Date().toISOString().slice(0, 10),
          presenterName: '',
          proposerName: '',
          department: '',
          attendedMembers: '',
          presentationTitle: '',
          abstract: '',
        });
      }
      setPendingPdfFile(null);
      setFormError('');
    }
  }, [open, record]);

  const handleSaveClick = async () => {
    if (!formData.date) {
      setFormError('Presentation date is required.');
      return;
    }
    if (!formData.presentationTitle.trim()) {
      setFormError('Presentation title is required.');
      return;
    }
    setFormError('');
    await onSave(formData, pendingPdfFile);
  };

  const handlePdfSelect = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
    if (ext !== '.pdf' || (file.type && file.type !== 'application/pdf')) {
      setFormError('Only valid PDF documents (.pdf) are allowed.');
      return;
    }
    if (file.size > MAX_PDF_SIZE) {
      setFormError('PDF size exceeds the 200MB maximum limit.');
      return;
    }

    setFormError('');
    if (isEditMode) {
      setPdfUploading(true);
      try {
        await onUploadPdf(record._id, file);
      } catch (err) {
        setFormError(err.message || 'Failed to upload PDF.');
      } finally {
        setPdfUploading(false);
      }
    } else {
      setPendingPdfFile(file);
    }
  };

  const handleRemovePdfClick = async () => {
    if (!isEditMode) {
      setPendingPdfFile(null);
      return;
    }
    setPdfUploading(true);
    setFormError('');
    try {
      await onRemovePdf(record._id);
    } catch (err) {
      setFormError(err.message || 'Failed to remove PDF.');
    } finally {
      setPdfUploading(false);
    }
  };

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={() => !submitting && !pdfUploading && onClose()}
      PaperProps={{
        sx: {
          width: { xs: '100%', sm: 500 },
          display: 'flex',
          flexDirection: 'column',
          bgcolor: '#FFFFFF',
        },
      }}
    >
      {/* Header */}
      <Box
        sx={{
          px: 3,
          py: 2.25,
          borderBottom: `1px solid ${BORDER_COLOR}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          bgcolor: '#F8FAFC',
        }}
      >
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 700, color: '#1E293B', lineHeight: 1.2 }}>
            {isEditMode ? 'Edit Presentation Record' : 'Add Presentation Record'}
          </Typography>
          <Typography variant="caption" sx={{ color: '#64748B' }}>
            {isEditMode
              ? 'Developer edit access • Changes save immediately to MongoDB'
              : 'Create a new presentation record'}
          </Typography>
        </Box>
        <IconButton size="small" onClick={onClose} disabled={submitting || pdfUploading}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>

      {/* Body */}
      <Box sx={{ p: 3, flex: 1, overflowY: 'auto' }}>
        <Stack spacing={2.5}>
          {formError && <Alert severity="error">{formError}</Alert>}

          <TextField
            label="S.No."
            fullWidth
            size="small"
            placeholder="e.g., 1, 2, 10"
            value={formData.serialNumber}
            onChange={(e) => setFormData((prev) => ({ ...prev, serialNumber: e.target.value }))}
          />

          <TextField
            label="Date *"
            type="date"
            fullWidth
            size="small"
            slotProps={{ inputLabel: { shrink: true } }}
            value={formData.date}
            onChange={(e) => setFormData((prev) => ({ ...prev, date: e.target.value }))}
          />

          <TextField
            label="Name of Presenter / Applicant / Proposer"
            fullWidth
            size="small"
            placeholder="e.g., Dr. Ananya Sharma"
            value={formData.presenterName}
            onChange={(e) => setFormData((prev) => ({ ...prev, presenterName: e.target.value }))}
          />

          <TextField
            label="Proposer Name"
            fullWidth
            size="small"
            placeholder="e.g., Vikram Reddy"
            value={formData.proposerName}
            onChange={(e) => setFormData((prev) => ({ ...prev, proposerName: e.target.value }))}
          />

          <TextField
            label="Department"
            fullWidth
            size="small"
            placeholder="e.g., Engineering, Highway Operations"
            value={formData.department}
            onChange={(e) => setFormData((prev) => ({ ...prev, department: e.target.value }))}
          />

          <TextField
            label="Attended Member"
            fullWidth
            size="small"
            placeholder="e.g., Dr. Ananya Sharma, Mr. Vikram Reddy"
            value={formData.attendedMembers}
            onChange={(e) => setFormData((prev) => ({ ...prev, attendedMembers: e.target.value }))}
          />

          <TextField
            label="Presentation Title *"
            fullWidth
            size="small"
            placeholder="Enter presentation title"
            value={formData.presentationTitle}
            onChange={(e) => setFormData((prev) => ({ ...prev, presentationTitle: e.target.value }))}
          />

          <TextField
            label="Abstract"
            fullWidth
            multiline
            rows={5}
            placeholder="Enter presentation abstract or summary..."
            value={formData.abstract}
            onChange={(e) => setFormData((prev) => ({ ...prev, abstract: e.target.value }))}
          />

          <Divider />

          {/* PDF Attachment Management */}
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1E293B', mb: 1 }}>
              PDF Attachment
            </Typography>
            <input
              ref={pdfInputRef}
              type="file"
              accept=".pdf,application/pdf"
              onChange={handlePdfSelect}
              style={{ display: 'none' }}
            />

            {isEditMode && record?.pdfFileKey ? (
              <Paper
                elevation={0}
                sx={{
                  p: 2,
                  border: `1px solid ${BORDER_COLOR}`,
                  borderRadius: 1.5,
                  bgcolor: '#F8FAFC',
                }}
              >
                <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1.5 }}>
                  <PdfIcon sx={{ color: '#DC2626', fontSize: 28 }} />
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600, color: '#1E293B' }} noWrap>
                      {record.pdfFileName || 'Presentation.pdf'}
                    </Typography>
                    <Typography variant="caption" sx={{ color: '#64748B' }}>
                      {record.pdfFileSize ? formatFileSize(record.pdfFileSize) : 'PDF Document'}
                      {record.pdfUploadedAt ? ` • Uploaded ${formatDisplayDate(record.pdfUploadedAt)}` : ''}
                    </Typography>
                  </Box>
                </Stack>

                <Stack direction="row" spacing={1} flexWrap="wrap" gap={1}>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<ViewIcon />}
                    onClick={() => onOpenPdf(record, 'view')}
                    disabled={pdfUploading}
                    sx={{ textTransform: 'none', fontWeight: 600 }}
                  >
                    View
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<DownloadIcon />}
                    onClick={() => onOpenPdf(record, 'download')}
                    disabled={pdfUploading}
                    sx={{ textTransform: 'none', fontWeight: 600 }}
                  >
                    Download
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={pdfUploading ? <CircularProgress size={14} /> : <UploadIcon />}
                    onClick={() => pdfInputRef.current?.click()}
                    disabled={pdfUploading}
                    sx={{
                      textTransform: 'none',
                      fontWeight: 600,
                      borderColor: BRAND_GREEN,
                      color: BRAND_GREEN,
                    }}
                  >
                    Replace PDF
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    color="error"
                    startIcon={<DeleteIcon />}
                    onClick={handleRemovePdfClick}
                    disabled={pdfUploading}
                    sx={{ textTransform: 'none', fontWeight: 600 }}
                  >
                    Remove PDF
                  </Button>
                </Stack>
                {pdfUploading && pdfUploadProgress !== null && (
                  <Typography variant="caption" sx={{ display: 'block', mt: 1, color: BRAND_GREEN, fontWeight: 600 }}>
                    Uploading PDF... {pdfUploadProgress}%
                  </Typography>
                )}
              </Paper>
            ) : !isEditMode && pendingPdfFile ? (
              <Paper
                elevation={0}
                sx={{
                  p: 2,
                  border: `1px solid ${BRAND_GREEN}`,
                  borderRadius: 1.5,
                  bgcolor: 'rgba(46, 125, 50, 0.04)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 1.5,
                }}
              >
                <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 0 }}>
                  <PdfIcon sx={{ color: '#DC2626' }} />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                      {pendingPdfFile.name}
                    </Typography>
                    <Typography variant="caption" sx={{ color: '#64748B' }}>
                      {formatFileSize(pendingPdfFile.size)} • Ready to upload
                    </Typography>
                  </Box>
                </Stack>
                <IconButton size="small" color="error" onClick={() => setPendingPdfFile(null)}>
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Paper>
            ) : (
              <Paper
                elevation={0}
                sx={{
                  p: 2,
                  border: '1px dashed #CBD5E1',
                  borderRadius: 1.5,
                  bgcolor: '#F8FAFC',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 2,
                }}
              >
                <Typography variant="body2" sx={{ color: '#64748B' }}>
                  No PDF uploaded
                </Typography>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={pdfUploading ? <CircularProgress size={14} /> : <UploadIcon />}
                  onClick={() => pdfInputRef.current?.click()}
                  disabled={pdfUploading}
                  sx={{
                    textTransform: 'none',
                    fontWeight: 600,
                    borderColor: BRAND_GREEN,
                    color: BRAND_GREEN,
                  }}
                >
                  {pdfUploading && pdfUploadProgress !== null ? `Uploading... ${pdfUploadProgress}%` : 'Upload PDF'}
                </Button>
              </Paper>
            )}
          </Box>

          {/* Audit Metadata */}
          {isEditMode && record && (
            <>
              <Divider />
              <Box sx={{ p: 1.75, borderRadius: 1.5, bgcolor: '#F8FAFC', border: `1px solid ${BORDER_COLOR}` }}>
                <Typography variant="caption" sx={{ fontWeight: 700, color: '#475569', textTransform: 'uppercase', display: 'block', mb: 0.75 }}>
                  Audit Information
                </Typography>
                <Stack spacing={0.5}>
                  <Typography variant="caption" sx={{ color: '#64748B' }}>
                    Created by: <strong>{record.createdBy?.name || 'System'}</strong> ({formatDisplayDate(record.createdAt)})
                  </Typography>
                  <Typography variant="caption" sx={{ color: '#64748B' }}>
                    Last updated by: <strong>{record.updatedBy?.name || record.createdBy?.name || 'System'}</strong> ({formatDisplayDate(record.updatedAt)})
                  </Typography>
                  {record.sourceExcelFileName && (
                    <Typography variant="caption" sx={{ color: '#64748B' }}>
                      Source Excel: <Chip size="small" label={record.sourceExcelFileName} sx={{ height: 18, fontSize: '0.68rem' }} />
                    </Typography>
                  )}
                </Stack>
              </Box>
            </>
          )}
        </Stack>
      </Box>

      {/* Footer Actions */}
      <Box
        sx={{
          px: 3,
          py: 2,
          borderTop: `1px solid ${BORDER_COLOR}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          bgcolor: '#F8FAFC',
        }}
      >
        <Box>
          {isEditMode && (
            <Button
              color="error"
              variant="outlined"
              size="small"
              startIcon={<DeleteIcon />}
              onClick={() => onRequestDelete(record)}
              disabled={submitting || pdfUploading}
              sx={{ textTransform: 'none', fontWeight: 600 }}
            >
              Delete
            </Button>
          )}
        </Box>

        <Stack direction="row" spacing={1.5}>
          <Button
            onClick={onClose}
            disabled={submitting || pdfUploading}
            sx={{ color: '#64748B', textTransform: 'none' }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleSaveClick}
            disabled={submitting || pdfUploading}
            startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />}
            sx={{
              bgcolor: BRAND_GREEN,
              '&:hover': { bgcolor: BRAND_GREEN_DARK },
              textTransform: 'none',
              fontWeight: 600,
              px: 2.5,
            }}
          >
            {submitting ? 'Saving...' : 'Save Changes'}
          </Button>
        </Stack>
      </Box>
    </Drawer>
  );
};

export default RecordEditDrawer;

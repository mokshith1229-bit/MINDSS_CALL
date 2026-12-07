import React from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Box, Typography, IconButton, Button, Divider, Grid, Paper, Stack, Chip
} from '@mui/material';
import {
  Close as CloseIcon,
  PictureAsPdf as PdfIcon,
  Visibility as ViewIcon,
  Download as DownloadIcon,
  Edit as EditIcon,
} from '@mui/icons-material';
import { formatDisplayDate } from './excelMappingUtils';

const BRAND_GREEN = '#2E7D32';
const BRAND_GREEN_DARK = '#1B5E20';
const BORDER_COLOR = '#E2E8F0';

const RecordDetailDialog = ({
  open,
  record,
  isDeveloper,
  onClose,
  onOpenPdf,
  onOpenEdit,
}) => {
  if (!record) return null;

  const extraEntries = Object.entries(record.extraFields || {}).filter(
    ([, val]) => val !== null && val !== undefined && String(val).trim() !== ''
  );

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: 2.5 } }}>
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', pb: 1.5 }}>
        <Box sx={{ pr: 2 }}>
          <Typography variant="caption" sx={{ color: BRAND_GREEN, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            MINDS Record
          </Typography>
          <Typography variant="h6" sx={{ fontWeight: 700, color: '#1E293B', mt: 0.25 }}>
            {record.presentationTitle}
          </Typography>
        </Box>
        <IconButton size="small" onClick={onClose}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers sx={{ py: 2.5 }}>
        <Stack spacing={2.5}>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={4}>
              <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 600, textTransform: 'uppercase' }}>
                S.No.
              </Typography>
              <Typography variant="body1" sx={{ fontWeight: 600, color: '#1E293B', mt: 0.25 }}>
                {record.serialNumber || '—'}
              </Typography>
            </Grid>
            <Grid item xs={12} sm={4}>
              <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 600, textTransform: 'uppercase' }}>
                Presentation Date
              </Typography>
              <Typography variant="body1" sx={{ fontWeight: 600, color: '#1E293B', mt: 0.25 }}>
                {formatDisplayDate(record.date)}
              </Typography>
            </Grid>
            <Grid item xs={12} sm={4}>
              <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 600, textTransform: 'uppercase' }}>
                Department
              </Typography>
              <Typography variant="body1" sx={{ fontWeight: 600, color: '#1E293B', mt: 0.25 }}>
                {record.department || '—'}
              </Typography>
            </Grid>
            <Grid item xs={12} sm={6}>
              <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 600, textTransform: 'uppercase' }}>
                Name of Presenter / Applicant / Proposer
              </Typography>
              <Typography variant="body1" sx={{ fontWeight: 600, color: '#1E293B', mt: 0.25 }}>
                {record.presenterName || '—'}
              </Typography>
            </Grid>
            <Grid item xs={12} sm={6}>
              <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 600, textTransform: 'uppercase' }}>
                Proposer Name
              </Typography>
              <Typography variant="body1" sx={{ fontWeight: 600, color: '#1E293B', mt: 0.25 }}>
                {record.proposerName || '—'}
              </Typography>
            </Grid>
            <Grid item xs={12}>
              <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 600, textTransform: 'uppercase' }}>
                Attended Member
              </Typography>
              <Typography variant="body1" sx={{ fontWeight: 600, color: '#1E293B', mt: 0.25 }}>
                {record.attendedMembers || '—'}
              </Typography>
            </Grid>
          </Grid>

          <Divider />

          <Box>
            <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 600, textTransform: 'uppercase', display: 'block', mb: 0.75 }}>
              Abstract / Summary
            </Typography>
            <Paper
              elevation={0}
              sx={{
                p: 2,
                bgcolor: '#F8FAFC',
                border: `1px solid ${BORDER_COLOR}`,
                borderRadius: 1.5,
              }}
            >
              <Typography variant="body2" sx={{ color: '#334155', lineHeight: 1.65, whiteSpace: 'pre-line' }}>
                {record.abstract || 'No abstract provided.'}
              </Typography>
            </Paper>
          </Box>

          {extraEntries.length > 0 && (
            <Box>
              <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 600, textTransform: 'uppercase', display: 'block', mb: 0.75 }}>
                Additional Imported Columns
              </Typography>
              <Grid container spacing={1.5}>
                {extraEntries.map(([key, val]) => (
                  <Grid item xs={12} sm={6} key={key}>
                    <Paper elevation={0} sx={{ p: 1.5, border: `1px solid ${BORDER_COLOR}`, borderRadius: 1.5 }}>
                      <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 600, display: 'block' }}>
                        {key}
                      </Typography>
                      <Typography variant="body2" sx={{ color: '#1E293B', mt: 0.25 }}>
                        {String(val)}
                      </Typography>
                    </Paper>
                  </Grid>
                ))}
              </Grid>
            </Box>
          )}

          <Box>
            <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 600, textTransform: 'uppercase', display: 'block', mb: 0.75 }}>
              PDF Attachment
            </Typography>
            {record.pdfFileKey ? (
              <Paper
                elevation={0}
                sx={{
                  p: 2,
                  border: `1px solid ${BORDER_COLOR}`,
                  borderRadius: 1.5,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 1.5,
                }}
              >
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <PdfIcon sx={{ color: '#DC2626', fontSize: 28 }} />
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 600, color: '#1E293B' }}>
                      {record.pdfFileName}
                    </Typography>
                    <Typography variant="caption" sx={{ color: '#64748B' }}>
                      Uploaded {formatDisplayDate(record.pdfUploadedAt)}
                    </Typography>
                  </Box>
                </Stack>
                <Stack direction="row" spacing={1}>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<ViewIcon />}
                    onClick={() => onOpenPdf(record, 'view')}
                    sx={{ textTransform: 'none', fontWeight: 600 }}
                  >
                    View PDF
                  </Button>
                  <Button
                    size="small"
                    variant="contained"
                    startIcon={<DownloadIcon />}
                    onClick={() => onOpenPdf(record, 'download')}
                    sx={{
                      bgcolor: BRAND_GREEN,
                      '&:hover': { bgcolor: BRAND_GREEN_DARK },
                      textTransform: 'none',
                      fontWeight: 600,
                    }}
                  >
                    Download PDF
                  </Button>
                </Stack>
              </Paper>
            ) : (
              <Typography variant="body2" sx={{ color: '#64748B', fontStyle: 'italic' }}>
                No PDF uploaded
              </Typography>
            )}
          </Box>

          <Box sx={{ p: 1.5, bgcolor: '#F8FAFC', borderRadius: 1.5, border: `1px solid ${BORDER_COLOR}` }}>
            <Stack direction="row" spacing={2} flexWrap="wrap" gap={1} alignItems="center">
              <Typography variant="caption" sx={{ color: '#64748B' }}>
                Created by: <strong>{record.createdBy?.name || 'System'}</strong> ({formatDisplayDate(record.createdAt)})
              </Typography>
              <Typography variant="caption" sx={{ color: '#64748B' }}>
                Last updated by: <strong>{record.updatedBy?.name || record.createdBy?.name || 'System'}</strong> ({formatDisplayDate(record.updatedAt)})
              </Typography>
              {record.sourceExcelFileName && (
                <Chip size="small" label={`Excel: ${record.sourceExcelFileName}`} sx={{ height: 20, fontSize: '0.7rem' }} />
              )}
            </Stack>
          </Box>
        </Stack>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 1.75 }}>
        {isDeveloper && (
          <Button
            variant="outlined"
            startIcon={<EditIcon />}
            onClick={() => {
              onClose();
              onOpenEdit(record);
            }}
            sx={{
              textTransform: 'none',
              fontWeight: 600,
              borderColor: BRAND_GREEN,
              color: BRAND_GREEN,
            }}
          >
            Edit Record
          </Button>
        )}
        <Button onClick={onClose} sx={{ textTransform: 'none', color: '#475569' }}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default RecordDetailDialog;

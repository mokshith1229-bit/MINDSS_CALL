import React, { useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Box, Typography, IconButton, Button, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Chip, Paper,
  Alert, Stack, CircularProgress, Tooltip
} from '@mui/material';
import {
  Close as CloseIcon,
  Download as DownloadIcon,
  History as HistoryIcon,
  Delete as DeleteIcon,
} from '@mui/icons-material';
import { formatDisplayDate } from './excelMappingUtils';

const BRAND_GREEN = '#2E7D32';
const BORDER_COLOR = '#E2E8F0';

const ImportHistoryDialog = ({
  open,
  batches,
  isDeveloper = false,
  deleting = false,
  onClose,
  onDownloadBatch,
  onDeleteBatch,
}) => {
  const [confirmBatch, setConfirmBatch] = useState(null);

  const handleConfirmDelete = async () => {
    if (!confirmBatch || !onDeleteBatch) return;
    const ok = await onDeleteBatch(confirmBatch);
    if (ok) {
      setConfirmBatch(null);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={() => !deleting && (setConfirmBatch(null), onClose())}
      maxWidth="md"
      fullWidth
      PaperProps={{ sx: { borderRadius: 2.5 } }}
    >
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pb: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
          <HistoryIcon sx={{ color: BRAND_GREEN }} />
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700, color: '#1E293B', lineHeight: 1.2 }}>
              Excel Import History
            </Typography>
            <Typography variant="caption" sx={{ color: '#64748B' }}>
              Preserved original Excel files and batch import statistics
            </Typography>
          </Box>
        </Box>
        <IconButton size="small" disabled={deleting} onClick={() => { setConfirmBatch(null); onClose(); }}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers sx={{ p: 2 }}>
        {confirmBatch && (
          <Alert
            severity="error"
            sx={{ mb: 2, borderRadius: 2 }}
            action={
              <Stack direction="row" spacing={1} alignItems="center">
                <Button
                  size="small"
                  color="inherit"
                  disabled={deleting}
                  onClick={() => setConfirmBatch(null)}
                  sx={{ textTransform: 'none', fontWeight: 600 }}
                >
                  Cancel
                </Button>
                <Button
                  size="small"
                  variant="contained"
                  color="error"
                  disabled={deleting}
                  startIcon={deleting ? <CircularProgress size={14} color="inherit" /> : <DeleteIcon fontSize="small" />}
                  onClick={handleConfirmDelete}
                  sx={{ textTransform: 'none', fontWeight: 600, boxShadow: 'none' }}
                >
                  {deleting ? 'Deleting...' : 'Confirm Delete'}
                </Button>
              </Stack>
            }
          >
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              Delete &ldquo;{confirmBatch.originalFileName}&rdquo; ({confirmBatch.sheetName})?
            </Typography>
            <Typography variant="caption" sx={{ display: 'block' }}>
              This will permanently delete this import record and all {confirmBatch.stats?.successfullyImported || 0} MINDS record(s) imported from it from the database.
            </Typography>
          </Alert>
        )}

        {batches.length === 0 ? (
          <Box sx={{ py: 5, textAlign: 'center' }}>
            <Typography variant="body2" sx={{ color: '#64748B' }}>
              No Excel bulk imports have been recorded yet.
            </Typography>
          </Box>
        ) : (
          <TableContainer component={Paper} elevation={0} sx={{ border: `1px solid ${BORDER_COLOR}` }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ bgcolor: '#F1F5F9', fontWeight: 700, fontSize: '0.75rem' }}>Excel File</TableCell>
                  <TableCell sx={{ bgcolor: '#F1F5F9', fontWeight: 700, fontSize: '0.75rem' }}>Sheet</TableCell>
                  <TableCell sx={{ bgcolor: '#F1F5F9', fontWeight: 700, fontSize: '0.75rem' }}>Imported / Detected</TableCell>
                  <TableCell sx={{ bgcolor: '#F1F5F9', fontWeight: 700, fontSize: '0.75rem' }}>Uploaded By</TableCell>
                  <TableCell sx={{ bgcolor: '#F1F5F9', fontWeight: 700, fontSize: '0.75rem' }}>Date</TableCell>
                  <TableCell align="right" sx={{ bgcolor: '#F1F5F9', fontWeight: 700, fontSize: '0.75rem' }}>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {batches.map((b) => (
                  <TableRow key={b._id} hover selected={confirmBatch?._id === b._id}>
                    <TableCell sx={{ fontSize: '0.8rem', fontWeight: 600 }}>{b.originalFileName}</TableCell>
                    <TableCell sx={{ fontSize: '0.8rem' }}>{b.sheetName}</TableCell>
                    <TableCell sx={{ fontSize: '0.8rem' }}>
                      <Chip
                        size="small"
                        label={`${b.stats?.successfullyImported || 0} / ${b.stats?.totalDetected || 0}`}
                        color="success"
                        variant="outlined"
                        sx={{ height: 20, fontSize: '0.7rem' }}
                      />
                    </TableCell>
                    <TableCell sx={{ fontSize: '0.8rem' }}>{b.uploadedBy?.name || 'Developer'}</TableCell>
                    <TableCell sx={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>{formatDisplayDate(b.createdAt)}</TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end" alignItems="center">
                        <Button
                          size="small"
                          startIcon={<DownloadIcon />}
                          onClick={() => onDownloadBatch(b)}
                          sx={{ textTransform: 'none', fontWeight: 600, color: BRAND_GREEN }}
                        >
                          Download
                        </Button>
                        {isDeveloper && (
                          <Tooltip title="Delete import history and all its imported records from database">
                            <IconButton
                              size="small"
                              color="error"
                              disabled={deleting}
                              onClick={() => setConfirmBatch(b)}
                            >
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 1.5 }}>
        <Button disabled={deleting} onClick={() => { setConfirmBatch(null); onClose(); }} sx={{ textTransform: 'none', color: '#475569' }}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ImportHistoryDialog;

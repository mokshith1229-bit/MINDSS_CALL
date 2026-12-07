import React, { useState } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Box, Typography, IconButton, Button, Chip, Divider,
  Stack, CircularProgress, Paper
} from '@mui/material';
import {
  Close as CloseIcon,
  ContentCopy as CopyIcon,
  Visibility as ViewIcon,
  Download as DownloadIcon,
  PictureAsPdf as PdfIcon,
} from '@mui/icons-material';
import { PORTAL_COLORS, formatPublicDate, openPublicSecureFile } from './PublicPortalTheme';

export const IdeaDetailDialog = ({ idea, onClose, onCopyLink }) => {
  if (!idea) return null;

  return (
    <Dialog
      open={Boolean(idea)}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      PaperProps={{ sx: { borderRadius: '8px', border: `1px solid ${PORTAL_COLORS.border}` } }}
    >
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', pb: 1.5, bgcolor: PORTAL_COLORS.white }}>
        <Box sx={{ pr: 2 }}>
          <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mb: 1 }}>
            <Chip
              label={idea.category}
              size="small"
              sx={{
                bgcolor: PORTAL_COLORS.softGreenTint,
                color: PORTAL_COLORS.deepGreen,
                fontWeight: 700,
                fontSize: '0.72rem',
                borderRadius: '4px',
              }}
            />
            {idea.department && (
              <Chip
                label={idea.department}
                size="small"
                variant="outlined"
                sx={{
                  borderColor: PORTAL_COLORS.border,
                  color: PORTAL_COLORS.textSecondary,
                  fontWeight: 600,
                  fontSize: '0.72rem',
                  borderRadius: '4px',
                }}
              />
            )}
            {idea.innovationType && (
              <Chip
                label={idea.innovationType}
                size="small"
                variant="outlined"
                sx={{
                  borderColor: PORTAL_COLORS.border,
                  color: PORTAL_COLORS.textSecondary,
                  fontSize: '0.72rem',
                  borderRadius: '4px',
                }}
              />
            )}
          </Stack>
          <Typography variant="h5" sx={{ fontWeight: 700, color: PORTAL_COLORS.textPrimary, lineHeight: 1.3 }}>
            {idea.title}
          </Typography>
        </Box>
        <IconButton size="small" onClick={onClose}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers sx={{ py: 3, bgcolor: PORTAL_COLORS.white }}>
        {idea.coverImage && (
          <Box
            component="img"
            src={idea.coverImage}
            alt={idea.title}
            sx={{
              width: '100%',
              maxHeight: 280,
              objectFit: 'cover',
              borderRadius: '6px',
              border: `1px solid ${PORTAL_COLORS.border}`,
              mb: 2.5,
            }}
          />
        )}

        <Typography
          sx={{
            fontSize: '0.76rem',
            fontWeight: 700,
            color: PORTAL_COLORS.green,
            textTransform: 'uppercase',
            letterSpacing: '0.07em',
            mb: 1,
          }}
        >
          Innovation Abstract
        </Typography>
        <Typography sx={{ color: PORTAL_COLORS.textPrimary, lineHeight: 1.75, fontSize: '0.95rem', whiteSpace: 'pre-line' }}>
          {idea.abstract || idea.description || 'Approved innovation concept published by Cube Highways Innovation Centre.'}
        </Typography>

        <Divider sx={{ my: 2.5, borderColor: PORTAL_COLORS.border }} />

        <Stack direction="row" flexWrap="wrap" gap={3}>
          <Box>
            <Typography sx={{ fontSize: '0.72rem', color: PORTAL_COLORS.textSecondary, textTransform: 'uppercase', fontWeight: 600 }}>
              Department
            </Typography>
            <Typography sx={{ fontSize: '0.86rem', color: PORTAL_COLORS.textPrimary, fontWeight: 600 }}>
              {idea.department || 'Innovation Centre'}
            </Typography>
          </Box>
          <Box>
            <Typography sx={{ fontSize: '0.72rem', color: PORTAL_COLORS.textSecondary, textTransform: 'uppercase', fontWeight: 600 }}>
              Published Date
            </Typography>
            <Typography sx={{ fontSize: '0.86rem', color: PORTAL_COLORS.textPrimary, fontWeight: 600 }}>
              {formatPublicDate(idea.submissionDate)}
            </Typography>
          </Box>
        </Stack>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 1.75, bgcolor: PORTAL_COLORS.lightBg, justifyContent: 'space-between' }}>
        <Button
          size="small"
          startIcon={<CopyIcon />}
          onClick={() => onCopyLink && onCopyLink()}
          sx={{ textTransform: 'none', fontWeight: 600, color: PORTAL_COLORS.green }}
        >
          Copy Portal Link
        </Button>
        <Button
          variant="contained"
          onClick={onClose}
          sx={{
            bgcolor: PORTAL_COLORS.green,
            '&:hover': { bgcolor: PORTAL_COLORS.deepGreen },
            textTransform: 'none',
            fontWeight: 600,
            boxShadow: 'none',
          }}
        >
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export const PresentationDetailDialog = ({ presentation, onClose, onError }) => {
  const [busyMode, setBusyMode] = useState(null);

  if (!presentation) return null;

  const handlePdfAction = async (mode) => {
    try {
      setBusyMode(mode);
      await openPublicSecureFile(
        `/public/portal/presentations/${presentation.id}/pdf`,
        presentation.pdfFileName || 'presentation.pdf',
        mode
      );
    } catch (err) {
      if (onError) onError(err.response?.data?.message || err.message || 'Unable to access PDF attachment.');
    } finally {
      setBusyMode(null);
    }
  };

  return (
    <Dialog
      open={Boolean(presentation)}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      PaperProps={{ sx: { borderRadius: '8px', border: `1px solid ${PORTAL_COLORS.border}` } }}
    >
      <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', pb: 1.5 }}>
        <Box sx={{ pr: 2 }}>
          <Stack direction="row" flexWrap="wrap" gap={1} sx={{ mb: 1 }}>
            <Chip
              label={presentation.department || 'Innovation Centre'}
              size="small"
              sx={{
                bgcolor: PORTAL_COLORS.softGreenTint,
                color: PORTAL_COLORS.deepGreen,
                fontWeight: 700,
                fontSize: '0.72rem',
                borderRadius: '4px',
              }}
            />
            <Chip
              label={formatPublicDate(presentation.date)}
              size="small"
              variant="outlined"
              sx={{
                borderColor: PORTAL_COLORS.border,
                color: PORTAL_COLORS.textSecondary,
                fontWeight: 600,
                fontSize: '0.72rem',
                borderRadius: '4px',
              }}
            />
          </Stack>
          <Typography variant="h5" sx={{ fontWeight: 700, color: PORTAL_COLORS.textPrimary, lineHeight: 1.3 }}>
            {presentation.presentationTitle}
          </Typography>
        </Box>
        <IconButton size="small" onClick={onClose}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers sx={{ py: 3 }}>
        <Stack direction="row" flexWrap="wrap" gap={4} sx={{ mb: 2.5 }}>
          <Box>
            <Typography sx={{ fontSize: '0.72rem', color: PORTAL_COLORS.textSecondary, textTransform: 'uppercase', fontWeight: 600 }}>
              Presenter
            </Typography>
            <Typography sx={{ fontSize: '0.9rem', color: PORTAL_COLORS.textPrimary, fontWeight: 600 }}>
              {presentation.presenterName || '—'}
            </Typography>
          </Box>
          <Box>
            <Typography sx={{ fontSize: '0.72rem', color: PORTAL_COLORS.textSecondary, textTransform: 'uppercase', fontWeight: 600 }}>
              Proposer
            </Typography>
            <Typography sx={{ fontSize: '0.9rem', color: PORTAL_COLORS.textPrimary, fontWeight: 600 }}>
              {presentation.proposerName || '—'}
            </Typography>
          </Box>
          <Box>
            <Typography sx={{ fontSize: '0.72rem', color: PORTAL_COLORS.textSecondary, textTransform: 'uppercase', fontWeight: 600 }}>
              Department
            </Typography>
            <Typography sx={{ fontSize: '0.9rem', color: PORTAL_COLORS.textPrimary, fontWeight: 600 }}>
              {presentation.department || '—'}
            </Typography>
          </Box>
        </Stack>

        <Divider sx={{ mb: 2.5, borderColor: PORTAL_COLORS.border }} />

        <Typography
          sx={{
            fontSize: '0.76rem',
            fontWeight: 700,
            color: PORTAL_COLORS.green,
            textTransform: 'uppercase',
            letterSpacing: '0.07em',
            mb: 1,
          }}
        >
          Technical Abstract
        </Typography>
        <Typography sx={{ color: PORTAL_COLORS.textPrimary, lineHeight: 1.75, fontSize: '0.94rem', whiteSpace: 'pre-line', mb: 3 }}>
          {presentation.abstract || 'No abstract provided for this technical presentation.'}
        </Typography>

        <Typography
          sx={{
            fontSize: '0.76rem',
            fontWeight: 700,
            color: PORTAL_COLORS.green,
            textTransform: 'uppercase',
            letterSpacing: '0.07em',
            mb: 1,
          }}
        >
          Presentation Document
        </Typography>
        {presentation.hasApprovedPdf ? (
          <Paper
            elevation={0}
            sx={{
              p: 2,
              bgcolor: PORTAL_COLORS.lightBg,
              border: `1px solid ${PORTAL_COLORS.border}`,
              borderRadius: '6px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 1.5,
            }}
          >
            <Stack direction="row" spacing={1.25} alignItems="center">
              <PdfIcon sx={{ color: PORTAL_COLORS.deepGreen, fontSize: 26 }} />
              <Box>
                <Typography sx={{ fontSize: '0.88rem', fontWeight: 600, color: PORTAL_COLORS.textPrimary }}>
                  {presentation.pdfFileName || 'Presentation.pdf'}
                </Typography>
                <Typography sx={{ fontSize: '0.75rem', color: PORTAL_COLORS.textSecondary }}>
                  Approved public PDF document
                </Typography>
              </Box>
            </Stack>

            <Stack direction="row" spacing={1}>
              <Button
                size="small"
                variant="outlined"
                startIcon={busyMode === 'view' ? <CircularProgress size={14} /> : <ViewIcon />}
                disabled={Boolean(busyMode)}
                onClick={() => handlePdfAction('view')}
                sx={{
                  textTransform: 'none',
                  fontWeight: 600,
                  borderColor: PORTAL_COLORS.green,
                  color: PORTAL_COLORS.green,
                  bgcolor: PORTAL_COLORS.white,
                }}
              >
                View PDF
              </Button>
              <Button
                size="small"
                variant="contained"
                startIcon={busyMode === 'download' ? <CircularProgress size={14} color="inherit" /> : <DownloadIcon />}
                disabled={Boolean(busyMode)}
                onClick={() => handlePdfAction('download')}
                sx={{
                  textTransform: 'none',
                  fontWeight: 600,
                  bgcolor: PORTAL_COLORS.green,
                  '&:hover': { bgcolor: PORTAL_COLORS.deepGreen },
                  boxShadow: 'none',
                }}
              >
                Download PDF
              </Button>
            </Stack>
          </Paper>
        ) : (
          <Typography sx={{ fontSize: '0.86rem', color: PORTAL_COLORS.textSecondary }}>
            No public PDF document attached to this presentation.
          </Typography>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 1.75, bgcolor: PORTAL_COLORS.lightBg }}>
        <Button onClick={onClose} sx={{ textTransform: 'none', fontWeight: 600, color: PORTAL_COLORS.textPrimary }}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
};

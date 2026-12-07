import React, { useState } from 'react';
import {
  Box, Container, Typography, Button, Paper, Chip, Divider,
  LinearProgress, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Stack, Breadcrumbs, Link, CircularProgress
} from '@mui/material';
import {
  ArrowBack as BackIcon,
  Visibility as ViewIcon,
  Download as DownloadIcon,
  Description as DocIcon,
  Image as ImageIcon,
  CheckCircle as CheckIcon,
  NavigateNext as NavNextIcon,
} from '@mui/icons-material';
import { PORTAL_COLORS, formatPublicDate, openPublicSecureFile } from './PublicPortalTheme';

const ProjectDetailView = ({ project, onBack, onNavigateTab, onError }) => {
  const [docBusyId, setDocBusyId] = useState(null);

  if (!project) return null;

  const handleDocumentAction = async (doc, mode) => {
    try {
      setDocBusyId(`${doc.docId}-${mode}`);
      await openPublicSecureFile(
        `/public/portal/projects/${project.id}/documents/${encodeURIComponent(doc.docId)}`,
        doc.filename,
        mode
      );
    } catch (err) {
      if (onError) onError(err.response?.data?.message || err.message || 'Unable to access document.');
    } finally {
      setDocBusyId(null);
    }
  };

  const approvedImages = (project.approvedDocuments || []).filter((d) => d.isImage);
  const approvedFiles = (project.approvedDocuments || []).filter((d) => !d.isImage);

  return (
    <Box sx={{ bgcolor: PORTAL_COLORS.lightBg, py: { xs: 3, md: 5 }, minHeight: '72vh' }}>
      <Container maxWidth="lg">
        {/* Top Breadcrumbs & Back Button */}
        <Box sx={{ mb: 3, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
          <Breadcrumbs separator={<NavNextIcon sx={{ fontSize: 15, color: PORTAL_COLORS.textSecondary }} />}>
            <Link
              component="button"
              onClick={() => onNavigateTab('overview')}
              underline="hover"
              sx={{ fontSize: '0.82rem', color: PORTAL_COLORS.textSecondary, fontWeight: 500 }}
            >
              Overview
            </Link>
            <Link
              component="button"
              onClick={() => onNavigateTab('projects')}
              underline="hover"
              sx={{ fontSize: '0.82rem', color: PORTAL_COLORS.textSecondary, fontWeight: 500 }}
            >
              R&amp;D Projects
            </Link>
            <Typography sx={{ fontSize: '0.82rem', color: PORTAL_COLORS.deepGreen, fontWeight: 600 }}>
              Project Showcase
            </Typography>
          </Breadcrumbs>

          <Button
            variant="outlined"
            size="small"
            startIcon={<BackIcon />}
            onClick={onBack}
            sx={{
              textTransform: 'none',
              fontWeight: 600,
              color: PORTAL_COLORS.deepGreen,
              borderColor: PORTAL_COLORS.border,
              bgcolor: PORTAL_COLORS.white,
              borderRadius: '6px',
              '&:hover': { borderColor: PORTAL_COLORS.green, bgcolor: PORTAL_COLORS.softGreenTint },
            }}
          >
            Back to R&amp;D Projects
          </Button>
        </Box>

        {/* Corporate Project Hero Header Card */}
        <Paper
          elevation={0}
          sx={{
            bgcolor: PORTAL_COLORS.deepGreen,
            color: PORTAL_COLORS.white,
            borderRadius: '8px',
            p: { xs: 3, md: 4.5 },
            mb: 3.5,
            border: `1px solid ${PORTAL_COLORS.deepGreen}`,
          }}
        >
          <Stack direction="row" flexWrap="wrap" gap={1.25} alignItems="center" sx={{ mb: 2 }}>
            <Chip
              label={project.department}
              size="small"
              sx={{
                bgcolor: 'rgba(255,255,255,0.14)',
                color: PORTAL_COLORS.white,
                fontWeight: 600,
                fontSize: '0.75rem',
                borderRadius: '4px',
              }}
            />
            <Chip
              label={project.publicStatus}
              size="small"
              sx={{
                bgcolor: PORTAL_COLORS.white,
                color: PORTAL_COLORS.deepGreen,
                fontWeight: 700,
                fontSize: '0.75rem',
                borderRadius: '4px',
              }}
            />
            {project.featured && (
              <Chip
                label="Featured R&D Initiative"
                size="small"
                sx={{
                  bgcolor: PORTAL_COLORS.green,
                  color: PORTAL_COLORS.white,
                  border: '1px solid rgba(255,255,255,0.35)',
                  fontWeight: 600,
                  fontSize: '0.73rem',
                  borderRadius: '4px',
                }}
              />
            )}
          </Stack>

          <Typography
            variant="h3"
            sx={{
              color: PORTAL_COLORS.white,
              fontWeight: 700,
              fontSize: { xs: '1.65rem', md: '2.25rem' },
              lineHeight: 1.25,
              letterSpacing: '-0.02em',
              mb: 2.25,
            }}
          >
            {project.title}
          </Typography>

          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              columnGap: 4,
              rowGap: 1.5,
              alignItems: 'center',
              pt: 2,
              borderTop: '1px solid rgba(255, 255, 255, 0.16)',
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <Typography component="span" sx={{ color: '#CDE5D6', fontSize: '0.82rem', fontWeight: 500 }}>
                Department:
              </Typography>
              <Typography component="span" sx={{ color: PORTAL_COLORS.white, fontWeight: 700, fontSize: '0.86rem' }}>
                {project.department}
              </Typography>
            </Box>
            {project.owner && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                <Typography component="span" sx={{ color: '#CDE5D6', fontSize: '0.82rem', fontWeight: 500 }}>
                  Project Owner:
                </Typography>
                <Typography component="span" sx={{ color: PORTAL_COLORS.white, fontWeight: 700, fontSize: '0.86rem' }}>
                  {project.owner}
                </Typography>
              </Box>
            )}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <Typography component="span" sx={{ color: '#CDE5D6', fontSize: '0.82rem', fontWeight: 500 }}>
                Published:
              </Typography>
              <Typography component="span" sx={{ color: PORTAL_COLORS.white, fontWeight: 700, fontSize: '0.86rem' }}>
                {formatPublicDate(project.publishedAt)}
              </Typography>
            </Box>
          </Box>
        </Paper>

        {/* Optional Cover Image */}
        {project.coverImage && (
          <Paper
            elevation={0}
            sx={{
              mb: 3.5,
              borderRadius: '8px',
              overflow: 'hidden',
              border: `1px solid ${PORTAL_COLORS.border}`,
              bgcolor: PORTAL_COLORS.white,
            }}
          >
            <Box
              component="img"
              src={project.coverImage}
              alt={project.title}
              sx={{ width: '100%', maxHeight: 380, objectFit: 'cover', display: 'block' }}
            />
          </Paper>
        )}

        {/* Structured Two-Column Content */}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', lg: '1.65fr 1fr' },
            gap: 3,
            alignItems: 'start',
          }}
        >
          {/* Left Primary Narrative & Technical Sections */}
          <Stack spacing={3}>
            {/* Project Overview */}
            <Paper
              elevation={0}
              sx={{
                p: 3,
                bgcolor: PORTAL_COLORS.white,
                border: `1px solid ${PORTAL_COLORS.border}`,
                borderRadius: '8px',
              }}
            >
              <Typography
                variant="overline"
                sx={{ color: PORTAL_COLORS.green, fontWeight: 700, letterSpacing: '0.08em', display: 'block', mb: 0.5 }}
              >
                01 / Overview
              </Typography>
              <Typography variant="h6" sx={{ fontWeight: 700, color: PORTAL_COLORS.textPrimary, mb: 1.5 }}>
                Project Overview
              </Typography>
              <Typography sx={{ color: PORTAL_COLORS.textSecondary, lineHeight: 1.75, fontSize: '0.94rem', whiteSpace: 'pre-line' }}>
                {project.abstract || 'Project summary is currently maintained by the Cube Highways Innovation Centre.'}
              </Typography>
            </Paper>

            {/* Objectives */}
            {project.objectives?.length > 0 && (
              <Paper
                elevation={0}
                sx={{
                  p: 3,
                  bgcolor: PORTAL_COLORS.white,
                  border: `1px solid ${PORTAL_COLORS.border}`,
                  borderRadius: '8px',
                }}
              >
                <Typography
                  variant="overline"
                  sx={{ color: PORTAL_COLORS.green, fontWeight: 700, letterSpacing: '0.08em', display: 'block', mb: 0.5 }}
                >
                  02 / Objectives
                </Typography>
                <Typography variant="h6" sx={{ fontWeight: 700, color: PORTAL_COLORS.textPrimary, mb: 2 }}>
                  Research &amp; Engineering Objectives
                </Typography>
                <Stack spacing={1.5}>
                  {project.objectives.map((obj, idx) => (
                    <Box
                      key={idx}
                      sx={{
                        p: 2,
                        bgcolor: PORTAL_COLORS.lightBg,
                        border: `1px solid ${PORTAL_COLORS.border}`,
                        borderLeft: `3px solid ${PORTAL_COLORS.green}`,
                        borderRadius: '6px',
                      }}
                    >
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, mb: 0.5 }}>
                        <Typography sx={{ fontWeight: 700, fontSize: '0.9rem', color: PORTAL_COLORS.textPrimary }}>
                          {obj.name || `Objective ${idx + 1}`}
                        </Typography>
                        {obj.status && (
                          <Chip
                            size="small"
                            label={obj.status}
                            sx={{
                              height: 20,
                              fontSize: '0.7rem',
                              fontWeight: 600,
                              bgcolor: PORTAL_COLORS.white,
                              color: PORTAL_COLORS.deepGreen,
                              border: `1px solid ${PORTAL_COLORS.border}`,
                            }}
                          />
                        )}
                      </Box>
                      {obj.description && (
                        <Typography sx={{ fontSize: '0.85rem', color: PORTAL_COLORS.textSecondary, lineHeight: 1.55 }}>
                          {obj.description}
                        </Typography>
                      )}
                    </Box>
                  ))}
                </Stack>
              </Paper>
            )}

            {/* Scope & Research Approach */}
            {(project.scope || project.researchApproach) && (
              <Paper
                elevation={0}
                sx={{
                  p: 3,
                  bgcolor: PORTAL_COLORS.white,
                  border: `1px solid ${PORTAL_COLORS.border}`,
                  borderRadius: '8px',
                }}
              >
                <Typography
                  variant="overline"
                  sx={{ color: PORTAL_COLORS.green, fontWeight: 700, letterSpacing: '0.08em', display: 'block', mb: 0.5 }}
                >
                  Methodology &amp; Scope
                </Typography>
                <Typography variant="h6" sx={{ fontWeight: 700, color: PORTAL_COLORS.textPrimary, mb: 2 }}>
                  Project Scope &amp; Research Context
                </Typography>

                <Stack spacing={2.5}>
                  {project.scope && (
                    <Box>
                      <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, color: PORTAL_COLORS.deepGreen, textTransform: 'uppercase', letterSpacing: '0.05em', mb: 0.75 }}>
                        Scope &amp; Origin
                      </Typography>
                      <Typography sx={{ fontSize: '0.9rem', color: PORTAL_COLORS.textSecondary, lineHeight: 1.7, whiteSpace: 'pre-line' }}>
                        {project.scope}
                      </Typography>
                    </Box>
                  )}
                  {project.scope && project.researchApproach && (
                    <Divider sx={{ borderColor: PORTAL_COLORS.border }} />
                  )}
                  {project.researchApproach && (
                    <Box>
                      <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, color: PORTAL_COLORS.deepGreen, textTransform: 'uppercase', letterSpacing: '0.05em', mb: 0.75 }}>
                        Approved Research Approach
                      </Typography>
                      <Typography sx={{ fontSize: '0.9rem', color: PORTAL_COLORS.textSecondary, lineHeight: 1.7, whiteSpace: 'pre-line' }}>
                        {project.researchApproach}
                      </Typography>
                    </Box>
                  )}
                </Stack>
              </Paper>
            )}

            {/* Expected & Actual Benefits */}
            {(project.expectedBenefits || project.actualBenefits !== null || project.benefitMetrics?.length > 0) && (
              <Paper
                elevation={0}
                sx={{
                  p: 3,
                  bgcolor: PORTAL_COLORS.white,
                  border: `1px solid ${PORTAL_COLORS.border}`,
                  borderRadius: '8px',
                }}
              >
                <Typography
                  variant="overline"
                  sx={{ color: PORTAL_COLORS.green, fontWeight: 700, letterSpacing: '0.08em', display: 'block', mb: 0.5 }}
                >
                  Impact &amp; Outcomes
                </Typography>
                <Typography variant="h6" sx={{ fontWeight: 700, color: PORTAL_COLORS.textPrimary, mb: 2 }}>
                  Expected Outcomes &amp; Verified Benefits
                </Typography>

                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', md: project.actualBenefits !== null ? '1fr 1fr' : '1fr' },
                    gap: 2,
                    mb: project.benefitMetrics?.length > 0 ? 2.5 : 0,
                  }}
                >
                  <Box
                    sx={{
                      p: 2.25,
                      bgcolor: PORTAL_COLORS.lightBg,
                      border: `1px solid ${PORTAL_COLORS.border}`,
                      borderRadius: '6px',
                    }}
                  >
                    <Typography sx={{ fontSize: '0.76rem', fontWeight: 700, color: PORTAL_COLORS.deepGreen, textTransform: 'uppercase', letterSpacing: '0.05em', mb: 1 }}>
                      Expected Outcomes
                    </Typography>
                    <Typography sx={{ fontSize: '0.88rem', color: PORTAL_COLORS.textPrimary, lineHeight: 1.65, whiteSpace: 'pre-line' }}>
                      {project.expectedBenefits || 'Defined engineering performance and safety improvements.'}
                    </Typography>
                  </Box>

                  {project.actualBenefits !== null && (
                    <Box
                      sx={{
                        p: 2.25,
                        bgcolor: PORTAL_COLORS.softGreenTint,
                        border: `1px solid #C5DDD0`,
                        borderRadius: '6px',
                      }}
                    >
                      <Typography sx={{ fontSize: '0.76rem', fontWeight: 700, color: PORTAL_COLORS.deepGreen, textTransform: 'uppercase', letterSpacing: '0.05em', mb: 1 }}>
                        Approved Actual Benefits
                      </Typography>
                      <Typography sx={{ fontSize: '0.88rem', color: PORTAL_COLORS.textPrimary, lineHeight: 1.65, whiteSpace: 'pre-line' }}>
                        {project.actualBenefits || 'Validation outcomes recorded under ongoing evaluation.'}
                      </Typography>
                    </Box>
                  )}
                </Box>

                {project.benefitMetrics?.length > 0 && (
                  <TableContainer sx={{ border: `1px solid ${PORTAL_COLORS.border}`, borderRadius: '6px' }}>
                    <Table size="small">
                      <TableHead sx={{ bgcolor: PORTAL_COLORS.lightBg }}>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem', color: PORTAL_COLORS.textPrimary }}>Metric</TableCell>
                          <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem', color: PORTAL_COLORS.textPrimary }}>Expected Target</TableCell>
                          {project.actualBenefits !== null && (
                            <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem', color: PORTAL_COLORS.textPrimary }}>Actual Value</TableCell>
                          )}
                          <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem', color: PORTAL_COLORS.textPrimary }}>Unit</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {project.benefitMetrics.map((m, idx) => (
                          <TableRow key={idx}>
                            <TableCell sx={{ fontSize: '0.82rem', color: PORTAL_COLORS.textPrimary }}>{m.description}</TableCell>
                            <TableCell sx={{ fontSize: '0.82rem', color: PORTAL_COLORS.textSecondary }}>{m.target || '—'}</TableCell>
                            {project.actualBenefits !== null && (
                              <TableCell sx={{ fontSize: '0.82rem', fontWeight: 600, color: PORTAL_COLORS.deepGreen }}>{m.value || '—'}</TableCell>
                            )}
                            <TableCell sx={{ fontSize: '0.82rem', color: PORTAL_COLORS.textSecondary }}>{m.unit || '—'}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </Paper>
            )}
          </Stack>

          {/* Right Structured Sidebar: Status, Images & Approved Documents */}
          <Stack spacing={3}>
            {/* Public Status & Progress */}
            <Paper
              elevation={0}
              sx={{
                p: 3,
                bgcolor: PORTAL_COLORS.white,
                border: `1px solid ${PORTAL_COLORS.border}`,
                borderRadius: '8px',
              }}
            >
              <Typography sx={{ fontSize: '0.75rem', fontWeight: 700, color: PORTAL_COLORS.green, textTransform: 'uppercase', letterSpacing: '0.07em', mb: 1.5 }}>
                Public Status &amp; Progress
              </Typography>

              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                <Typography sx={{ fontSize: '0.85rem', color: PORTAL_COLORS.textSecondary }}>
                  Current Stage
                </Typography>
                <Chip
                  icon={<CheckIcon sx={{ fontSize: '14px !important', color: `${PORTAL_COLORS.green} !important` }} />}
                  label={project.publicStatus}
                  size="small"
                  sx={{
                    bgcolor: PORTAL_COLORS.softGreenTint,
                    color: PORTAL_COLORS.deepGreen,
                    fontWeight: 700,
                    fontSize: '0.76rem',
                    borderRadius: '4px',
                  }}
                />
              </Box>

              {project.progressPercentage > 0 && (
                <Box sx={{ mt: 2 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.75 }}>
                    <Typography sx={{ fontSize: '0.82rem', color: PORTAL_COLORS.textSecondary }}>
                      Implementation Progress
                    </Typography>
                    <Typography sx={{ fontSize: '0.82rem', fontWeight: 700, color: PORTAL_COLORS.deepGreen }}>
                      {project.progressPercentage}%
                    </Typography>
                  </Box>
                  <LinearProgress
                    variant="determinate"
                    value={Math.min(100, Math.max(0, project.progressPercentage))}
                    sx={{
                      height: 8,
                      borderRadius: 4,
                      bgcolor: PORTAL_COLORS.lightBg,
                      '& .MuiLinearProgress-bar': {
                        bgcolor: PORTAL_COLORS.green,
                        borderRadius: 4,
                      },
                    }}
                  />
                </Box>
              )}

              <Divider sx={{ my: 2, borderColor: PORTAL_COLORS.border }} />

              <Stack spacing={1.25}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
                  <Typography sx={{ fontSize: '0.8rem', color: PORTAL_COLORS.textSecondary }}>Division</Typography>
                  <Typography sx={{ fontSize: '0.82rem', fontWeight: 600, color: PORTAL_COLORS.textPrimary, textAlign: 'right' }}>
                    {project.department}
                  </Typography>
                </Box>
                {project.owner && (
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
                    <Typography sx={{ fontSize: '0.8rem', color: PORTAL_COLORS.textSecondary }}>Approved Lead</Typography>
                    <Typography sx={{ fontSize: '0.82rem', fontWeight: 600, color: PORTAL_COLORS.textPrimary, textAlign: 'right' }}>
                      {project.owner}
                    </Typography>
                  </Box>
                )}
                <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
                  <Typography sx={{ fontSize: '0.8rem', color: PORTAL_COLORS.textSecondary }}>Published Date</Typography>
                  <Typography sx={{ fontSize: '0.82rem', fontWeight: 600, color: PORTAL_COLORS.textPrimary }}>
                    {formatPublicDate(project.publishedAt)}
                  </Typography>
                </Box>
              </Stack>
            </Paper>

            {/* Approved Supporting Images */}
            {approvedImages.length > 0 && (
              <Paper
                elevation={0}
                sx={{
                  p: 3,
                  bgcolor: PORTAL_COLORS.white,
                  border: `1px solid ${PORTAL_COLORS.border}`,
                  borderRadius: '8px',
                }}
              >
                <Typography sx={{ fontSize: '0.75rem', fontWeight: 700, color: PORTAL_COLORS.green, textTransform: 'uppercase', letterSpacing: '0.07em', mb: 1.5 }}>
                  Approved Project Media
                </Typography>
                <Stack spacing={1.5}>
                  {approvedImages.map((img) => (
                    <Box
                      key={img.docId}
                      sx={{
                        p: 1.5,
                        border: `1px solid ${PORTAL_COLORS.border}`,
                        borderRadius: '6px',
                        bgcolor: PORTAL_COLORS.lightBg,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 1.5,
                      }}
                    >
                      <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
                        <ImageIcon sx={{ color: PORTAL_COLORS.green, fontSize: 20, flexShrink: 0 }} />
                        <Typography sx={{ fontSize: '0.82rem', fontWeight: 600, color: PORTAL_COLORS.textPrimary }} noWrap>
                          {img.filename}
                        </Typography>
                      </Stack>
                      <Button
                        size="small"
                        onClick={() => handleDocumentAction(img, 'view')}
                        disabled={docBusyId === `${img.docId}-view`}
                        sx={{ textTransform: 'none', fontWeight: 600, color: PORTAL_COLORS.green, minWidth: 'auto' }}
                      >
                        {docBusyId === `${img.docId}-view` ? <CircularProgress size={14} /> : 'View'}
                      </Button>
                    </Box>
                  ))}
                </Stack>
              </Paper>
            )}

            {/* Approved Supporting Documents */}
            <Paper
              elevation={0}
              sx={{
                p: 3,
                bgcolor: PORTAL_COLORS.white,
                border: `1px solid ${PORTAL_COLORS.border}`,
                borderRadius: '8px',
              }}
            >
              <Typography sx={{ fontSize: '0.75rem', fontWeight: 700, color: PORTAL_COLORS.green, textTransform: 'uppercase', letterSpacing: '0.07em', mb: 1.5 }}>
                Approved Supporting Documents
              </Typography>

              {approvedFiles.length === 0 ? (
                <Typography sx={{ fontSize: '0.84rem', color: PORTAL_COLORS.textSecondary }}>
                  No public supporting documents attached for this project.
                </Typography>
              ) : (
                <Stack spacing={1.5}>
                  {approvedFiles.map((doc) => (
                    <Box
                      key={doc.docId}
                      sx={{
                        p: 1.5,
                        border: `1px solid ${PORTAL_COLORS.border}`,
                        borderRadius: '6px',
                        bgcolor: PORTAL_COLORS.lightBg,
                      }}
                    >
                      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                        <DocIcon sx={{ color: PORTAL_COLORS.deepGreen, fontSize: 18, flexShrink: 0 }} />
                        <Typography sx={{ fontSize: '0.82rem', fontWeight: 600, color: PORTAL_COLORS.textPrimary }} noWrap>
                          {doc.filename}
                        </Typography>
                      </Stack>
                      <Stack direction="row" spacing={1}>
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<ViewIcon sx={{ fontSize: '14px !important' }} />}
                          onClick={() => handleDocumentAction(doc, 'view')}
                          disabled={Boolean(docBusyId)}
                          sx={{
                            textTransform: 'none',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            borderColor: PORTAL_COLORS.border,
                            color: PORTAL_COLORS.textPrimary,
                            bgcolor: PORTAL_COLORS.white,
                          }}
                        >
                          View
                        </Button>
                        <Button
                          size="small"
                          variant="contained"
                          startIcon={<DownloadIcon sx={{ fontSize: '14px !important' }} />}
                          onClick={() => handleDocumentAction(doc, 'download')}
                          disabled={Boolean(docBusyId)}
                          sx={{
                            textTransform: 'none',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            bgcolor: PORTAL_COLORS.green,
                            boxShadow: 'none',
                            '&:hover': { bgcolor: PORTAL_COLORS.deepGreen },
                          }}
                        >
                          Download
                        </Button>
                      </Stack>
                    </Box>
                  ))}
                </Stack>
              )}
            </Paper>
          </Stack>
        </Box>
      </Container>
    </Box>
  );
};

export default ProjectDetailView;

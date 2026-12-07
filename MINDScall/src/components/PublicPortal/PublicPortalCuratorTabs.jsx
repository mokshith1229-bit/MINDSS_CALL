import React, { useState, useEffect } from 'react';
import {
  Box, Typography, Paper, Button, TextField, InputAdornment,
  Chip, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, IconButton, Dialog, DialogTitle, DialogContent,
  DialogActions, FormControl, InputLabel, Select, MenuItem,
  Switch, FormControlLabel, Checkbox, CircularProgress, Tooltip,
  Tabs, Tab, Divider, Stack
} from '@mui/material';
import {
  Search as SearchIcon,
  Edit as EditIcon,
  Close as CloseIcon,
  Refresh as RefreshIcon,
  CheckCircle as PublishedIcon,
  HourglassEmpty as DraftIcon,
  VisibilityOff as UnpublishedIcon,
  Science as ProjectIcon,
  CoPresent as PresentationIcon,
  DoneAll as PublishAllIcon,
} from '@mui/icons-material';
import api from '../../utils/api';

const BRAND_GREEN = '#176B45';
const BRAND_GREEN_DARK = '#104B34';

const formatDate = (dateStr) => {
  if (!dateStr) return 'N/A';
  try {
    return new Date(dateStr).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return 'N/A';
  }
};

const StatusChip = ({ status }) => {
  if (status === 'Published') {
    return (
      <Chip
        icon={<PublishedIcon sx={{ fontSize: '14px !important', color: '#176B45 !important' }} />}
        label="Published"
        size="small"
        sx={{ bgcolor: '#E8F3EC', color: '#176B45', fontWeight: 600, fontSize: '0.75rem' }}
      />
    );
  }
  if (status === 'Unpublished') {
    return (
      <Chip
        icon={<UnpublishedIcon sx={{ fontSize: '14px !important', color: '#991B1B !important' }} />}
        label="Unpublished"
        size="small"
        sx={{ bgcolor: '#FEE2E2', color: '#991B1B', fontWeight: 600, fontSize: '0.75rem' }}
      />
    );
  }
  return (
    <Chip
      icon={<DraftIcon sx={{ fontSize: '14px !important', color: '#475569 !important' }} />}
      label="Draft"
      size="small"
      sx={{ bgcolor: '#F1F5F9', color: '#475569', fontWeight: 600, fontSize: '0.75rem' }}
    />
  );
};

export const ProjectsCuratorPanel = ({ onNotify, onCountsChanged, refreshKey = 0 }) => {
  const [projects, setProjects] = useState([]);
  const [counts, setCounts] = useState({ total: 0, published: 0, draft: 0, unpublished: 0 });
  const [loading, setLoading] = useState(true);
  const [publishingAll, setPublishingAll] = useState(false);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [editingProject, setEditingProject] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    status: 'Draft',
    customTitle: '',
    customDescription: '',
    coverImageUrl: '',
    featured: false,
    showOwnerPublicly: false,
    showActualBenefitsPublicly: false,
    showApproachPublicly: false,
    approvedDocIds: [],
  });

  const fetchProjects = async () => {
    try {
      setLoading(true);
      const params = {};
      if (statusFilter !== 'All') params.status = statusFilter;
      if (search.trim()) params.search = search.trim();
      const res = await api.get('/admin/public-portal/projects', { params });
      if (res.data?.success) {
        setProjects(res.data.data.projects || []);
        if (res.data.data.counts) setCounts(res.data.data.counts);
      }
    } catch (err) {
      onNotify(err.response?.data?.message || 'Failed to load R&D projects', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, [statusFilter, refreshKey]);

  const handleQuickToggle = async (proj) => {
    const nextStatus = proj.publicProjectVisibility.status === 'Published' ? 'Unpublished' : 'Published';
    try {
      await api.patch(`/admin/public-portal/projects/${proj.id}/visibility`, { status: nextStatus });
      onNotify(`Project "${proj.title}" marked as ${nextStatus}.`, 'success');
      fetchProjects();
      onCountsChanged?.();
    } catch (err) {
      onNotify(err.response?.data?.message || 'Failed to update project visibility', 'error');
    }
  };

  const handlePublishAll = async () => {
    try {
      setPublishingAll(true);
      const res = await api.post('/admin/public-portal/projects/publish-all');
      onNotify(res.data?.message || 'All eligible R&D projects published!', 'success');
      fetchProjects();
      onCountsChanged?.();
    } catch (err) {
      onNotify(err.response?.data?.message || 'Failed to publish all projects', 'error');
    } finally {
      setPublishingAll(false);
    }
  };

  const handleOpenConfig = (proj) => {
    const pv = proj.publicProjectVisibility || {};
    setEditingProject(proj);
    setForm({
      status: pv.status || 'Draft',
      customTitle: pv.customTitle || '',
      customDescription: pv.customDescription || '',
      coverImageUrl: pv.coverImageUrl || '',
      featured: !!pv.featured,
      showOwnerPublicly: !!pv.showOwnerPublicly,
      showActualBenefitsPublicly: !!pv.showActualBenefitsPublicly,
      showApproachPublicly: !!pv.showApproachPublicly,
      approvedDocIds: (pv.approvedDocuments || []).map((d) => d.docId),
    });
  };

  const handleSaveConfig = async () => {
    if (!editingProject) return;
    try {
      setSaving(true);
      await api.patch(`/admin/public-portal/projects/${editingProject.id}/visibility`, form);
      onNotify('Public R&D project configuration saved.', 'success');
      setEditingProject(null);
      fetchProjects();
      onCountsChanged?.();
    } catch (err) {
      onNotify(err.response?.data?.message || 'Failed to save configuration', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleDocApproval = (docId) => {
    setForm((prev) => ({
      ...prev,
      approvedDocIds: prev.approvedDocIds.includes(docId)
        ? prev.approvedDocIds.filter((id) => id !== docId)
        : [...prev.approvedDocIds, docId],
    }));
  };

  return (
    <Box>
      <Paper sx={{ p: 2, mb: 2.5, borderRadius: 2, border: '1px solid #E2E8F0', display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
        <Tabs
          value={statusFilter}
          onChange={(e, val) => setStatusFilter(val)}
          sx={{
            minHeight: 38,
            '& .MuiTab-root': { minHeight: 38, py: 0.5, px: 2, textTransform: 'none', fontWeight: 600, fontSize: '0.85rem' },
            '& .Mui-selected': { color: `${BRAND_GREEN} !important` },
            '& .MuiTabs-indicator': { bgcolor: BRAND_GREEN },
          }}
        >
          <Tab value="All" label={`All (${counts.total})`} />
          <Tab value="Published" label={`Published (${counts.published})`} />
          <Tab value="Draft" label={`Drafts (${counts.draft})`} />
          <Tab value="Unpublished" label={`Unpublished (${counts.unpublished})`} />
        </Tabs>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, width: { xs: '100%', sm: 'auto' }, flexWrap: 'wrap' }}>
          <TextField
            size="small"
            placeholder="Search R&D projects..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') fetchProjects(); }}
            slotProps={{
              input: {
                startAdornment: <InputAdornment position="start"><SearchIcon sx={{ color: '#94A3B8' }} /></InputAdornment>,
              },
            }}
            sx={{ minWidth: { xs: '100%', sm: 240 }, bgcolor: '#FFFFFF' }}
          />
          <Button
            size="small"
            variant="contained"
            startIcon={publishingAll ? <CircularProgress size={14} color="inherit" /> : <PublishAllIcon fontSize="small" />}
            disabled={publishingAll || loading || counts.total === 0}
            onClick={handlePublishAll}
            sx={{
              bgcolor: BRAND_GREEN,
              '&:hover': { bgcolor: BRAND_GREEN_DARK },
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '0.8rem',
              borderRadius: 1.5,
              px: 1.75,
              boxShadow: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            {publishingAll ? 'Publishing...' : 'Publish All'}
          </Button>
          <IconButton size="small" onClick={fetchProjects} title="Refresh">
            <RefreshIcon fontSize="small" />
          </IconButton>
        </Box>
      </Paper>

      <Paper sx={{ borderRadius: 2, border: '1px solid #E2E8F0', overflow: 'hidden' }}>
        <TableContainer>
          <Table size="small">
            <TableHead sx={{ bgcolor: '#F8FAFC' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem', color: '#64748B', py: 1.5 }}>PROJECT TITLE & ABSTRACT</TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem', color: '#64748B', py: 1.5 }} width={150}>DEPARTMENT</TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem', color: '#64748B', py: 1.5 }} width={140}>STAGE</TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem', color: '#64748B', py: 1.5 }} width={130} align="center">PUBLIC STATUS</TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem', color: '#64748B', py: 1.5 }} width={180} align="center">ACTIONS</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 6 }}>
                    <CircularProgress size={28} sx={{ color: BRAND_GREEN }} />
                  </TableCell>
                </TableRow>
              ) : projects.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 6 }}>
                    <ProjectIcon sx={{ fontSize: 36, color: '#CBD5E1', mb: 1 }} />
                    <Typography variant="body2" sx={{ color: '#64748B' }}>No R&D projects found.</Typography>
                  </TableCell>
                </TableRow>
              ) : (
                projects.map((proj) => {
                  const isPublished = proj.publicProjectVisibility.status === 'Published';
                  return (
                    <TableRow key={proj.id} hover>
                      <TableCell sx={{ py: 1.75 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600, color: '#1E293B', mb: 0.5 }}>
                          {proj.publicProjectVisibility.customTitle || proj.title}
                        </Typography>
                        <Typography
                          variant="caption"
                          sx={{
                            color: '#64748B',
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}
                        >
                          {proj.publicProjectVisibility.customDescription || proj.abstract || 'No abstract'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip label={proj.department} size="small" sx={{ fontSize: '0.725rem', bgcolor: '#F1F5F9' }} />
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption" sx={{ fontWeight: 600, color: '#334155' }}>
                          {proj.implementationStatus}
                        </Typography>
                      </TableCell>
                      <TableCell align="center">
                        <StatusChip status={proj.publicProjectVisibility.status} />
                      </TableCell>
                      <TableCell align="center">
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1 }}>
                          <Button
                            size="small"
                            variant={isPublished ? 'outlined' : 'contained'}
                            onClick={() => handleQuickToggle(proj)}
                            sx={{
                              minWidth: 84,
                              height: 28,
                              fontSize: '0.75rem',
                              fontWeight: 600,
                              textTransform: 'none',
                              borderRadius: 1.5,
                              boxShadow: 'none',
                              bgcolor: isPublished ? 'transparent' : BRAND_GREEN,
                              borderColor: isPublished ? '#EF4444' : 'transparent',
                              color: isPublished ? '#EF4444' : '#FFFFFF',
                            }}
                          >
                            {isPublished ? 'Unpublish' : 'Publish'}
                          </Button>
                          <Tooltip title="Configure Public Display & Approved Fields">
                            <IconButton size="small" onClick={() => handleOpenConfig(proj)} sx={{ color: BRAND_GREEN }}>
                              <EditIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </Box>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Project Public Curation Modal */}
      <Dialog open={!!editingProject} onClose={() => !saving && setEditingProject(null)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 2.5 } }}>
        {editingProject && (
          <>
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 700, color: '#1E293B' }}>
                  Configure Public R&D Project Display
                </Typography>
                <Typography variant="caption" sx={{ color: '#64748B' }}>
                  Approve only sanitized information and documents for public portal visibility.
                </Typography>
              </Box>
              <IconButton onClick={() => setEditingProject(null)} disabled={saving} size="small">
                <CloseIcon fontSize="small" />
              </IconButton>
            </DialogTitle>

            <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2.5 }}>
              <FormControl fullWidth size="small">
                <InputLabel>Publication Status</InputLabel>
                <Select
                  label="Publication Status"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  <MenuItem value="Published">Published (Visible on Public Portal)</MenuItem>
                  <MenuItem value="Draft">Draft (Internal Only)</MenuItem>
                  <MenuItem value="Unpublished">Unpublished (Hidden)</MenuItem>
                </Select>
              </FormControl>

              <TextField
                label="Public Title Override"
                placeholder={editingProject.title}
                fullWidth
                size="small"
                value={form.customTitle}
                onChange={(e) => setForm({ ...form, customTitle: e.target.value })}
              />

              <TextField
                label="Public Summary / Abstract Override"
                placeholder={editingProject.abstract}
                multiline
                rows={3}
                fullWidth
                size="small"
                value={form.customDescription}
                onChange={(e) => setForm({ ...form, customDescription: e.target.value })}
              />

              <TextField
                label="Cover Image URL (Optional)"
                fullWidth
                size="small"
                value={form.coverImageUrl}
                onChange={(e) => setForm({ ...form, coverImageUrl: e.target.value })}
              />

              <Divider />

              <Typography variant="caption" sx={{ fontWeight: 700, color: '#475569', textTransform: 'uppercase' }}>
                Field-Level Public Approvals
              </Typography>
              <Stack spacing={0.5}>
                <FormControlLabel
                  control={<Switch checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} color="success" />}
                  label={<Typography variant="body2">Feature on Public Homepage</Typography>}
                />
                <FormControlLabel
                  control={<Switch checked={form.showOwnerPublicly} onChange={(e) => setForm({ ...form, showOwnerPublicly: e.target.checked })} color="success" />}
                  label={<Typography variant="body2">Show Project Owner ({editingProject.owner || 'N/A'}) publicly</Typography>}
                />
                <FormControlLabel
                  control={<Switch checked={form.showActualBenefitsPublicly} onChange={(e) => setForm({ ...form, showActualBenefitsPublicly: e.target.checked })} color="success" />}
                  label={<Typography variant="body2">Show Actual Benefits publicly</Typography>}
                />
                <FormControlLabel
                  control={<Switch checked={form.showApproachPublicly} onChange={(e) => setForm({ ...form, showApproachPublicly: e.target.checked })} color="success" />}
                  label={<Typography variant="body2">Show Research Approach publicly</Typography>}
                />
              </Stack>

              {editingProject.availableDocuments?.length > 0 && (
                <>
                  <Divider />
                  <Typography variant="caption" sx={{ fontWeight: 700, color: '#475569', textTransform: 'uppercase' }}>
                    Approve Documents & Images for Public Download
                  </Typography>
                  <Stack spacing={0.5}>
                    {editingProject.availableDocuments.map((doc) => (
                      <FormControlLabel
                        key={doc.docId}
                        control={
                          <Checkbox
                            size="small"
                            color="success"
                            checked={form.approvedDocIds.includes(doc.docId)}
                            onChange={() => toggleDocApproval(doc.docId)}
                          />
                        }
                        label={
                          <Typography variant="caption" sx={{ color: '#334155', fontWeight: 500 }}>
                            {doc.filename} ({doc.source})
                          </Typography>
                        }
                      />
                    ))}
                  </Stack>
                </>
              )}
            </DialogContent>

            <DialogActions sx={{ px: 3, py: 2 }}>
              <Button onClick={() => setEditingProject(null)} disabled={saving} sx={{ color: '#64748B', textTransform: 'none' }}>
                Cancel
              </Button>
              <Button
                variant="contained"
                onClick={handleSaveConfig}
                disabled={saving}
                sx={{ bgcolor: BRAND_GREEN, '&:hover': { bgcolor: BRAND_GREEN_DARK }, textTransform: 'none', fontWeight: 600 }}
              >
                {saving ? 'Saving...' : 'Save Settings'}
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  );
};

export const PresentationsCuratorPanel = ({ onNotify, onCountsChanged, refreshKey = 0 }) => {
  const [presentations, setPresentations] = useState([]);
  const [counts, setCounts] = useState({ total: 0, published: 0, draft: 0, unpublished: 0 });
  const [loading, setLoading] = useState(true);
  const [publishingAll, setPublishingAll] = useState(false);
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');

  const fetchPresentations = async () => {
    try {
      setLoading(true);
      const params = {};
      if (statusFilter !== 'All') params.status = statusFilter;
      if (search.trim()) params.search = search.trim();
      const res = await api.get('/admin/public-portal/presentations', { params });
      if (res.data?.success) {
        setPresentations(res.data.data.presentations || []);
        if (res.data.data.counts) setCounts(res.data.data.counts);
      }
    } catch (err) {
      onNotify(err.response?.data?.message || 'Failed to load presentations', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPresentations();
  }, [statusFilter, refreshKey]);

  const handleToggleStatus = async (rec) => {
    const nextStatus = rec.publicVisibility.status === 'Published' ? 'Unpublished' : 'Published';
    try {
      await api.patch(`/admin/public-portal/presentations/${rec.id}/visibility`, { status: nextStatus });
      onNotify(`Presentation "${rec.presentationTitle}" marked as ${nextStatus}.`, 'success');
      fetchPresentations();
      onCountsChanged?.();
    } catch (err) {
      onNotify(err.response?.data?.message || 'Failed to update presentation visibility', 'error');
    }
  };

  const handlePublishAll = async () => {
    try {
      setPublishingAll(true);
      const res = await api.post('/admin/public-portal/presentations/publish-all');
      onNotify(res.data?.message || 'All MINDS presentations published!', 'success');
      fetchPresentations();
      onCountsChanged?.();
    } catch (err) {
      onNotify(err.response?.data?.message || 'Failed to publish all presentations', 'error');
    } finally {
      setPublishingAll(false);
    }
  };

  const handleTogglePdf = async (rec) => {
    const nextAllow = !rec.publicVisibility.allowPdfDownload;
    try {
      await api.patch(`/admin/public-portal/presentations/${rec.id}/visibility`, { allowPdfDownload: nextAllow });
      onNotify(`Public PDF access ${nextAllow ? 'approved' : 'restricted'} for "${rec.presentationTitle}".`, 'success');
      fetchPresentations();
    } catch (err) {
      onNotify(err.response?.data?.message || 'Failed to update PDF permission', 'error');
    }
  };

  return (
    <Box>
      <Paper sx={{ p: 2, mb: 2.5, borderRadius: 2, border: '1px solid #E2E8F0', display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
        <Tabs
          value={statusFilter}
          onChange={(e, val) => setStatusFilter(val)}
          sx={{
            minHeight: 38,
            '& .MuiTab-root': { minHeight: 38, py: 0.5, px: 2, textTransform: 'none', fontWeight: 600, fontSize: '0.85rem' },
            '& .Mui-selected': { color: `${BRAND_GREEN} !important` },
            '& .MuiTabs-indicator': { bgcolor: BRAND_GREEN },
          }}
        >
          <Tab value="All" label={`All (${counts.total})`} />
          <Tab value="Published" label={`Published (${counts.published})`} />
          <Tab value="Draft" label={`Drafts (${counts.draft})`} />
          <Tab value="Unpublished" label={`Unpublished (${counts.unpublished})`} />
        </Tabs>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, width: { xs: '100%', sm: 'auto' }, flexWrap: 'wrap' }}>
          <TextField
            size="small"
            placeholder="Search MINDS presentations..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') fetchPresentations(); }}
            slotProps={{
              input: {
                startAdornment: <InputAdornment position="start"><SearchIcon sx={{ color: '#94A3B8' }} /></InputAdornment>,
              },
            }}
            sx={{ minWidth: { xs: '100%', sm: 240 }, bgcolor: '#FFFFFF' }}
          />
          <Button
            size="small"
            variant="contained"
            startIcon={publishingAll ? <CircularProgress size={14} color="inherit" /> : <PublishAllIcon fontSize="small" />}
            disabled={publishingAll || loading || counts.total === 0}
            onClick={handlePublishAll}
            sx={{
              bgcolor: BRAND_GREEN,
              '&:hover': { bgcolor: BRAND_GREEN_DARK },
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '0.8rem',
              borderRadius: 1.5,
              px: 1.75,
              boxShadow: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            {publishingAll ? 'Publishing...' : 'Publish All'}
          </Button>
          <IconButton size="small" onClick={fetchPresentations} title="Refresh">
            <RefreshIcon fontSize="small" />
          </IconButton>
        </Box>
      </Paper>

      <Paper sx={{ borderRadius: 2, border: '1px solid #E2E8F0', overflow: 'hidden' }}>
        <TableContainer>
          <Table size="small">
            <TableHead sx={{ bgcolor: '#F8FAFC' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem', color: '#64748B', py: 1.5 }}>PRESENTATION TITLE & ABSTRACT</TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem', color: '#64748B', py: 1.5 }} width={170}>PRESENTER / PROPOSER</TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem', color: '#64748B', py: 1.5 }} width={140}>DEPARTMENT</TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem', color: '#64748B', py: 1.5 }} width={120}>DATE</TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem', color: '#64748B', py: 1.5 }} width={140} align="center">PDF ACCESS</TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem', color: '#64748B', py: 1.5 }} width={130} align="center">PUBLIC STATUS</TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.75rem', color: '#64748B', py: 1.5 }} width={130} align="center">ACTIONS</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 6 }}>
                    <CircularProgress size={28} sx={{ color: BRAND_GREEN }} />
                  </TableCell>
                </TableRow>
              ) : presentations.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 6 }}>
                    <PresentationIcon sx={{ fontSize: 36, color: '#CBD5E1', mb: 1 }} />
                    <Typography variant="body2" sx={{ color: '#64748B' }}>No MINDS presentations found.</Typography>
                  </TableCell>
                </TableRow>
              ) : (
                presentations.map((rec) => {
                  const isPublished = rec.publicVisibility.status === 'Published';
                  return (
                    <TableRow key={rec.id} hover>
                      <TableCell sx={{ py: 1.75 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600, color: '#1E293B', mb: 0.5 }}>
                          {rec.presentationTitle}
                        </Typography>
                        <Typography
                          variant="caption"
                          sx={{
                            color: '#64748B',
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}
                        >
                          {rec.abstract || 'No abstract'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 500, color: '#334155' }}>
                          {rec.presenterName || '—'}
                        </Typography>
                        {rec.proposerName && (
                          <Typography variant="caption" sx={{ color: '#64748B', display: 'block' }}>
                            Proposer: {rec.proposerName}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Chip label={rec.department || '—'} size="small" sx={{ fontSize: '0.725rem', bgcolor: '#F1F5F9' }} />
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption" sx={{ color: '#64748B' }}>
                          {formatDate(rec.date)}
                        </Typography>
                      </TableCell>
                      <TableCell align="center">
                        {rec.hasPdf ? (
                          <FormControlLabel
                            control={
                              <Switch
                                size="small"
                                color="success"
                                checked={!!rec.publicVisibility.allowPdfDownload}
                                onChange={() => handleTogglePdf(rec)}
                              />
                            }
                            label={<Typography variant="caption">{rec.publicVisibility.allowPdfDownload ? 'Approved' : 'Hidden'}</Typography>}
                          />
                        ) : (
                          <Typography variant="caption" sx={{ color: '#94A3B8' }}>No PDF</Typography>
                        )}
                      </TableCell>
                      <TableCell align="center">
                        <StatusChip status={rec.publicVisibility.status} />
                      </TableCell>
                      <TableCell align="center">
                        <Button
                          size="small"
                          variant={isPublished ? 'outlined' : 'contained'}
                          onClick={() => handleToggleStatus(rec)}
                          sx={{
                            minWidth: 84,
                            height: 28,
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            textTransform: 'none',
                            borderRadius: 1.5,
                            boxShadow: 'none',
                            bgcolor: isPublished ? 'transparent' : BRAND_GREEN,
                            borderColor: isPublished ? '#EF4444' : 'transparent',
                            color: isPublished ? '#EF4444' : '#FFFFFF',
                          }}
                        >
                          {isPublished ? 'Unpublish' : 'Publish'}
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Box>
  );
};

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Box, Typography, Paper, Button, TextField, InputAdornment,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TablePagination, TableSortLabel, IconButton, CircularProgress,
  Tooltip, Snackbar, Alert, Stack, Dialog, DialogTitle,
  DialogContent, DialogActions, Chip
} from '@mui/material';
import {
  CoPresent as PresentationIcon,
  CloudUpload as UploadIcon,
  Add as AddIcon,
  Search as SearchIcon,
  Clear as ClearIcon,
  Visibility as ViewIcon,
  Download as DownloadIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  PictureAsPdf as PdfIcon,
  History as HistoryIcon,
  Refresh as RefreshIcon,
  OpenInFull as ExpandIcon,
} from '@mui/icons-material';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip as ReTooltip,
  ResponsiveContainer, Cell
} from 'recharts';
import usePresentationRecordsStore from '../store/presentationRecordsStore';
import { authStore } from '../store/authStore';
import BulkImportDialog from '../components/PresentationRecords/BulkImportDialog';
import RecordEditDrawer from '../components/PresentationRecords/RecordEditDrawer';
import RecordDetailDialog from '../components/PresentationRecords/RecordDetailDialog';
import ImportHistoryDialog from '../components/PresentationRecords/ImportHistoryDialog';
import DepartmentAnalyticsDialog from '../components/PresentationRecords/DepartmentAnalyticsDialog';
import { formatDisplayDate } from '../components/PresentationRecords/excelMappingUtils';

const BRAND_GREEN = '#2E7D32';
const BRAND_GREEN_DARK = '#1B5E20';
const BORDER_COLOR = '#E2E8F0';
const MAX_PDF_SIZE = 200 * 1024 * 1024;
const MINI_BAR_COLORS = ['#2E7D32', '#388E3C', '#43A047', '#4CAF50', '#66BB6A', '#0F766E'];

const KPICard = ({ title, value, accentColor }) => (
  <Paper
    elevation={0}
    sx={{
      px: 2.5,
      py: 2,
      borderRadius: 2,
      bgcolor: '#FFFFFF',
      border: `1px solid ${BORDER_COLOR}`,
      borderLeft: `4px solid ${accentColor || BRAND_GREEN}`,
      boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
    }}
  >
    <Typography
      variant="caption"
      sx={{
        color: '#64748B',
        fontWeight: 700,
        letterSpacing: '0.05em',
        textTransform: 'uppercase',
        display: 'block',
        mb: 0.75,
      }}
    >
      {title}
    </Typography>
    <Typography variant="h3" sx={{ color: '#1E293B', fontWeight: 700, lineHeight: 1.1 }}>
      {Number(value || 0).toLocaleString()}
    </Typography>
  </Paper>
);

const PresentationRecords = () => {
  const {
    records,
    kpis,
    pagination,
    importBatches,
    loading,
    submitting,
    pdfUploadProgress,
    fetchRecords,
    createRecord,
    updateRecord,
    deleteRecord,
    validateBulkImport,
    bulkImport,
    uploadPdf,
    deletePdf,
    openOrDownloadPdf,
    fetchImportBatches,
    downloadImportBatchFile,
    deleteImportBatch,
  } = usePresentationRecordsStore();

  const [currentUser, setCurrentUser] = useState(authStore.getState()?.user);
  useEffect(() => {
    return authStore.subscribe((state) => setCurrentUser(state.user));
  }, []);

  const isDeveloper = currentUser?.role === 'DEVELOPER';

  // Filters, sorting, pagination
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState('date');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(0); // 0-indexed for MUI TablePagination
  const [rowsPerPage, setRowsPerPage] = useState(25);

  // Modals & Drawers
  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [detailRecord, setDetailRecord] = useState(null);
  const [historyDialogOpen, setHistoryDialogOpen] = useState(false);
  const [analyticsDialogOpen, setAnalyticsDialogOpen] = useState(false);
  const [deleteDialogRecord, setDeleteDialogRecord] = useState(null);

  // Quick row PDF upload ref
  const quickPdfInputRef = useRef(null);
  const [quickPdfTargetId, setQuickPdfTargetId] = useState(null);

  // Toast
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  const showToast = (message, severity = 'success') => {
    setToast({ open: true, message, severity });
  };

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setPage(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const loadTableData = useCallback(() => {
    fetchRecords({
      search: debouncedSearch,
      department: departmentFilter,
      startDate,
      endDate,
      sortBy,
      sortOrder,
      page: page + 1,
      limit: rowsPerPage,
    }).catch((err) => {
      showToast(err.response?.data?.message || 'Failed to fetch presentation records', 'error');
    });
  }, [debouncedSearch, departmentFilter, startDate, endDate, sortBy, sortOrder, page, rowsPerPage, fetchRecords]);

  useEffect(() => {
    loadTableData();
  }, [loadTableData]);

  const handleSort = (field) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder(field === 'date' ? 'desc' : 'asc');
    }
    setPage(0);
  };

  const handleClearFilters = () => {
    setSearchTerm('');
    setDebouncedSearch('');
    setDepartmentFilter('');
    setStartDate('');
    setEndDate('');
    setPage(0);
  };

  const hasActiveFilters = Boolean(searchTerm || departmentFilter || startDate || endDate);

  // Handlers for Create / Edit Drawer
  const handleOpenCreateDrawer = () => {
    setEditingRecord(null);
    setEditDrawerOpen(true);
  };

  const handleOpenEditDrawer = (rec) => {
    setEditingRecord(rec);
    setEditDrawerOpen(true);
  };

  const handleSaveRecord = async (formData, pendingPdfFile) => {
    try {
      if (editingRecord?._id) {
        const updated = await updateRecord(editingRecord._id, formData);
        setEditingRecord(updated);
        showToast('Presentation record updated successfully.');
        setEditDrawerOpen(false);
        loadTableData();
      } else {
        const created = await createRecord(formData);
        if (pendingPdfFile && created?._id) {
          await uploadPdf(created._id, pendingPdfFile);
        }
        showToast('Presentation record created successfully.');
        setEditDrawerOpen(false);
        loadTableData();
      }
    } catch (err) {
      showToast(err.message || 'Failed to save presentation record.', 'error');
    }
  };

  const handleDrawerUploadPdf = async (recordId, file) => {
    const updated = await uploadPdf(recordId, file);
    setEditingRecord(updated);
    showToast('PDF attachment saved successfully.');
    loadTableData();
  };

  const handleDrawerRemovePdf = async (recordId) => {
    const updated = await deletePdf(recordId);
    setEditingRecord(updated);
    showToast('PDF attachment removed successfully.');
    loadTableData();
  };

  // Quick upload PDF straight from table row
  const handleTriggerQuickPdfUpload = (recordId) => {
    setQuickPdfTargetId(recordId);
    quickPdfInputRef.current?.click();
  };

  const handleQuickPdfFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const targetId = quickPdfTargetId;
    setQuickPdfTargetId(null);

    if (!file || !targetId) return;
    const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
    if (ext !== '.pdf' || (file.type && file.type !== 'application/pdf')) {
      showToast('Only PDF files (.pdf) are allowed.', 'error');
      return;
    }
    if (file.size > MAX_PDF_SIZE) {
      showToast('PDF file size must not exceed 200MB.', 'error');
      return;
    }

    try {
      await uploadPdf(targetId, file);
      showToast('PDF uploaded successfully.');
      loadTableData();
    } catch (err) {
      showToast(err.message || 'Failed to upload PDF.', 'error');
    }
  };

  const handleOpenPdf = async (record, mode = 'view') => {
    try {
      await openOrDownloadPdf(record, mode);
    } catch (err) {
      showToast(err.message || 'Failed to access PDF document.', 'error');
    }
  };

  const handleConfirmDeleteRecord = async () => {
    if (!deleteDialogRecord?._id) return;
    try {
      await deleteRecord(deleteDialogRecord._id);
      showToast('Presentation record deleted.');
      setDeleteDialogRecord(null);
      if (editingRecord?._id === deleteDialogRecord._id) {
        setEditDrawerOpen(false);
        setEditingRecord(null);
      }
      loadTableData();
    } catch (err) {
      showToast(err.message || 'Failed to delete presentation record.', 'error');
    }
  };

  const handleOpenHistory = async () => {
    setHistoryDialogOpen(true);
    await fetchImportBatches();
  };

  const handleDownloadBatch = async (batch) => {
    try {
      await downloadImportBatchFile(batch);
    } catch (err) {
      showToast(err.response?.data?.message || err.message || 'Failed to download source Excel file.', 'error');
    }
  };

  const handleDeleteBatch = async (batch) => {
    try {
      const res = await deleteImportBatch(batch._id);
      const count = res?.deletedRecordsCount ?? 0;
      showToast(`Deleted "${batch.originalFileName}" and ${count} linked MINDS record(s).`);
      loadTableData();
      return true;
    } catch (err) {
      showToast(err.message || 'Failed to delete import batch.', 'error');
      return false;
    }
  };

  return (
    <Box sx={{ p: { xs: 2, md: 4 }, bgcolor: '#F8FAFC', minHeight: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Hidden input for quick PDF upload from table rows */}
      {isDeveloper && (
        <input
          ref={quickPdfInputRef}
          type="file"
          accept=".pdf,application/pdf"
          onChange={handleQuickPdfFileChange}
          style={{ display: 'none' }}
        />
      )}

      {/* Page Heading & Top Actions */}
      <Box
        sx={{
          mb: 3.5,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: { xs: 'flex-start', md: 'center' },
          flexWrap: 'wrap',
          gap: 2,
        }}
      >
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 0.5 }}>
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: '10px',
                bgcolor: 'rgba(46, 125, 50, 0.1)',
                color: BRAND_GREEN,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <PresentationIcon />
            </Box>
            <Typography
              variant="h4"
              sx={{
                fontWeight: 700,
                color: '#1E293B',
                fontSize: { xs: '1.5rem', sm: '1.85rem' },
                letterSpacing: '-0.02em',
              }}
            >
              MINDS Records
            </Typography>
          </Box>
          <Typography variant="body2" sx={{ color: '#64748B', maxWidth: 680 }}>
            Centralized repository for research presentations, abstracts, bulk Excel imports, and attached PDF documents.
          </Typography>
        </Box>

        <Stack direction="row" spacing={1.25} flexWrap="wrap" gap={1} alignItems="center">
          <Button
            variant="outlined"
            startIcon={<HistoryIcon />}
            onClick={handleOpenHistory}
            sx={{
              textTransform: 'none',
              fontWeight: 600,
              borderColor: BORDER_COLOR,
              color: '#475569',
              bgcolor: '#FFFFFF',
              '&:hover': { bgcolor: '#F1F5F9', borderColor: '#CBD5E1' },
            }}
          >
            Import History
          </Button>

          <Button
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={loadTableData}
            disabled={loading}
            sx={{
              textTransform: 'none',
              fontWeight: 600,
              borderColor: BORDER_COLOR,
              color: '#475569',
              bgcolor: '#FFFFFF',
              '&:hover': { bgcolor: '#F1F5F9', borderColor: '#CBD5E1' },
            }}
          >
            Refresh
          </Button>

          {isDeveloper && (
            <>
              <Button
                variant="outlined"
                startIcon={<AddIcon />}
                onClick={handleOpenCreateDrawer}
                sx={{
                  textTransform: 'none',
                  fontWeight: 600,
                  borderColor: BRAND_GREEN,
                  color: BRAND_GREEN,
                  bgcolor: '#FFFFFF',
                  '&:hover': { bgcolor: 'rgba(46, 125, 50, 0.05)', borderColor: BRAND_GREEN_DARK },
                }}
              >
                Add Record
              </Button>

              <Button
                variant="contained"
                startIcon={<UploadIcon />}
                onClick={() => setBulkImportOpen(true)}
                sx={{
                  bgcolor: BRAND_GREEN,
                  '&:hover': { bgcolor: BRAND_GREEN_DARK },
                  textTransform: 'none',
                  fontWeight: 600,
                  borderRadius: '6px',
                  px: 2.5,
                  py: 0.9,
                  boxShadow: '0 2px 6px rgba(46, 125, 50, 0.25)',
                }}
              >
                Bulk Import Excel
              </Button>
            </>
          )}
        </Stack>
      </Box>

      {/* Top KPI Cards + Mini Department Bar Chart */}
      <Box
        sx={{
          mb: 3.5,
          display: 'grid',
          gridTemplateColumns: {
            xs: '1fr',
            sm: 'repeat(2, 1fr)',
            lg: '1fr 1fr 1.6fr',
          },
          gap: 2.5,
          alignItems: 'stretch',
        }}
      >
        <KPICard
          title="Total MINDS"
          value={kpis.totalPresentations}
          accentColor={BRAND_GREEN}
        />

        <KPICard
          title="No. of Hours"
          value={kpis.totalHours ?? (kpis.totalPresentations || 0) * 2}
          accentColor="#1B5E20"
        />

        {/* Mini Clickable Department Bar Chart Card */}
        <Paper
          elevation={0}
          onClick={() => setAnalyticsDialogOpen(true)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setAnalyticsDialogOpen(true);
            }
          }}
          sx={{
            px: 2.25,
            py: 1.75,
            borderRadius: 2,
            bgcolor: '#FFFFFF',
            border: `1px solid ${BORDER_COLOR}`,
            borderLeft: `4px solid ${BRAND_GREEN}`,
            boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
            cursor: 'pointer',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minHeight: 112,
            transition: 'all 0.2s ease',
            '&:hover': {
              borderColor: BRAND_GREEN,
              boxShadow: '0 6px 18px rgba(46, 125, 50, 0.12)',
              transform: 'translateY(-1px)',
            },
          }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
            <Typography
              variant="caption"
              sx={{
                color: '#64748B',
                fontWeight: 700,
                letterSpacing: '0.05em',
                textTransform: 'uppercase',
              }}
            >
              Department Breakdown
            </Typography>
            <Tooltip title="Expand detailed department analysis">
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 0.4,
                  px: 0.85,
                  py: 0.25,
                  borderRadius: 1,
                  bgcolor: 'rgba(46, 125, 50, 0.08)',
                  color: BRAND_GREEN,
                }}
              >
                <Typography sx={{ fontSize: '0.68rem', fontWeight: 700 }}>
                  Expand
                </Typography>
                <ExpandIcon sx={{ fontSize: 12 }} />
              </Box>
            </Tooltip>
          </Box>

          {(kpis.departmentBreakdown || []).length === 0 ? (
            <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', py: 2 }}>
              <Typography variant="caption" sx={{ color: '#94A3B8', fontStyle: 'italic' }}>
                No department records yet • Click to view analysis
              </Typography>
            </Box>
          ) : (
            <Box sx={{ width: '100%', height: 92 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={(kpis.departmentBreakdown || []).slice(0, 6)}
                  margin={{ top: 4, right: 4, left: -24, bottom: 0 }}
                >
                  <XAxis
                    dataKey="department"
                    tick={{ fontSize: 10, fill: '#64748B' }}
                    tickLine={false}
                    axisLine={{ stroke: '#E2E8F0' }}
                    interval={0}
                    tickFormatter={(v) => (v && v.length > 9 ? `${v.slice(0, 8)}…` : v)}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 10, fill: '#94A3B8' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <ReTooltip
                    formatter={(value) => [`${value} records`, 'Count']}
                    contentStyle={{
                      fontSize: '0.75rem',
                      borderRadius: '6px',
                      border: `1px solid ${BORDER_COLOR}`,
                      padding: '6px 10px',
                    }}
                  />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={28}>
                    {(kpis.departmentBreakdown || []).slice(0, 6).map((entry, idx) => (
                      <Cell key={entry.department} fill={MINI_BAR_COLORS[idx % MINI_BAR_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Box>
          )}
        </Paper>
      </Box>

      {/* Main Table Card */}
      <Paper
        elevation={0}
        sx={{
          borderRadius: 2,
          bgcolor: '#FFFFFF',
          border: `1px solid ${BORDER_COLOR}`,
          boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
        }}
      >
        {/* Search & Date Filter Toolbar */}
        <Box
          sx={{
            p: 2,
            borderBottom: `1px solid ${BORDER_COLOR}`,
            bgcolor: '#FCFDFD',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 2,
          }}
        >
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }} sx={{ flex: 1, flexWrap: 'wrap' }}>
            <TextField
              size="small"
              placeholder="Search by presenter, proposer, department, or title..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              sx={{
                minWidth: { xs: '100%', sm: 300 },
                maxWidth: 380,
                '& .MuiOutlinedInput-root': { bgcolor: '#FFFFFF', borderRadius: 1.5 },
              }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" sx={{ color: '#94A3B8' }} />
                    </InputAdornment>
                  ),
                  endAdornment: searchTerm ? (
                    <InputAdornment position="end">
                      <IconButton size="small" onClick={() => setSearchTerm('')}>
                        <ClearIcon fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ) : null,
                },
              }}
            />

            <TextField
              label="From Date"
              type="date"
              size="small"
              slotProps={{ inputLabel: { shrink: true } }}
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(0);
              }}
              sx={{ width: { xs: '100%', sm: 165 }, '& .MuiOutlinedInput-root': { bgcolor: '#FFFFFF' } }}
            />

            <TextField
              label="To Date"
              type="date"
              size="small"
              slotProps={{ inputLabel: { shrink: true } }}
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(0);
              }}
              sx={{ width: { xs: '100%', sm: 165 }, '& .MuiOutlinedInput-root': { bgcolor: '#FFFFFF' } }}
            />

            {departmentFilter && (
              <Chip
                size="small"
                label={`Department: ${departmentFilter}`}
                onDelete={() => {
                  setDepartmentFilter('');
                  setPage(0);
                }}
                sx={{
                  bgcolor: 'rgba(46, 125, 50, 0.1)',
                  color: BRAND_GREEN,
                  fontWeight: 600,
                  border: '1px solid #BBF7D0',
                }}
              />
            )}

            {hasActiveFilters && (
              <Button
                size="small"
                startIcon={<ClearIcon />}
                onClick={handleClearFilters}
                sx={{ textTransform: 'none', color: '#64748B', fontWeight: 600 }}
              >
                Clear
              </Button>
            )}
          </Stack>

          <Typography variant="body2" sx={{ color: '#64748B', fontWeight: 500 }}>
            {pdfUploadProgress !== null
              ? `Uploading PDF... ${pdfUploadProgress}%`
              : `${pagination.total} ${pagination.total === 1 ? 'record' : 'records'}`}
          </Typography>
        </Box>

        {/* Loading State */}
        {loading && records.length === 0 ? (
          <Box sx={{ py: 8, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5 }}>
            <CircularProgress size={34} sx={{ color: BRAND_GREEN }} />
            <Typography variant="body2" sx={{ color: '#64748B' }}>
              Loading presentation records...
            </Typography>
          </Box>
        ) : records.length === 0 ? (
          /* Empty State */
          <Box sx={{ py: 8, px: 3, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <Box
              sx={{
                width: 64,
                height: 64,
                borderRadius: '50%',
                bgcolor: 'rgba(46, 125, 50, 0.08)',
                color: BRAND_GREEN,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                mb: 2,
              }}
            >
              <PresentationIcon sx={{ fontSize: 32 }} />
            </Box>
            <Typography variant="h6" sx={{ fontWeight: 700, color: '#1E293B', mb: 0.75 }}>
              {hasActiveFilters ? 'No Matching Presentation Records' : 'No Presentation Records Yet'}
            </Typography>
            <Typography variant="body2" sx={{ color: '#64748B', maxWidth: 480, mb: 3 }}>
              {hasActiveFilters
                ? 'Try adjusting your search query or date filter range.'
                : 'Import presentation records from an Excel spreadsheet or add an individual presentation record to get started.'}
            </Typography>
            {hasActiveFilters ? (
              <Button variant="outlined" onClick={handleClearFilters} sx={{ textTransform: 'none', fontWeight: 600 }}>
                Clear Search & Filters
              </Button>
            ) : isDeveloper ? (
              <Stack direction="row" spacing={1.5}>
                <Button
                  variant="outlined"
                  startIcon={<AddIcon />}
                  onClick={handleOpenCreateDrawer}
                  sx={{ textTransform: 'none', fontWeight: 600, borderColor: BRAND_GREEN, color: BRAND_GREEN }}
                >
                  Add Record
                </Button>
                <Button
                  variant="contained"
                  startIcon={<UploadIcon />}
                  onClick={() => setBulkImportOpen(true)}
                  sx={{ bgcolor: BRAND_GREEN, '&:hover': { bgcolor: BRAND_GREEN_DARK }, textTransform: 'none', fontWeight: 600 }}
                >
                  Bulk Import Excel
                </Button>
              </Stack>
            ) : null}
          </Box>
        ) : (
          /* Data Table */
          <>
            <TableContainer sx={{ maxHeight: 'calc(100vh - 360px)', minHeight: 320 }}>
              <Table stickyHeader size="small" sx={{ minWidth: 960 }}>
                <TableHead>
                  <TableRow>
                    <TableCell
                      sx={{
                        bgcolor: '#F1F5F9',
                        color: '#475569',
                        fontWeight: 700,
                        fontSize: '0.75rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        py: 1.5,
                        width: 80,
                        borderBottom: `2px solid ${BORDER_COLOR}`,
                      }}
                    >
                      <TableSortLabel
                        active={sortBy === 'serialNumber'}
                        direction={sortBy === 'serialNumber' ? sortOrder : 'asc'}
                        onClick={() => handleSort('serialNumber')}
                        sx={{
                          '&.Mui-active': { color: BRAND_GREEN },
                          '& .MuiTableSortLabel-icon': { color: `${BRAND_GREEN} !important` },
                        }}
                      >
                        S.No.
                      </TableSortLabel>
                    </TableCell>

                    <TableCell
                      sx={{
                        bgcolor: '#F1F5F9',
                        color: '#475569',
                        fontWeight: 700,
                        fontSize: '0.75rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        py: 1.5,
                        width: 135,
                        borderBottom: `2px solid ${BORDER_COLOR}`,
                      }}
                    >
                      <TableSortLabel
                        active={sortBy === 'date'}
                        direction={sortBy === 'date' ? sortOrder : 'desc'}
                        onClick={() => handleSort('date')}
                        sx={{
                          '&.Mui-active': { color: BRAND_GREEN },
                          '& .MuiTableSortLabel-icon': { color: `${BRAND_GREEN} !important` },
                        }}
                      >
                        Date
                      </TableSortLabel>
                    </TableCell>

                    <TableCell
                      sx={{
                        bgcolor: '#F1F5F9',
                        color: '#475569',
                        fontWeight: 700,
                        fontSize: '0.75rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        py: 1.5,
                        minWidth: 210,
                        borderBottom: `2px solid ${BORDER_COLOR}`,
                      }}
                    >
                      <TableSortLabel
                        active={sortBy === 'presenterName'}
                        direction={sortBy === 'presenterName' ? sortOrder : 'asc'}
                        onClick={() => handleSort('presenterName')}
                        sx={{
                          '&.Mui-active': { color: BRAND_GREEN },
                          '& .MuiTableSortLabel-icon': { color: `${BRAND_GREEN} !important` },
                        }}
                      >
                        Name of Presenter / Applicant / Proposer
                      </TableSortLabel>
                    </TableCell>

                    <TableCell
                      sx={{
                        bgcolor: '#F1F5F9',
                        color: '#475569',
                        fontWeight: 700,
                        fontSize: '0.75rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        py: 1.5,
                        minWidth: 170,
                        borderBottom: `2px solid ${BORDER_COLOR}`,
                      }}
                    >
                      <TableSortLabel
                        active={sortBy === 'proposerName'}
                        direction={sortBy === 'proposerName' ? sortOrder : 'asc'}
                        onClick={() => handleSort('proposerName')}
                        sx={{
                          '&.Mui-active': { color: BRAND_GREEN },
                          '& .MuiTableSortLabel-icon': { color: `${BRAND_GREEN} !important` },
                        }}
                      >
                        Proposer Name
                      </TableSortLabel>
                    </TableCell>

                    <TableCell
                      sx={{
                        bgcolor: '#F1F5F9',
                        color: '#475569',
                        fontWeight: 700,
                        fontSize: '0.75rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        py: 1.5,
                        minWidth: 150,
                        borderBottom: `2px solid ${BORDER_COLOR}`,
                      }}
                    >
                      <TableSortLabel
                        active={sortBy === 'department'}
                        direction={sortBy === 'department' ? sortOrder : 'asc'}
                        onClick={() => handleSort('department')}
                        sx={{
                          '&.Mui-active': { color: BRAND_GREEN },
                          '& .MuiTableSortLabel-icon': { color: `${BRAND_GREEN} !important` },
                        }}
                      >
                        Department
                      </TableSortLabel>
                    </TableCell>

                    <TableCell
                      sx={{
                        bgcolor: '#F1F5F9',
                        color: '#475569',
                        fontWeight: 700,
                        fontSize: '0.75rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        py: 1.5,
                        minWidth: 180,
                        borderBottom: `2px solid ${BORDER_COLOR}`,
                      }}
                    >
                      <TableSortLabel
                        active={sortBy === 'attendedMembers'}
                        direction={sortBy === 'attendedMembers' ? sortOrder : 'asc'}
                        onClick={() => handleSort('attendedMembers')}
                        sx={{
                          '&.Mui-active': { color: BRAND_GREEN },
                          '& .MuiTableSortLabel-icon': { color: `${BRAND_GREEN} !important` },
                        }}
                      >
                        Attended Member
                      </TableSortLabel>
                    </TableCell>

                    <TableCell
                      sx={{
                        bgcolor: '#F1F5F9',
                        color: '#475569',
                        fontWeight: 700,
                        fontSize: '0.75rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        py: 1.5,
                        minWidth: 220,
                        borderBottom: `2px solid ${BORDER_COLOR}`,
                      }}
                    >
                      <TableSortLabel
                        active={sortBy === 'presentationTitle'}
                        direction={sortBy === 'presentationTitle' ? sortOrder : 'asc'}
                        onClick={() => handleSort('presentationTitle')}
                        sx={{
                          '&.Mui-active': { color: BRAND_GREEN },
                          '& .MuiTableSortLabel-icon': { color: `${BRAND_GREEN} !important` },
                        }}
                      >
                        Presentation Title
                      </TableSortLabel>
                    </TableCell>

                    <TableCell
                      sx={{
                        bgcolor: '#F1F5F9',
                        color: '#475569',
                        fontWeight: 700,
                        fontSize: '0.75rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        py: 1.5,
                        minWidth: 260,
                        borderBottom: `2px solid ${BORDER_COLOR}`,
                      }}
                    >
                      Abstract
                    </TableCell>

                    <TableCell
                      sx={{
                        bgcolor: '#F1F5F9',
                        color: '#475569',
                        fontWeight: 700,
                        fontSize: '0.75rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        py: 1.5,
                        minWidth: 210,
                        borderBottom: `2px solid ${BORDER_COLOR}`,
                      }}
                    >
                      PDF Attachment
                    </TableCell>

                    <TableCell
                      align="center"
                      sx={{
                        bgcolor: '#F1F5F9',
                        color: '#475569',
                        fontWeight: 700,
                        fontSize: '0.75rem',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        py: 1.5,
                        width: isDeveloper ? 160 : 100,
                        borderBottom: `2px solid ${BORDER_COLOR}`,
                      }}
                    >
                      Actions
                    </TableCell>
                  </TableRow>
                </TableHead>

                <TableBody>
                  {records.map((rec) => {
                    const serialNo = rec.serialNumber || '—';
                    const abstractText = rec.abstract?.trim() || '';
                    const isLongAbstract = abstractText.length > 90;

                    return (
                      <TableRow
                        key={rec._id}
                        hover
                        sx={{
                          '&:nth-of-type(even)': { bgcolor: '#F8FAFC' },
                          '&:hover': { bgcolor: '#F1F5F9 !important' },
                        }}
                      >
                        {/* 1. S.No. */}
                        <TableCell sx={{ color: rec.serialNumber ? '#475569' : '#94A3B8', fontWeight: 600, fontSize: '0.825rem', py: 1.4 }}>
                          {serialNo}
                        </TableCell>

                        {/* 2. Date */}
                        <TableCell sx={{ color: '#334155', fontSize: '0.825rem', whiteSpace: 'nowrap', py: 1.4 }}>
                          {formatDisplayDate(rec.date)}
                        </TableCell>

                        {/* 3. Name of Presenter / Applicant / Proposer */}
                        <TableCell sx={{ color: rec.presenterName ? '#1E293B' : '#94A3B8', fontSize: '0.84rem', fontWeight: rec.presenterName ? 500 : 400, py: 1.4 }}>
                          {rec.presenterName || '—'}
                        </TableCell>

                        {/* 4. Proposer Name */}
                        <TableCell sx={{ color: rec.proposerName ? '#1E293B' : '#94A3B8', fontSize: '0.84rem', fontWeight: rec.proposerName ? 500 : 400, py: 1.4 }}>
                          {rec.proposerName || '—'}
                        </TableCell>

                        {/* 5. Department */}
                        <TableCell sx={{ color: rec.department ? '#334155' : '#94A3B8', fontSize: '0.83rem', py: 1.4 }}>
                          {rec.department || '—'}
                        </TableCell>

                        {/* 6. Attended Member */}
                        <TableCell sx={{ color: rec.attendedMembers ? '#1E293B' : '#94A3B8', fontSize: '0.83rem', fontWeight: rec.attendedMembers ? 500 : 400, py: 1.4 }}>
                          {rec.attendedMembers || '—'}
                        </TableCell>

                        {/* 4. Presentation Title */}
                        <TableCell sx={{ color: '#1E293B', fontWeight: 600, fontSize: '0.85rem', py: 1.4 }}>
                          {rec.presentationTitle || '—'}
                        </TableCell>

                        {/* 5. Abstract */}
                        <TableCell sx={{ color: '#475569', fontSize: '0.82rem', maxWidth: 300, py: 1.4 }}>
                          {abstractText ? (
                            <Box>
                              <Typography variant="body2" sx={{ fontSize: '0.82rem', color: '#475569', lineHeight: 1.4 }}>
                                {isLongAbstract ? `${abstractText.slice(0, 90)}...` : abstractText}
                              </Typography>
                              <Button
                                size="small"
                                onClick={() => {
                                  setDetailRecord(rec);
                                  setDetailDialogOpen(true);
                                }}
                                sx={{
                                  p: 0,
                                  minWidth: 'auto',
                                  mt: 0.25,
                                  textTransform: 'none',
                                  fontSize: '0.75rem',
                                  fontWeight: 600,
                                  color: BRAND_GREEN,
                                  '&:hover': { bgcolor: 'transparent', textDecoration: 'underline' },
                                }}
                              >
                                View More
                              </Button>
                            </Box>
                          ) : (
                            <Typography variant="body2" sx={{ color: '#94A3B8' }}>—</Typography>
                          )}
                        </TableCell>

                        {/* 6. PDF Attachment */}
                        <TableCell sx={{ py: 1.4 }}>
                          {rec.pdfFileKey ? (
                            <Stack spacing={0.5}>
                              <Stack direction="row" spacing={0.75} alignItems="center">
                                <PdfIcon sx={{ color: '#DC2626', fontSize: 18, flexShrink: 0 }} />
                                <Tooltip title={rec.pdfFileName || 'PDF Document'}>
                                  <Typography
                                    variant="body2"
                                    sx={{
                                      fontSize: '0.8rem',
                                      fontWeight: 600,
                                      color: '#1E293B',
                                      maxWidth: 165,
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      whiteSpace: 'nowrap',
                                    }}
                                  >
                                    {rec.pdfFileName || 'Presentation.pdf'}
                                  </Typography>
                                </Tooltip>
                              </Stack>
                              <Stack direction="row" spacing={1}>
                                <Button
                                  size="small"
                                  startIcon={<ViewIcon sx={{ fontSize: '0.85rem !important' }} />}
                                  onClick={() => handleOpenPdf(rec, 'view')}
                                  sx={{
                                    p: 0,
                                    minWidth: 'auto',
                                    textTransform: 'none',
                                    fontSize: '0.73rem',
                                    fontWeight: 600,
                                    color: '#0284C7',
                                  }}
                                >
                                  View
                                </Button>
                                <Button
                                  size="small"
                                  startIcon={<DownloadIcon sx={{ fontSize: '0.85rem !important' }} />}
                                  onClick={() => handleOpenPdf(rec, 'download')}
                                  sx={{
                                    p: 0,
                                    minWidth: 'auto',
                                    textTransform: 'none',
                                    fontSize: '0.73rem',
                                    fontWeight: 600,
                                    color: BRAND_GREEN,
                                  }}
                                >
                                  Download
                                </Button>
                              </Stack>
                            </Stack>
                          ) : (
                            <Stack direction="row" spacing={1} alignItems="center">
                              <Typography variant="caption" sx={{ color: '#94A3B8', fontStyle: 'italic' }}>
                                No PDF uploaded
                              </Typography>
                              {isDeveloper && (
                                <Tooltip title="Upload PDF">
                                  <Chip
                                    size="small"
                                    icon={<UploadIcon sx={{ fontSize: '0.85rem !important' }} />}
                                    label="Upload"
                                    onClick={() => handleTriggerQuickPdfUpload(rec._id)}
                                    sx={{
                                      height: 22,
                                      fontSize: '0.7rem',
                                      fontWeight: 600,
                                      cursor: 'pointer',
                                      bgcolor: 'rgba(46, 125, 50, 0.08)',
                                      color: BRAND_GREEN,
                                      '&:hover': { bgcolor: 'rgba(46, 125, 50, 0.16)' },
                                    }}
                                  />
                                </Tooltip>
                              )}
                            </Stack>
                          )}
                        </TableCell>

                        {/* 7. Actions */}
                        <TableCell align="center" sx={{ whiteSpace: 'nowrap', py: 1.4 }}>
                          <Tooltip title="View Details">
                            <IconButton
                              size="small"
                              onClick={() => {
                                setDetailRecord(rec);
                                setDetailDialogOpen(true);
                              }}
                              sx={{ color: '#475569', '&:hover': { bgcolor: '#E2E8F0' } }}
                            >
                              <ViewIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>

                          <Tooltip title={rec.pdfFileKey ? 'Download PDF' : 'No PDF attached'}>
                            <span>
                              <IconButton
                                size="small"
                                disabled={!rec.pdfFileKey}
                                onClick={() => handleOpenPdf(rec, 'download')}
                                sx={{ color: BRAND_GREEN, '&:hover': { bgcolor: 'rgba(46, 125, 50, 0.08)' } }}
                              >
                                <DownloadIcon fontSize="small" />
                              </IconButton>
                            </span>
                          </Tooltip>

                          {isDeveloper && (
                            <>
                              <Tooltip title="Edit Record (Developer)">
                                <IconButton
                                  size="small"
                                  onClick={() => handleOpenEditDrawer(rec)}
                                  sx={{ color: '#2563EB', '&:hover': { bgcolor: '#EFF6FF' } }}
                                >
                                  <EditIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>

                              <Tooltip title="Delete Record (Developer)">
                                <IconButton
                                  size="small"
                                  onClick={() => setDeleteDialogRecord(rec)}
                                  sx={{ color: '#DC2626', '&:hover': { bgcolor: '#FEF2F2' } }}
                                >
                                  <DeleteIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            </>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>

            <TablePagination
              rowsPerPageOptions={[10, 25, 50, 100]}
              component="div"
              count={pagination.total}
              rowsPerPage={rowsPerPage}
              page={page}
              onPageChange={(e, newPage) => setPage(newPage)}
              onRowsPerPageChange={(e) => {
                setRowsPerPage(parseInt(e.target.value, 10));
                setPage(0);
              }}
              sx={{ borderTop: `1px solid ${BORDER_COLOR}`, bgcolor: '#FFFFFF' }}
            />
          </>
        )}
      </Paper>

      {/* Bulk Import Excel Dialog */}
      {isDeveloper && (
        <BulkImportDialog
          open={bulkImportOpen}
          onClose={() => setBulkImportOpen(false)}
          validateBulkImport={validateBulkImport}
          bulkImport={bulkImport}
          onImportSuccess={() => {
            loadTableData();
          }}
        />
      )}

      {/* Developer Edit / Create Drawer */}
      {isDeveloper && (
        <RecordEditDrawer
          open={editDrawerOpen}
          record={editingRecord}
          onClose={() => {
            setEditDrawerOpen(false);
            setEditingRecord(null);
          }}
          onSave={handleSaveRecord}
          onUploadPdf={handleDrawerUploadPdf}
          onRemovePdf={handleDrawerRemovePdf}
          onOpenPdf={handleOpenPdf}
          onRequestDelete={(rec) => setDeleteDialogRecord(rec)}
          submitting={submitting}
          pdfUploadProgress={pdfUploadProgress}
        />
      )}

      {/* Record View / Abstract Details Dialog */}
      <RecordDetailDialog
        open={detailDialogOpen}
        record={detailRecord}
        isDeveloper={isDeveloper}
        onClose={() => {
          setDetailDialogOpen(false);
          setDetailRecord(null);
        }}
        onOpenPdf={handleOpenPdf}
        onOpenEdit={(rec) => handleOpenEditDrawer(rec)}
      />

      {/* Import History Dialog */}
      <ImportHistoryDialog
        open={historyDialogOpen}
        batches={importBatches}
        isDeveloper={isDeveloper}
        deleting={submitting}
        onClose={() => setHistoryDialogOpen(false)}
        onDownloadBatch={handleDownloadBatch}
        onDeleteBatch={handleDeleteBatch}
      />

      {/* Expanded Department Analytics Dialog */}
      <DepartmentAnalyticsDialog
        open={analyticsDialogOpen}
        onClose={() => setAnalyticsDialogOpen(false)}
        departmentBreakdown={kpis.departmentBreakdown || []}
        totalPresentations={kpis.totalPresentations || 0}
        onSelectDepartment={(dept) => {
          setDepartmentFilter(dept);
          setPage(0);
          setAnalyticsDialogOpen(false);
        }}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteDialogRecord)}
        onClose={() => !submitting && setDeleteDialogRecord(null)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 2 } }}
      >
        <DialogTitle sx={{ fontWeight: 700, color: '#1E293B' }}>
          Delete Presentation Record?
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: '#475569', mb: 1 }}>
            Are you sure you want to permanently delete{' '}
            <strong>"{deleteDialogRecord?.presentationTitle}"</strong>?
          </Typography>
          {deleteDialogRecord?.pdfFileKey && (
            <Typography variant="caption" sx={{ color: '#DC2626', display: 'block', fontWeight: 500 }}>
              The attached PDF document ({deleteDialogRecord.pdfFileName}) will also be deleted.
            </Typography>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button
            onClick={() => setDeleteDialogRecord(null)}
            disabled={submitting}
            sx={{ color: '#64748B', textTransform: 'none' }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={handleConfirmDeleteRecord}
            disabled={submitting}
            startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : <DeleteIcon />}
            sx={{ textTransform: 'none', fontWeight: 600 }}
          >
            {submitting ? 'Deleting...' : 'Delete Permanently'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Toast Notification */}
      <Snackbar
        open={toast.open}
        autoHideDuration={5000}
        onClose={() => setToast((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setToast((prev) => ({ ...prev, open: false }))}
          severity={toast.severity}
          sx={{ width: '100%', boxShadow: '0 4px 12px rgba(0,0,0,0.12)' }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default PresentationRecords;

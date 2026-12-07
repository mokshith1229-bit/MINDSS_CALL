import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Box, Typography, Button, Grid, FormControl, InputLabel,
  Select, MenuItem, Chip, Alert, CircularProgress, Table,
  TableBody, TableCell, TableContainer, TableHead, TableRow,
  Paper, IconButton, Stack, Tooltip, Divider
} from '@mui/material';
import {
  CloudUpload as UploadIcon,
  Close as CloseIcon,
  TableChart as SpreadsheetIcon,
  CheckCircle as SuccessIcon,
  WarningAmber as WarningIcon,
  Error as ErrorIcon,
  SwapHoriz as MappingIcon,
  Layers as LayersIcon,
} from '@mui/icons-material';
import * as XLSX from 'xlsx';
import {
  TARGET_FIELDS,
  autoMapHeaders,
  readWorksheetRows,
  mapRowsForImport,
} from './excelMappingUtils';

const BRAND_GREEN = '#2E7D32';
const BRAND_GREEN_DARK = '#1B5E20';
const BORDER_COLOR = '#E2E8F0';
const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25MB
const MAX_ROWS = 5000;

const formatFileSize = (bytes) => {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};

const BulkImportDialog = ({
  open,
  onClose,
  validateBulkImport,
  bulkImport,
  onImportSuccess,
}) => {
  const fileInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [workbook, setWorkbook] = useState(null);
  const [availableSheets, setAvailableSheets] = useState([]);
  const [selectedSheet, setSelectedSheet] = useState('');
  const [headers, setHeaders] = useState([]);
  const [rawRows, setRawRows] = useState([]);
  const [columnMapping, setColumnMapping] = useState({
    date: '',
    presenterName: '',
    proposerName: '',
    department: '',
    presentationTitle: '',
    abstract: '',
  });

  const [parseError, setParseError] = useState('');
  const [isParsing, setIsParsing] = useState(false);

  // Server validation preview state
  const [validationResult, setValidationResult] = useState(null);
  const [isValidating, setIsValidating] = useState(false);

  // Final import state
  const [isImporting, setIsImporting] = useState(false);
  const [importSummary, setImportSummary] = useState(null);

  const resetAll = () => {
    setSelectedFile(null);
    setWorkbook(null);
    setAvailableSheets([]);
    setSelectedSheet('');
    setHeaders([]);
    setRawRows([]);
    setColumnMapping({ date: '', presenterName: '', proposerName: '', department: '', presentationTitle: '', abstract: '' });
    setParseError('');
    setIsParsing(false);
    setValidationResult(null);
    setIsValidating(false);
    setIsImporting(false);
    setImportSummary(null);
  };

  useEffect(() => {
    if (open) {
      resetAll();
    }
  }, [open]);

  const { mappedRows, unmappedColumns } = useMemo(
    () => mapRowsForImport(rawRows, headers, columnMapping),
    [rawRows, headers, columnMapping]
  );

  // Run backend duplicate & date validation whenever mapping or rows change
  useEffect(() => {
    if (!open || !rawRows.length || importSummary) return;

    // Only hit backend validation when required mappings exist
    if (!columnMapping.date || !columnMapping.presentationTitle) {
      setValidationResult(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsValidating(true);
      try {
        const res = await validateBulkImport(mappedRows);
        if (!cancelled) {
          setValidationResult(res);
        }
      } catch (err) {
        console.error('Validation error:', err);
      } finally {
        if (!cancelled) setIsValidating(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, rawRows, columnMapping, mappedRows, importSummary]);

  const loadSheet = (wb, sheetName) => {
    const { headers: sheetHeaders, rows: sheetRows } = readWorksheetRows(wb, sheetName);
    if (!sheetHeaders.length || !sheetRows.length) {
      setHeaders([]);
      setRawRows([]);
      setParseError(`Worksheet "${sheetName}" does not contain readable headers and rows.`);
      return;
    }
    if (sheetRows.length > MAX_ROWS) {
      setHeaders([]);
      setRawRows([]);
      setParseError(`Worksheet "${sheetName}" has ${sheetRows.length} rows, exceeding the maximum limit of ${MAX_ROWS} rows per import.`);
      return;
    }
    setParseError('');
    setHeaders(sheetHeaders);
    setRawRows(sheetRows);
    setColumnMapping(autoMapHeaders(sheetHeaders));
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
    if (ext !== '.xlsx' && ext !== '.xls') {
      setParseError('Unsupported file format. Please select a valid Excel file (.xlsx or .xls).');
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setParseError('File size exceeds the 25MB limit.');
      return;
    }

    setImportSummary(null);
    setValidationResult(null);
    setParseError('');
    setSelectedFile(file);
    setIsParsing(true);

    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array', cellDates: false });
      const sheets = wb.SheetNames || [];
      if (!sheets.length) {
        setParseError('No worksheets were detected in this Excel file.');
        setIsParsing(false);
        return;
      }

      setWorkbook(wb);
      setAvailableSheets(sheets);
      const firstSheet = sheets[0];
      setSelectedSheet(firstSheet);
      loadSheet(wb, firstSheet);
    } catch (err) {
      console.error('Excel read error:', err);
      setParseError('Failed to read Excel workbook. Ensure the file is not corrupted or password-protected.');
    } finally {
      setIsParsing(false);
    }
  };

  const handleSheetSelect = (e) => {
    const sheet = e.target.value;
    setSelectedSheet(sheet);
    setValidationResult(null);
    if (workbook) {
      loadSheet(workbook, sheet);
    }
  };

  const handleMappingChange = (fieldKey, excelHeader) => {
    setColumnMapping((prev) => ({
      ...prev,
      [fieldKey]: excelHeader,
    }));
  };

  const handleConfirmImport = async () => {
    if (!selectedFile || !mappedRows.length) return;
    if (!columnMapping.date || !columnMapping.presentationTitle) {
      setParseError('Please map both Date and Presentation Title columns before importing.');
      return;
    }

    setIsImporting(true);
    setParseError('');
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('sheetName', selectedSheet);
      formData.append('availableSheets', JSON.stringify(availableSheets));
      formData.append('columnMapping', JSON.stringify(columnMapping));
      formData.append('unmappedColumns', JSON.stringify(unmappedColumns));
      formData.append('rows', JSON.stringify(mappedRows));

      const result = await bulkImport(formData);
      setImportSummary(result.summary);
      if (result.imported && onImportSuccess) {
        onImportSuccess(result.summary);
      }
    } catch (err) {
      setParseError(err.message || 'Bulk Excel import failed.');
    } finally {
      setIsImporting(false);
    }
  };

  // Lookup row validation status for preview highlighting
  const rowStatusMap = useMemo(() => {
    const map = new Map();
    if (!validationResult) return map;
    (validationResult.duplicateDetails || []).forEach((d) => {
      map.set(d.rowNumber, { status: 'duplicate', reason: d.reason });
    });
    (validationResult.errorDetails || []).forEach((e) => {
      map.set(e.rowNumber, { status: 'error', reason: (e.reasons || []).join('; ') });
    });
    return map;
  }, [validationResult]);

  const missingRequiredMapping = rawRows.length > 0 && (!columnMapping.date || !columnMapping.presentationTitle);

  return (
    <Dialog
      open={open}
      onClose={() => !isImporting && onClose()}
      maxWidth="lg"
      fullWidth
      PaperProps={{ sx: { borderRadius: 2.5 } }}
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pb: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box
            sx={{
              width: 38,
              height: 38,
              borderRadius: 1.5,
              bgcolor: 'rgba(46, 125, 50, 0.1)',
              color: BRAND_GREEN,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <UploadIcon />
          </Box>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700, color: '#1E293B', lineHeight: 1.2 }}>
              Bulk Import Presentation Records
            </Typography>
            <Typography variant="caption" sx={{ color: '#64748B' }}>
              Upload Excel (.xlsx / .xls), map columns, preview validation & duplicates, and import
            </Typography>
          </Box>
        </Box>
        <IconButton size="small" onClick={onClose} disabled={isImporting}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers sx={{ py: 2.5, bgcolor: '#F8FAFC' }}>
        {/* RESULT SUMMARY VIEW AFTER IMPORT */}
        {importSummary ? (
          <Paper elevation={0} sx={{ p: 3, border: `1px solid ${BORDER_COLOR}`, borderRadius: 2, bgcolor: '#FFFFFF' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
              <SuccessIcon sx={{ fontSize: 32, color: importSummary.successfullyImported > 0 ? BRAND_GREEN : '#D97706' }} />
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 700, color: '#1E293B' }}>
                  Import Completed
                </Typography>
                <Typography variant="body2" sx={{ color: '#64748B' }}>
                  Source file: <strong>{selectedFile?.name}</strong> (Sheet: {selectedSheet})
                </Typography>
              </Box>
            </Box>

            <Grid container spacing={2} sx={{ mb: 2.5 }}>
              {[
                { label: 'Total Rows Detected', val: importSummary.totalDetected, color: '#1E293B' },
                { label: 'Successfully Imported', val: importSummary.successfullyImported, color: BRAND_GREEN },
                { label: 'Skipped Rows', val: importSummary.skippedCount, color: '#64748B' },
                { label: 'Duplicate Records', val: importSummary.duplicateCount, color: '#D97706' },
                { label: 'Validation Errors', val: importSummary.errorCount, color: '#DC2626' },
              ].map((stat) => (
                <Grid item xs={6} sm={4} md={2.4} key={stat.label}>
                  <Box sx={{ p: 1.5, borderRadius: 1.5, border: `1px solid ${BORDER_COLOR}`, bgcolor: '#F8FAFC' }}>
                    <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 600, display: 'block' }}>
                      {stat.label}
                    </Typography>
                    <Typography variant="h5" sx={{ fontWeight: 700, color: stat.color, mt: 0.5 }}>
                      {stat.val}
                    </Typography>
                  </Box>
                </Grid>
              ))}
            </Grid>

            {importSummary.duplicateDetails?.length > 0 && (
              <Alert severity="warning" sx={{ mb: 2 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>
                  Skipped Duplicates ({importSummary.duplicateCount}):
                </Typography>
                {importSummary.duplicateDetails.slice(0, 8).map((d, i) => (
                  <Typography key={i} variant="caption" sx={{ display: 'block' }}>
                    Row {d.rowNumber}: "{d.presentationTitle}" ({d.date}) — {d.reason}
                  </Typography>
                ))}
              </Alert>
            )}

            {importSummary.errorDetails?.length > 0 && (
              <Alert severity="error">
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>
                  Validation Errors ({importSummary.errorCount}):
                </Typography>
                {importSummary.errorDetails.slice(0, 8).map((e, i) => (
                  <Typography key={i} variant="caption" sx={{ display: 'block' }}>
                    Row {e.rowNumber}: {(e.reasons || []).join(', ')}
                  </Typography>
                ))}
              </Alert>
            )}
          </Paper>
        ) : (
          <Stack spacing={2.5}>
            {/* Step 1: File Picker */}
            <Paper
              elevation={0}
              onClick={() => fileInputRef.current?.click()}
              sx={{
                border: `2px dashed ${selectedFile ? BRAND_GREEN : '#CBD5E1'}`,
                borderRadius: 2,
                p: 2.5,
                textAlign: 'center',
                bgcolor: selectedFile ? 'rgba(46, 125, 50, 0.04)' : '#FFFFFF',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                '&:hover': { borderColor: BRAND_GREEN },
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />
              <SpreadsheetIcon sx={{ fontSize: 38, color: selectedFile ? BRAND_GREEN : '#94A3B8', mb: 0.5 }} />
              <Typography variant="subtitle1" sx={{ fontWeight: 600, color: '#1E293B' }}>
                {selectedFile ? selectedFile.name : 'Click to select Excel workbook (.xlsx or .xls)'}
              </Typography>
              <Typography variant="caption" sx={{ color: '#64748B', display: 'block' }}>
                Maximum file size: 25MB • Original Excel workbook will be preserved for audit & download
              </Typography>
              {selectedFile && (
                <Stack direction="row" spacing={1} justifyContent="center" sx={{ mt: 1 }}>
                  <Chip size="small" label={formatFileSize(selectedFile.size)} sx={{ bgcolor: '#E2E8F0', fontWeight: 600 }} />
                  {availableSheets.length > 0 && (
                    <Chip size="small" label={`${availableSheets.length} sheet(s)`} color="success" variant="outlined" />
                  )}
                </Stack>
              )}
            </Paper>

            {isParsing && (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1.5, py: 2 }}>
                <CircularProgress size={22} sx={{ color: BRAND_GREEN }} />
                <Typography variant="body2" sx={{ color: '#475569' }}>
                  Reading worksheets and detecting columns...
                </Typography>
              </Box>
            )}

            {parseError && (
              <Alert severity="error">{parseError}</Alert>
            )}

            {/* Step 2: Worksheet Selector + Column Mapping */}
            {headers.length > 0 && !isParsing && (
              <Paper elevation={0} sx={{ p: 2.5, borderRadius: 2, border: `1px solid ${BORDER_COLOR}`, bgcolor: '#FFFFFF' }}>
                <Grid container spacing={2} alignItems="center" sx={{ mb: 2 }}>
                  <Grid item xs={12} sm={6}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <MappingIcon sx={{ color: BRAND_GREEN }} />
                      <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#1E293B' }}>
                        Worksheet & Column Mapping
                      </Typography>
                    </Box>
                    <Typography variant="caption" sx={{ color: '#64748B' }}>
                      Auto-mapped headers from Excel. Adjust dropdowns below if any columns differ.
                    </Typography>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <FormControl fullWidth size="small">
                      <InputLabel>Select Worksheet</InputLabel>
                      <Select
                        value={selectedSheet}
                        label="Select Worksheet"
                        onChange={handleSheetSelect}
                      >
                        {availableSheets.map((s) => (
                          <MenuItem key={s} value={s}>
                            <Stack direction="row" spacing={1} alignItems="center">
                              <LayersIcon fontSize="small" sx={{ color: BRAND_GREEN }} />
                              <span>{s}</span>
                            </Stack>
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>
                </Grid>

                <Divider sx={{ mb: 2 }} />

                <Grid container spacing={2}>
                  {TARGET_FIELDS.map((field) => (
                    <Grid item xs={12} sm={6} md={4} key={field.key}>
                      <FormControl fullWidth size="small" error={field.required && !columnMapping[field.key]}>
                        <InputLabel>
                          {field.label}{field.required ? ' *' : ''}
                        </InputLabel>
                        <Select
                          value={columnMapping[field.key] || ''}
                          label={`${field.label}${field.required ? ' *' : ''}`}
                          onChange={(e) => handleMappingChange(field.key, e.target.value)}
                        >
                          <MenuItem value="">
                            <em>-- Not Mapped --</em>
                          </MenuItem>
                          {headers.map((h) => (
                            <MenuItem key={h} value={h}>
                              {h}
                            </MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    </Grid>
                  ))}
                </Grid>

                {missingRequiredMapping && (
                  <Alert severity="warning" sx={{ mt: 2 }}>
                    Please map both required fields (<strong>Date</strong> and <strong>Presentation Title</strong>) to proceed.
                  </Alert>
                )}

                {unmappedColumns.length > 0 && (
                  <Box sx={{ mt: 2, p: 1.5, borderRadius: 1.5, bgcolor: '#F8FAFC', border: `1px solid ${BORDER_COLOR}` }}>
                    <Typography variant="caption" sx={{ color: '#475569', fontWeight: 600, display: 'block', mb: 0.75 }}>
                      Additional Excel Columns ({unmappedColumns.length}) — Preserved with each record (not discarded):
                    </Typography>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                      {unmappedColumns.map((col) => (
                        <Chip key={col} label={col} size="small" variant="outlined" sx={{ fontSize: '0.72rem' }} />
                      ))}
                    </Box>
                  </Box>
                )}
              </Paper>
            )}

            {/* Step 3: Validation Summary & Preview Table */}
            {rawRows.length > 0 && !isParsing && !missingRequiredMapping && (
              <Paper elevation={0} sx={{ p: 2.5, borderRadius: 2, border: `1px solid ${BORDER_COLOR}`, bgcolor: '#FFFFFF' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
                  <Box>
                    <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#1E293B' }}>
                      Import Preview (First {Math.min(10, mappedRows.length)} of {mappedRows.length} rows)
                    </Typography>
                    <Typography variant="caption" sx={{ color: '#64748B' }}>
                      Verify mapped dates, presenter names, titles, and duplicate/validation checks before saving.
                    </Typography>
                  </Box>

                  {isValidating ? (
                    <Stack direction="row" spacing={1} alignItems="center">
                      <CircularProgress size={16} sx={{ color: BRAND_GREEN }} />
                      <Typography variant="caption" sx={{ color: '#64748B' }}>Validating...</Typography>
                    </Stack>
                  ) : validationResult ? (
                    <Stack direction="row" spacing={1} flexWrap="wrap" gap={0.75}>
                      <Chip size="small" label={`Detected: ${validationResult.totalDetected}`} sx={{ fontWeight: 600 }} />
                      <Chip
                        size="small"
                        icon={<SuccessIcon sx={{ fontSize: '0.9rem !important' }} />}
                        label={`Valid: ${validationResult.validCount}`}
                        color="success"
                        variant="outlined"
                      />
                      {validationResult.duplicateCount > 0 && (
                        <Chip
                          size="small"
                          icon={<WarningIcon sx={{ fontSize: '0.9rem !important' }} />}
                          label={`Duplicates: ${validationResult.duplicateCount}`}
                          color="warning"
                          variant="outlined"
                        />
                      )}
                      {validationResult.errorCount > 0 && (
                        <Chip
                          size="small"
                          icon={<ErrorIcon sx={{ fontSize: '0.9rem !important' }} />}
                          label={`Missing/Invalid: ${validationResult.errorCount}`}
                          color="error"
                          variant="outlined"
                        />
                      )}
                    </Stack>
                  ) : null}
                </Box>

                {validationResult?.duplicateCount > 0 && (
                  <Alert severity="warning" sx={{ mb: 1.5 }}>
                    {validationResult.duplicateCount} duplicate record(s) detected (matching Date + Title + Presenter). Existing records will NOT be overwritten — duplicates will be safely skipped.
                  </Alert>
                )}

                {validationResult?.errorCount > 0 && (
                  <Alert severity="error" sx={{ mb: 1.5 }}>
                    {validationResult.errorCount} row(s) have missing or invalid required fields (Date or Title) and will be skipped unless corrected in Excel or remapped above.
                  </Alert>
                )}

                <TableContainer sx={{ maxHeight: 280, border: `1px solid ${BORDER_COLOR}`, borderRadius: 1.5 }}>
                  <Table stickyHeader size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ bgcolor: '#F1F5F9', fontWeight: 700, fontSize: '0.75rem', width: 65 }}>Row</TableCell>
                        <TableCell sx={{ bgcolor: '#F1F5F9', fontWeight: 700, fontSize: '0.75rem', width: 85 }}>S.No.</TableCell>
                        <TableCell sx={{ bgcolor: '#F1F5F9', fontWeight: 700, fontSize: '0.75rem', width: 110 }}>Status</TableCell>
                        <TableCell sx={{ bgcolor: '#F1F5F9', fontWeight: 700, fontSize: '0.75rem', minWidth: 115 }}>Date</TableCell>
                        <TableCell sx={{ bgcolor: '#F1F5F9', fontWeight: 700, fontSize: '0.75rem', minWidth: 160 }}>Presenter / Applicant</TableCell>
                        <TableCell sx={{ bgcolor: '#F1F5F9', fontWeight: 700, fontSize: '0.75rem', minWidth: 145 }}>Proposer Name</TableCell>
                        <TableCell sx={{ bgcolor: '#F1F5F9', fontWeight: 700, fontSize: '0.75rem', minWidth: 130 }}>Department</TableCell>
                        <TableCell sx={{ bgcolor: '#F1F5F9', fontWeight: 700, fontSize: '0.75rem', minWidth: 150 }}>Attended Member</TableCell>
                        <TableCell sx={{ bgcolor: '#F1F5F9', fontWeight: 700, fontSize: '0.75rem', minWidth: 200 }}>Presentation Title</TableCell>
                        <TableCell sx={{ bgcolor: '#F1F5F9', fontWeight: 700, fontSize: '0.75rem', minWidth: 220 }}>Abstract</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {mappedRows.slice(0, 10).map((r) => {
                        const issue = rowStatusMap.get(r.rowNumber);
                        return (
                          <TableRow key={r.rowNumber} hover>
                            <TableCell sx={{ fontSize: '0.78rem', color: '#64748B' }}>{r.rowNumber}</TableCell>
                            <TableCell sx={{ fontSize: '0.78rem', fontWeight: 600 }}>{r.serialNumber || '—'}</TableCell>
                            <TableCell sx={{ fontSize: '0.75rem' }}>
                              {issue ? (
                                <Tooltip title={issue.reason}>
                                  <Chip
                                    size="small"
                                    label={issue.status === 'duplicate' ? 'Duplicate' : 'Invalid'}
                                    color={issue.status === 'duplicate' ? 'warning' : 'error'}
                                    sx={{ height: 20, fontSize: '0.7rem', fontWeight: 600 }}
                                  />
                                </Tooltip>
                              ) : (
                                <Chip
                                  size="small"
                                  label="Valid"
                                  color="success"
                                  variant="outlined"
                                  sx={{ height: 20, fontSize: '0.7rem', fontWeight: 600 }}
                                />
                              )}
                            </TableCell>
                            <TableCell sx={{ fontSize: '0.78rem', whiteSpace: 'nowrap' }}>{r.date || '—'}</TableCell>
                            <TableCell sx={{ fontSize: '0.78rem' }}>{r.presenterName || '—'}</TableCell>
                            <TableCell sx={{ fontSize: '0.78rem' }}>{r.proposerName || '—'}</TableCell>
                            <TableCell sx={{ fontSize: '0.78rem' }}>{r.department || '—'}</TableCell>
                            <TableCell sx={{ fontSize: '0.78rem' }}>{r.attendedMembers || '—'}</TableCell>
                            <TableCell sx={{ fontSize: '0.78rem', fontWeight: 500 }}>{r.presentationTitle || '—'}</TableCell>
                            <TableCell sx={{ fontSize: '0.78rem', maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {r.abstract || '—'}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>
            )}
          </Stack>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2, bgcolor: '#FFFFFF' }}>
        {importSummary ? (
          <Button
            variant="contained"
            onClick={onClose}
            sx={{ bgcolor: BRAND_GREEN, '&:hover': { bgcolor: BRAND_GREEN_DARK }, textTransform: 'none', fontWeight: 600 }}
          >
            Done
          </Button>
        ) : (
          <>
            <Button onClick={onClose} disabled={isImporting} sx={{ color: '#64748B', textTransform: 'none' }}>
              Cancel
            </Button>
            <Button
              variant="contained"
              onClick={handleConfirmImport}
              disabled={
                !selectedFile ||
                !mappedRows.length ||
                missingRequiredMapping ||
                isParsing ||
                isValidating ||
                isImporting ||
                (validationResult && validationResult.validCount === 0)
              }
              startIcon={isImporting ? <CircularProgress size={16} color="inherit" /> : <UploadIcon />}
              sx={{
                bgcolor: BRAND_GREEN,
                '&:hover': { bgcolor: BRAND_GREEN_DARK },
                textTransform: 'none',
                fontWeight: 600,
                px: 3,
              }}
            >
              {isImporting
                ? 'Importing Records...'
                : `Confirm Import${validationResult ? ` (${validationResult.validCount} Valid)` : ''}`}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default BulkImportDialog;

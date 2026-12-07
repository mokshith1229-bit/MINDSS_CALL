import React from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Box, Typography, IconButton, Button, Paper, Stack,
  Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, LinearProgress, Chip
} from '@mui/material';
import {
  Close as CloseIcon,
  BarChart as BarChartIcon,
  FilterAlt as FilterIcon,
  Business as DepartmentIcon,
} from '@mui/icons-material';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as ReTooltip,
  ResponsiveContainer, Cell
} from 'recharts';

const BRAND_GREEN = '#2E7D32';
const BRAND_GREEN_DARK = '#1B5E20';
const BORDER_COLOR = '#E2E8F0';

const BAR_COLORS = [
  '#2E7D32',
  '#388E3C',
  '#43A047',
  '#4CAF50',
  '#66BB6A',
  '#0F766E',
  '#1565C0',
  '#0284C7',
];

const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload || !payload.length) return null;
  const data = payload[0].payload;
  return (
    <Paper
      elevation={3}
      sx={{
        p: 1.5,
        border: `1px solid ${BORDER_COLOR}`,
        borderRadius: 1.5,
        bgcolor: '#FFFFFF',
      }}
    >
      <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1E293B', mb: 0.5 }}>
        {data.department}
      </Typography>
      <Typography variant="caption" sx={{ display: 'block', color: BRAND_GREEN, fontWeight: 700 }}>
        Presentations: {data.count} ({data.percentage}%)
      </Typography>
      <Typography variant="caption" sx={{ display: 'block', color: '#475569' }}>
        Unique Presenters: {data.uniquePresenters}
      </Typography>
      <Typography variant="caption" sx={{ display: 'block', color: '#475569' }}>
        PDF Attachments: {data.pdfCount}
      </Typography>
    </Paper>
  );
};

const DepartmentAnalyticsDialog = ({
  open,
  onClose,
  departmentBreakdown = [],
  totalPresentations = 0,
  onSelectDepartment,
}) => {
  const topDept = departmentBreakdown[0];
  const totalPdfCount = departmentBreakdown.reduce((sum, d) => sum + (d.pdfCount || 0), 0);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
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
            <BarChartIcon />
          </Box>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700, color: '#1E293B', lineHeight: 1.2 }}>
              Department-Wise MINDS Records Analysis
            </Typography>
            <Typography variant="caption" sx={{ color: '#64748B' }}>
              Distribution of presentations, presenters, and PDF attachments across departments
            </Typography>
          </Box>
        </Box>
        <IconButton size="small" onClick={onClose}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers sx={{ py: 2.5, bgcolor: '#F8FAFC' }}>
        {departmentBreakdown.length === 0 ? (
          <Box sx={{ py: 6, textAlign: 'center' }}>
            <DepartmentIcon sx={{ fontSize: 42, color: '#CBD5E1', mb: 1 }} />
            <Typography variant="subtitle1" sx={{ fontWeight: 600, color: '#475569' }}>
              No Department Data Available Yet
            </Typography>
            <Typography variant="body2" sx={{ color: '#94A3B8' }}>
              Import or add MINDS records with department values to view department analytics.
            </Typography>
          </Box>
        ) : (
          <Stack spacing={2.5}>
            {/* Summary Metrics */}
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(4, 1fr)' },
                gap: 1.5,
              }}
            >
              <Paper elevation={0} sx={{ p: 1.75, borderRadius: 1.5, border: `1px solid ${BORDER_COLOR}` }}>
                <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 600, textTransform: 'uppercase' }}>
                  Departments
                </Typography>
                <Typography variant="h5" sx={{ fontWeight: 700, color: '#1E293B', mt: 0.25 }}>
                  {departmentBreakdown.length}
                </Typography>
              </Paper>

              <Paper elevation={0} sx={{ p: 1.75, borderRadius: 1.5, border: `1px solid ${BORDER_COLOR}` }}>
                <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 600, textTransform: 'uppercase' }}>
                  Total Records
                </Typography>
                <Typography variant="h5" sx={{ fontWeight: 700, color: BRAND_GREEN, mt: 0.25 }}>
                  {totalPresentations}
                </Typography>
              </Paper>

              <Paper elevation={0} sx={{ p: 1.75, borderRadius: 1.5, border: `1px solid ${BORDER_COLOR}` }}>
                <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 600, textTransform: 'uppercase' }}>
                  Top Department
                </Typography>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#1E293B', mt: 0.5 }} noWrap title={topDept?.department}>
                  {topDept?.department || '—'}
                </Typography>
              </Paper>

              <Paper elevation={0} sx={{ p: 1.75, borderRadius: 1.5, border: `1px solid ${BORDER_COLOR}` }}>
                <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 600, textTransform: 'uppercase' }}>
                  PDFs Attached
                </Typography>
                <Typography variant="h5" sx={{ fontWeight: 700, color: '#0F766E', mt: 0.25 }}>
                  {totalPdfCount}
                </Typography>
              </Paper>
            </Box>

            {/* Interactive Bar Chart */}
            <Paper elevation={0} sx={{ p: 2.5, borderRadius: 2, border: `1px solid ${BORDER_COLOR}`, bgcolor: '#FFFFFF' }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1E293B', mb: 0.5 }}>
                Presentations by Department
              </Typography>
              <Typography variant="caption" sx={{ color: '#64748B', display: 'block', mb: 2 }}>
                Click any bar or use the table below to filter MINDS Records by department
              </Typography>
              <Box sx={{ width: '100%', height: 280 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={departmentBreakdown}
                    margin={{ top: 10, right: 16, left: -10, bottom: 32 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="department"
                      tick={{ fontSize: 11, fill: '#475569' }}
                      angle={departmentBreakdown.length > 5 ? -20 : 0}
                      textAnchor={departmentBreakdown.length > 5 ? 'end' : 'middle'}
                      interval={0}
                      height={50}
                    />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <ReTooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(46, 125, 50, 0.06)' }} />
                    <Bar
                      dataKey="count"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={48}
                      onClick={(data) => {
                        if (data?.department && onSelectDepartment) {
                          onSelectDepartment(data.department);
                        }
                      }}
                      style={{ cursor: 'pointer' }}
                    >
                      {departmentBreakdown.map((entry, idx) => (
                        <Cell key={entry.department} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </Paper>

            {/* Detailed Table */}
            <TableContainer component={Paper} elevation={0} sx={{ borderRadius: 2, border: `1px solid ${BORDER_COLOR}`, bgcolor: '#FFFFFF' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ bgcolor: '#F1F5F9', fontWeight: 700, fontSize: '0.75rem' }}>Department</TableCell>
                    <TableCell align="right" sx={{ bgcolor: '#F1F5F9', fontWeight: 700, fontSize: '0.75rem' }}>Presentations</TableCell>
                    <TableCell sx={{ bgcolor: '#F1F5F9', fontWeight: 700, fontSize: '0.75rem', width: 190 }}>Share</TableCell>
                    <TableCell align="right" sx={{ bgcolor: '#F1F5F9', fontWeight: 700, fontSize: '0.75rem' }}>Presenters</TableCell>
                    <TableCell align="right" sx={{ bgcolor: '#F1F5F9', fontWeight: 700, fontSize: '0.75rem' }}>PDFs</TableCell>
                    <TableCell align="right" sx={{ bgcolor: '#F1F5F9', fontWeight: 700, fontSize: '0.75rem' }}>Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {departmentBreakdown.map((row, idx) => (
                    <TableRow key={row.department} hover>
                      <TableCell sx={{ fontSize: '0.82rem', fontWeight: 600, color: '#1E293B' }}>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Box
                            sx={{
                              width: 10,
                              height: 10,
                              borderRadius: '50%',
                              bgcolor: BAR_COLORS[idx % BAR_COLORS.length],
                              flexShrink: 0,
                            }}
                          />
                          <span>{row.department}</span>
                        </Stack>
                      </TableCell>
                      <TableCell align="right" sx={{ fontSize: '0.82rem', fontWeight: 700 }}>
                        {row.count}
                      </TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <LinearProgress
                            variant="determinate"
                            value={row.percentage}
                            sx={{
                              flex: 1,
                              height: 7,
                              borderRadius: 4,
                              bgcolor: '#E2E8F0',
                              '& .MuiLinearProgress-bar': {
                                bgcolor: BAR_COLORS[idx % BAR_COLORS.length],
                                borderRadius: 4,
                              },
                            }}
                          />
                          <Typography variant="caption" sx={{ fontWeight: 600, color: '#475569', minWidth: 38 }}>
                            {row.percentage}%
                          </Typography>
                        </Stack>
                      </TableCell>
                      <TableCell align="right" sx={{ fontSize: '0.82rem', color: '#475569' }}>
                        {row.uniquePresenters}
                      </TableCell>
                      <TableCell align="right">
                        <Chip
                          size="small"
                          label={row.pdfCount}
                          sx={{ height: 20, fontSize: '0.72rem', fontWeight: 600, bgcolor: '#F1F5F9' }}
                        />
                      </TableCell>
                      <TableCell align="right">
                        <Button
                          size="small"
                          startIcon={<FilterIcon sx={{ fontSize: '0.9rem !important' }} />}
                          onClick={() => onSelectDepartment && onSelectDepartment(row.department)}
                          sx={{
                            textTransform: 'none',
                            fontWeight: 600,
                            fontSize: '0.75rem',
                            color: BRAND_GREEN,
                          }}
                        >
                          Filter
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Stack>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 1.5, bgcolor: '#FFFFFF' }}>
        <Button onClick={onClose} sx={{ textTransform: 'none', color: '#475569', fontWeight: 600 }}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default DepartmentAnalyticsDialog;

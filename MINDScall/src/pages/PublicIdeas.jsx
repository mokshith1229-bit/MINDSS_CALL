import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Box, Container, Typography, Button, Paper, TextField, InputAdornment,
  Chip, FormControl, InputLabel, Select, MenuItem, Skeleton, Stack,
  Divider, Snackbar, Alert, CircularProgress
} from '@mui/material';
import {
  Search as SearchIcon,
  ArrowForward as ArrowRightIcon,
  LightbulbOutlined as IdeasIcon,
  ScienceOutlined as ProjectsIcon,
  CoPresent as PresentationsIcon,
  Download as DownloadIcon,
  Visibility as ViewIcon,
  PictureAsPdf as PdfIcon,
  AttachFile as AttachIcon,
  Clear as ClearIcon,
} from '@mui/icons-material';
import axios from 'axios';
import highwayHeroImg from '../assets/highway-hero.jpg';
import PublicHeader from '../components/PublicPortal/PublicHeader';
import PublicFooter from '../components/PublicPortal/PublicFooter';
import ProjectDetailView from '../components/PublicPortal/ProjectDetailView';
import { IdeaDetailDialog, PresentationDetailDialog } from '../components/PublicPortal/PublicDetailDialogs';
import {
  API_BASE,
  PORTAL_COLORS,
  formatPublicDate,
  openPublicSecureFile,
} from '../components/PublicPortal/PublicPortalTheme';

const VALID_TABS = ['overview', 'ideas', 'projects', 'presentations'];

const SectionHeader = ({ eyebrow, title, description, actionLabel, onAction }) => (
  <Box
    sx={{
      mb: 3.5,
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      gap: 2,
    }}
  >
    <Box sx={{ maxWidth: 680 }}>
      {eyebrow && (
        <Typography
          sx={{
            fontSize: '0.72rem',
            fontWeight: 700,
            color: PORTAL_COLORS.green,
            textTransform: 'uppercase',
            letterSpacing: '0.09em',
            mb: 0.75,
          }}
        >
          {eyebrow}
        </Typography>
      )}
      <Typography
        variant="h4"
        sx={{
          fontWeight: 700,
          color: PORTAL_COLORS.textPrimary,
          fontSize: { xs: '1.45rem', md: '1.85rem' },
          letterSpacing: '-0.015em',
          mb: 0.75,
        }}
      >
        {title}
      </Typography>
      {description && (
        <Typography sx={{ fontSize: '0.93rem', color: PORTAL_COLORS.textSecondary, lineHeight: 1.6 }}>
          {description}
        </Typography>
      )}
    </Box>

    {actionLabel && onAction && (
      <Button
        variant="outlined"
        endIcon={<ArrowRightIcon sx={{ fontSize: '16px !important' }} />}
        onClick={onAction}
        sx={{
          textTransform: 'none',
          fontWeight: 600,
          fontSize: '0.86rem',
          color: PORTAL_COLORS.green,
          borderColor: PORTAL_COLORS.green,
          borderRadius: '6px',
          px: 2.25,
          py: 0.85,
          bgcolor: PORTAL_COLORS.white,
          '&:hover': {
            bgcolor: PORTAL_COLORS.softGreenTint,
            borderColor: PORTAL_COLORS.deepGreen,
            color: PORTAL_COLORS.deepGreen,
          },
        }}
      >
        {actionLabel}
      </Button>
    )}
  </Box>
);

const CardsSkeletonGrid = ({ count = 3, cols = 3 }) => (
  <Box
    sx={{
      display: 'grid',
      gridTemplateColumns: { xs: '1fr', md: `repeat(${cols}, 1fr)` },
      gap: 2.5,
    }}
  >
    {Array.from({ length: count }).map((_, idx) => (
      <Paper
        key={idx}
        elevation={0}
        sx={{ p: 3, borderRadius: '8px', border: `1px solid ${PORTAL_COLORS.border}`, bgcolor: PORTAL_COLORS.white }}
      >
        <Skeleton width="35%" height={22} sx={{ mb: 1.5 }} />
        <Skeleton width="88%" height={28} sx={{ mb: 1 }} />
        <Skeleton width="100%" height={18} />
        <Skeleton width="92%" height={18} />
        <Skeleton width="60%" height={18} sx={{ mb: 2 }} />
        <Skeleton width="40%" height={32} />
      </Paper>
    ))}
  </Box>
);

const EmptySectionState = ({ title, message, onReset, resetLabel }) => (
  <Paper
    elevation={0}
    sx={{
      p: { xs: 4, md: 6 },
      textAlign: 'center',
      borderRadius: '8px',
      border: `1px solid ${PORTAL_COLORS.border}`,
      bgcolor: PORTAL_COLORS.white,
    }}
  >
    <Typography variant="h6" sx={{ fontWeight: 700, color: PORTAL_COLORS.textPrimary, mb: 0.75 }}>
      {title}
    </Typography>
    <Typography sx={{ fontSize: '0.9rem', color: PORTAL_COLORS.textSecondary, maxWidth: 480, mx: 'auto', mb: onReset ? 2.5 : 0 }}>
      {message}
    </Typography>
    {onReset && (
      <Button
        variant="outlined"
        size="small"
        onClick={onReset}
        sx={{
          textTransform: 'none',
          fontWeight: 600,
          color: PORTAL_COLORS.green,
          borderColor: PORTAL_COLORS.green,
        }}
      >
        {resetLabel || 'Clear Filters'}
      </Button>
    )}
  </Paper>
);

const IdeaCard = ({ idea, onView }) => (
  <Paper
    elevation={0}
    sx={{
      bgcolor: PORTAL_COLORS.white,
      border: `1px solid ${PORTAL_COLORS.border}`,
      borderRadius: '8px',
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
      '&:hover': {
        borderColor: PORTAL_COLORS.green,
        boxShadow: '0 6px 20px rgba(16, 75, 52, 0.08)',
      },
    }}
  >
    {idea.coverImage && (
      <Box
        component="img"
        src={idea.coverImage}
        alt={idea.title}
        sx={{
          width: '100%',
          height: 164,
          objectFit: 'cover',
          display: 'block',
          borderBottom: `1px solid ${PORTAL_COLORS.border}`,
        }}
      />
    )}

    <Box sx={{ p: 3, flex: 1, display: 'flex', flexDirection: 'column' }}>
      <Stack direction="row" flexWrap="wrap" gap={0.75} alignItems="center" sx={{ mb: 1.5 }}>
        <Chip
          label={idea.category}
          size="small"
          sx={{
            bgcolor: PORTAL_COLORS.softGreenTint,
            color: PORTAL_COLORS.deepGreen,
            fontWeight: 700,
            fontSize: '0.72rem',
            borderRadius: '4px',
            height: 22,
          }}
        />
        {idea.department && idea.department !== idea.category && (
          <Chip
            label={idea.department}
            size="small"
            variant="outlined"
            sx={{
              borderColor: PORTAL_COLORS.border,
              color: PORTAL_COLORS.textSecondary,
              fontWeight: 500,
              fontSize: '0.72rem',
              borderRadius: '4px',
              height: 22,
            }}
          />
        )}
      </Stack>

      <Typography
        variant="h6"
        sx={{
          fontWeight: 700,
          color: PORTAL_COLORS.textPrimary,
          fontSize: '1.04rem',
          lineHeight: 1.38,
          mb: 1,
        }}
      >
        {idea.title}
      </Typography>

      <Typography
        sx={{
          fontSize: '0.86rem',
          color: PORTAL_COLORS.textSecondary,
          lineHeight: 1.6,
          display: '-webkit-box',
          WebkitLineClamp: 3,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
          mb: 2.5,
          flex: 1,
        }}
      >
        {idea.abstract || idea.description || 'Innovation concept evaluated by Cube Highways Innovation Centre.'}
      </Typography>

      <Divider sx={{ borderColor: PORTAL_COLORS.border, mb: 1.75 }} />

      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Typography sx={{ fontSize: '0.76rem', color: PORTAL_COLORS.textSecondary, fontWeight: 500 }}>
          {formatPublicDate(idea.submissionDate)}
        </Typography>
        <Button
          size="small"
          endIcon={<ArrowRightIcon sx={{ fontSize: '15px !important' }} />}
          onClick={() => onView(idea)}
          sx={{
            textTransform: 'none',
            fontWeight: 700,
            fontSize: '0.8rem',
            color: PORTAL_COLORS.green,
            p: 0,
            minWidth: 'auto',
            '&:hover': { bgcolor: 'transparent', color: PORTAL_COLORS.deepGreen },
          }}
        >
          View Details
        </Button>
      </Box>
    </Box>
  </Paper>
);

const ProjectCard = ({ project, onViewProject }) => (
  <Paper
    elevation={0}
    sx={{
      bgcolor: PORTAL_COLORS.white,
      border: `1px solid ${PORTAL_COLORS.border}`,
      borderTop: `3px solid ${PORTAL_COLORS.green}`,
      borderRadius: '8px',
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
      '&:hover': {
        borderColor: PORTAL_COLORS.green,
        boxShadow: '0 8px 24px rgba(16, 75, 52, 0.09)',
      },
    }}
  >
    {project.coverImage && (
      <Box
        component="img"
        src={project.coverImage}
        alt={project.title}
        sx={{
          width: '100%',
          height: 175,
          objectFit: 'cover',
          display: 'block',
          borderBottom: `1px solid ${PORTAL_COLORS.border}`,
        }}
      />
    )}

    <Box sx={{ p: 3, flex: 1, display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 1.5 }}>
        <Chip
          label={project.department}
          size="small"
          sx={{
            bgcolor: PORTAL_COLORS.lightBg,
            color: PORTAL_COLORS.deepGreen,
            border: `1px solid ${PORTAL_COLORS.border}`,
            fontWeight: 600,
            fontSize: '0.73rem',
            borderRadius: '4px',
            height: 23,
          }}
        />
        <Chip
          label={project.publicStatus}
          size="small"
          sx={{
            bgcolor: PORTAL_COLORS.softGreenTint,
            color: PORTAL_COLORS.deepGreen,
            fontWeight: 700,
            fontSize: '0.73rem',
            borderRadius: '4px',
            height: 23,
          }}
        />
      </Box>

      <Typography
        variant="h6"
        sx={{
          fontWeight: 700,
          color: PORTAL_COLORS.textPrimary,
          fontSize: '1.1rem',
          lineHeight: 1.38,
          mb: 1.25,
        }}
      >
        {project.title}
      </Typography>

      <Typography
        sx={{
          fontSize: '0.88rem',
          color: PORTAL_COLORS.textSecondary,
          lineHeight: 1.62,
          display: '-webkit-box',
          WebkitLineClamp: 3,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
          mb: 2,
          flex: 1,
        }}
      >
        {project.abstract || 'Applied highway engineering R&D initiative led by Cube Highways Innovation Centre.'}
      </Typography>

      {/* Benefits preview */}
      {(project.expectedBenefits || project.actualBenefits) && (
        <Box
          sx={{
            p: 1.75,
            mb: 2,
            bgcolor: PORTAL_COLORS.lightBg,
            border: `1px solid ${PORTAL_COLORS.border}`,
            borderRadius: '6px',
          }}
        >
          {project.expectedBenefits && (
            <Box sx={{ mb: project.actualBenefits ? 1 : 0 }}>
              <Typography sx={{ fontSize: '0.7rem', fontWeight: 700, color: PORTAL_COLORS.green, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Expected Benefits
              </Typography>
              <Typography
                sx={{
                  fontSize: '0.82rem',
                  color: PORTAL_COLORS.textPrimary,
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }}
              >
                {project.expectedBenefits}
              </Typography>
            </Box>
          )}
          {project.actualBenefits && (
            <Box>
              <Typography sx={{ fontSize: '0.7rem', fontWeight: 700, color: PORTAL_COLORS.deepGreen, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Actual Benefits
              </Typography>
              <Typography
                sx={{
                  fontSize: '0.82rem',
                  color: PORTAL_COLORS.textPrimary,
                  fontWeight: 500,
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }}
              >
                {project.actualBenefits}
              </Typography>
            </Box>
          )}
        </Box>
      )}

      <Divider sx={{ borderColor: PORTAL_COLORS.border, mb: 1.75 }} />

      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
        <Stack direction="row" spacing={1.5} alignItems="center">
          {project.owner && (
            <Typography sx={{ fontSize: '0.76rem', color: PORTAL_COLORS.textSecondary }}>
              Lead: <strong style={{ color: PORTAL_COLORS.textPrimary }}>{project.owner}</strong>
            </Typography>
          )}
          {project.approvedDocuments?.length > 0 && (
            <Stack direction="row" spacing={0.4} alignItems="center" sx={{ color: PORTAL_COLORS.textSecondary }}>
              <AttachIcon sx={{ fontSize: 14 }} />
              <Typography sx={{ fontSize: '0.75rem', fontWeight: 600 }}>
                {project.approvedDocuments.length}
              </Typography>
            </Stack>
          )}
        </Stack>

        <Button
          variant="contained"
          size="small"
          endIcon={<ArrowRightIcon sx={{ fontSize: '15px !important' }} />}
          onClick={() => onViewProject(project)}
          sx={{
            textTransform: 'none',
            fontWeight: 600,
            fontSize: '0.8rem',
            bgcolor: PORTAL_COLORS.green,
            '&:hover': { bgcolor: PORTAL_COLORS.deepGreen },
            borderRadius: '6px',
            boxShadow: 'none',
            px: 2,
          }}
        >
          View Project
        </Button>
      </Box>
    </Box>
  </Paper>
);

const PresentationCard = ({ presentation, onView, onDownloadPdf, busyId }) => (
  <Paper
    elevation={0}
    sx={{
      p: 3,
      bgcolor: PORTAL_COLORS.white,
      border: `1px solid ${PORTAL_COLORS.border}`,
      borderRadius: '8px',
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
      '&:hover': {
        borderColor: PORTAL_COLORS.green,
        boxShadow: '0 6px 20px rgba(16, 75, 52, 0.08)',
      },
    }}
  >
    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 1.5 }}>
      <Chip
        label={presentation.department || 'Innovation Centre'}
        size="small"
        sx={{
          bgcolor: PORTAL_COLORS.softGreenTint,
          color: PORTAL_COLORS.deepGreen,
          fontWeight: 700,
          fontSize: '0.72rem',
          borderRadius: '4px',
          height: 22,
        }}
      />
      <Typography sx={{ fontSize: '0.76rem', color: PORTAL_COLORS.textSecondary, fontWeight: 600 }}>
        {formatPublicDate(presentation.date)}
      </Typography>
    </Box>

    <Typography
      variant="h6"
      sx={{
        fontWeight: 700,
        color: PORTAL_COLORS.textPrimary,
        fontSize: '1.02rem',
        lineHeight: 1.38,
        mb: 1.25,
      }}
    >
      {presentation.presentationTitle}
    </Typography>

    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: 1.25,
        p: 1.5,
        mb: 1.75,
        bgcolor: PORTAL_COLORS.lightBg,
        border: `1px solid ${PORTAL_COLORS.border}`,
        borderRadius: '6px',
      }}
    >
      <Box>
        <Typography sx={{ fontSize: '0.68rem', color: PORTAL_COLORS.textSecondary, fontWeight: 600, textTransform: 'uppercase' }}>
          Presenter
        </Typography>
        <Typography sx={{ fontSize: '0.82rem', color: PORTAL_COLORS.textPrimary, fontWeight: 600 }} noWrap>
          {presentation.presenterName || '—'}
        </Typography>
      </Box>
      <Box>
        <Typography sx={{ fontSize: '0.68rem', color: PORTAL_COLORS.textSecondary, fontWeight: 600, textTransform: 'uppercase' }}>
          Proposer
        </Typography>
        <Typography sx={{ fontSize: '0.82rem', color: PORTAL_COLORS.textPrimary, fontWeight: 600 }} noWrap>
          {presentation.proposerName || '—'}
        </Typography>
      </Box>
    </Box>

    <Typography
      sx={{
        fontSize: '0.85rem',
        color: PORTAL_COLORS.textSecondary,
        lineHeight: 1.6,
        display: '-webkit-box',
        WebkitLineClamp: 3,
        WebkitBoxOrient: 'vertical',
        overflow: 'hidden',
        mb: 2,
        flex: 1,
      }}
    >
      {presentation.abstract || 'Technical knowledge-sharing presentation record.'}
    </Typography>

    <Divider sx={{ borderColor: PORTAL_COLORS.border, mb: 1.75 }} />

    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
      <Stack direction="row" spacing={0.6} alignItems="center">
        <PdfIcon sx={{ fontSize: 16, color: presentation.hasApprovedPdf ? PORTAL_COLORS.green : PORTAL_COLORS.textSecondary }} />
        <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: presentation.hasApprovedPdf ? PORTAL_COLORS.deepGreen : PORTAL_COLORS.textSecondary }}>
          {presentation.hasApprovedPdf ? 'PDF Available' : 'No Public PDF'}
        </Typography>
      </Stack>

      <Stack direction="row" spacing={1}>
        <Button
          size="small"
          variant="outlined"
          startIcon={<ViewIcon sx={{ fontSize: '14px !important' }} />}
          onClick={() => onView(presentation)}
          sx={{
            textTransform: 'none',
            fontWeight: 600,
            fontSize: '0.76rem',
            color: PORTAL_COLORS.deepGreen,
            borderColor: PORTAL_COLORS.border,
            borderRadius: '6px',
            '&:hover': { borderColor: PORTAL_COLORS.green, bgcolor: PORTAL_COLORS.softGreenTint },
          }}
        >
          View Presentation
        </Button>

        {presentation.hasApprovedPdf && (
          <Button
            size="small"
            variant="contained"
            startIcon={busyId === presentation.id ? <CircularProgress size={13} color="inherit" /> : <DownloadIcon sx={{ fontSize: '14px !important' }} />}
            disabled={busyId === presentation.id}
            onClick={() => onDownloadPdf(presentation)}
            sx={{
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '0.76rem',
              bgcolor: PORTAL_COLORS.green,
              '&:hover': { bgcolor: PORTAL_COLORS.deepGreen },
              borderRadius: '6px',
              boxShadow: 'none',
            }}
          >
            Download PDF
          </Button>
        )}
      </Stack>
    </Box>
  </Paper>
);

const PublicIdeas = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTab = searchParams.get('tab');
  const activeTab = VALID_TABS.includes(urlTab) ? urlTab : 'overview';
  const urlProjectId = searchParams.get('project');

  // Overview state
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewData, setOverviewData] = useState({
    counts: { publishedIdeas: 0, publishedProjects: 0, publishedPresentations: 0, departmentsCount: 0 },
    latestIdeas: [],
    featuredProjects: [],
    recentPresentations: [],
  });

  // Ideas view state
  const [ideasLoading, setIdeasLoading] = useState(false);
  const [ideas, setIdeas] = useState([]);
  const [ideaCategories, setIdeaCategories] = useState([]);
  const [ideaTypes, setIdeaTypes] = useState([]);
  const [ideaSearch, setIdeaSearch] = useState('');
  const [ideaCategory, setIdeaCategory] = useState('All');
  const [ideaType, setIdeaType] = useState('All');

  // Projects view state
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [projects, setProjects] = useState([]);
  const [projectDepartments, setProjectDepartments] = useState([]);
  const [projectStatuses, setProjectStatuses] = useState([]);
  const [projectSearch, setProjectSearch] = useState('');
  const [projectDept, setProjectDept] = useState('All');
  const [projectStatus, setProjectStatus] = useState('All');
  const [selectedProject, setSelectedProject] = useState(null);
  const [projectDetailLoading, setProjectDetailLoading] = useState(false);

  // Presentations view state
  const [presentationsLoading, setPresentationsLoading] = useState(false);
  const [presentations, setPresentations] = useState([]);
  const [presDepartments, setPresDepartments] = useState([]);
  const [presSearch, setPresSearch] = useState('');
  const [presDept, setPresDept] = useState('All');
  const [pdfBusyId, setPdfBusyId] = useState(null);

  // Modals & notifications
  const [activeIdea, setActiveIdea] = useState(null);
  const [activePresentation, setActivePresentation] = useState(null);
  const [toast, setToast] = useState({ open: false, message: '', severity: 'success' });

  const showToast = (message, severity = 'success') => {
    setToast({ open: true, message, severity });
  };

  const navigateTab = (tab) => {
    setSelectedProject(null);
    if (tab === 'overview') {
      setSearchParams({});
    } else {
      setSearchParams({ tab });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openProjectDetail = (project) => {
    setSelectedProject(project);
    setSearchParams({ tab: 'projects', project: project.id });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Load overview data
  const fetchOverview = useCallback(async () => {
    try {
      setOverviewLoading(true);
      const res = await axios.get(`${API_BASE}/public/portal/overview`);
      if (res.data?.success && res.data.data) {
        setOverviewData(res.data.data);
      }
    } catch (err) {
      console.error('Failed to fetch portal overview:', err);
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  // Load ideas list
  const fetchIdeas = useCallback(async (overrides = {}) => {
    try {
      setIdeasLoading(true);
      const cat = overrides.category ?? ideaCategory;
      const typ = overrides.innovationType ?? ideaType;
      const q = overrides.search ?? ideaSearch;
      const params = {};
      if (cat !== 'All') params.category = cat;
      if (typ !== 'All') params.innovationType = typ;
      if (q.trim()) params.search = q.trim();
      const res = await axios.get(`${API_BASE}/public/ideas`, { params });
      if (res.data?.success) {
        setIdeas(res.data.data.ideas || []);
        if (res.data.data.categories) setIdeaCategories(res.data.data.categories);
        if (res.data.data.innovationTypes) setIdeaTypes(res.data.data.innovationTypes);
      }
    } catch (err) {
      console.error('Failed to load ideas:', err);
    } finally {
      setIdeasLoading(false);
    }
  }, [ideaCategory, ideaType, ideaSearch]);

  // Load R&D projects list
  const fetchProjects = useCallback(async (overrides = {}) => {
    try {
      setProjectsLoading(true);
      const dept = overrides.department ?? projectDept;
      const st = overrides.status ?? projectStatus;
      const q = overrides.search ?? projectSearch;
      const params = {};
      if (dept !== 'All') params.department = dept;
      if (st !== 'All') params.status = st;
      if (q.trim()) params.search = q.trim();
      const res = await axios.get(`${API_BASE}/public/portal/projects`, { params });
      if (res.data?.success) {
        setProjects(res.data.data.projects || []);
        if (res.data.data.departments) setProjectDepartments(res.data.data.departments);
        if (res.data.data.statuses) setProjectStatuses(res.data.data.statuses);
      }
    } catch (err) {
      console.error('Failed to load projects:', err);
    } finally {
      setProjectsLoading(false);
    }
  }, [projectDept, projectStatus, projectSearch]);

  // Load MINDS presentations list
  const fetchPresentations = useCallback(async (overrides = {}) => {
    try {
      setPresentationsLoading(true);
      const dept = overrides.department ?? presDept;
      const q = overrides.search ?? presSearch;
      const params = {};
      if (dept !== 'All') params.department = dept;
      if (q.trim()) params.search = q.trim();
      const res = await axios.get(`${API_BASE}/public/portal/presentations`, { params });
      if (res.data?.success) {
        setPresentations(res.data.data.presentations || []);
        if (res.data.data.departments) setPresDepartments(res.data.data.departments);
      }
    } catch (err) {
      console.error('Failed to load presentations:', err);
    } finally {
      setPresentationsLoading(false);
    }
  }, [presDept, presSearch]);

  // Initial / return-to-overview load
  useEffect(() => {
    if (activeTab === 'overview' && !urlProjectId) {
      fetchOverview();
    }
  }, [activeTab, urlProjectId, fetchOverview]);

  // Load active tab data when switching tabs or filters
  useEffect(() => {
    if (activeTab === 'ideas') fetchIdeas();
  }, [activeTab, ideaCategory, ideaType]);

  useEffect(() => {
    if (activeTab === 'projects' && !urlProjectId) fetchProjects();
  }, [activeTab, urlProjectId, projectDept, projectStatus]);

  useEffect(() => {
    if (activeTab === 'presentations') fetchPresentations();
  }, [activeTab, presDept]);

  // Deep-link project detail support (?project=<id>)
  useEffect(() => {
    if (!urlProjectId) {
      setSelectedProject(null);
      return;
    }
    if (selectedProject?.id === urlProjectId) return;

    let cancelled = false;
    setProjectDetailLoading(true);
    axios
      .get(`${API_BASE}/public/portal/projects/${urlProjectId}`)
      .then((res) => {
        if (!cancelled && res.data?.success) {
          setSelectedProject(res.data.data.project);
        }
      })
      .catch(() => {
        if (!cancelled) {
          showToast('Published R&D project could not be loaded.', 'error');
          setSearchParams({ tab: 'projects' });
        }
      })
      .finally(() => {
        if (!cancelled) setProjectDetailLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [urlProjectId]);

  const handleDownloadPresentationPdf = async (pres) => {
    try {
      setPdfBusyId(pres.id);
      await openPublicSecureFile(
        `/public/portal/presentations/${pres.id}/pdf`,
        pres.pdfFileName || 'presentation.pdf',
        'download'
      );
    } catch (err) {
      showToast(err.response?.data?.message || err.message || 'Unable to download PDF document.', 'error');
    } finally {
      setPdfBusyId(null);
    }
  };

  const handleCopyPortalLink = () => {
    if (typeof window !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      showToast('Public portal link copied to clipboard.');
    }
  };

  const { counts } = overviewData;

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: PORTAL_COLORS.lightBg,
        color: PORTAL_COLORS.textPrimary,
      }}
    >
      {/* 1. CORPORATE STICKY HEADER */}
      <PublicHeader activeTab={activeTab} onNavigate={navigateTab} />

      {/* PROJECT DETAIL FULL VIEW */}
      {urlProjectId ? (
        projectDetailLoading ? (
          <Container maxWidth="lg" sx={{ py: 8 }}>
            <Skeleton height={180} sx={{ borderRadius: '8px', mb: 3 }} />
            <Skeleton height={320} sx={{ borderRadius: '8px' }} />
          </Container>
        ) : (
          <ProjectDetailView
            project={selectedProject}
            onBack={() => navigateTab('projects')}
            onNavigateTab={navigateTab}
            onError={(msg) => showToast(msg, 'error')}
          />
        )
      ) : activeTab === 'overview' ? (
        /* HOMEPAGE OVERVIEW (Sections 2 -> 6 in exact order) */
        <>
          {/* 2. HIGHWAY ENGINEERING HERO */}
          <Box
            sx={{
              position: 'relative',
              bgcolor: PORTAL_COLORS.deepGreen,
              color: PORTAL_COLORS.white,
              overflow: 'hidden',
              borderBottom: `1px solid ${PORTAL_COLORS.deepGreen}`,
            }}
          >
            <Box
              component="img"
              src={highwayHeroImg}
              alt="Modern Cube Highways expressway and elevated viaduct infrastructure"
              sx={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                objectPosition: 'center 58%',
              }}
            />
            <Box
              sx={{
                position: 'absolute',
                inset: 0,
                background:
                  'linear-gradient(100deg, rgba(16, 75, 52, 0.94) 0%, rgba(16, 75, 52, 0.84) 55%, rgba(23, 107, 69, 0.68) 100%)',
              }}
            />

            <Container maxWidth="lg" sx={{ position: 'relative', zIndex: 1, pt: { xs: 7, md: 10 }, pb: { xs: 6, md: 8 } }}>
              <Box sx={{ maxWidth: 740 }}>
                <Typography
                  sx={{
                    fontSize: { xs: '0.76rem', sm: '0.84rem' },
                    fontWeight: 700,
                    letterSpacing: '0.11em',
                    textTransform: 'uppercase',
                    color: '#CDE5D6',
                    mb: 1.5,
                  }}
                >
                  Research. Innovation. Infrastructure Excellence.
                </Typography>

                <Typography
                  variant="h1"
                  sx={{
                    fontWeight: 800,
                    fontSize: { xs: '2.15rem', sm: '2.9rem', md: '3.35rem' },
                    lineHeight: 1.12,
                    letterSpacing: '-0.025em',
                    color: PORTAL_COLORS.white,
                    mb: 2.25,
                  }}
                >
                  Engineering the Future of Highways
                </Typography>

                <Typography
                  sx={{
                    fontSize: { xs: '1rem', md: '1.12rem' },
                    lineHeight: 1.68,
                    color: 'rgba(255, 255, 255, 0.90)',
                    maxWidth: 640,
                    mb: 4,
                  }}
                >
                  Discover the ideas, research initiatives and technical innovations shaping the future of highway infrastructure across Cube Highways.
                </Typography>

                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.75}>
                  <Button
                    variant="contained"
                    size="large"
                    endIcon={<ArrowRightIcon />}
                    onClick={() => navigateTab('projects')}
                    sx={{
                      bgcolor: PORTAL_COLORS.white,
                      color: PORTAL_COLORS.deepGreen,
                      fontWeight: 700,
                      fontSize: '0.92rem',
                      textTransform: 'none',
                      borderRadius: '6px',
                      px: 3,
                      py: 1.3,
                      boxShadow: 'none',
                      '&:hover': { bgcolor: '#EAF3ED' },
                    }}
                  >
                    Explore R&amp;D Projects
                  </Button>
                  <Button
                    variant="outlined"
                    size="large"
                    onClick={() => navigateTab('ideas')}
                    sx={{
                      borderColor: 'rgba(255,255,255,0.55)',
                      color: PORTAL_COLORS.white,
                      fontWeight: 600,
                      fontSize: '0.92rem',
                      textTransform: 'none',
                      borderRadius: '6px',
                      px: 3,
                      py: 1.3,
                      '&:hover': {
                        borderColor: PORTAL_COLORS.white,
                        bgcolor: 'rgba(255,255,255,0.10)',
                      },
                    }}
                  >
                    Browse Published Ideas
                  </Button>
                </Stack>
              </Box>

              {/* Restrained Corporate Statistics Strip (Real DB Aggregate Counts Only) */}
              <Box
                sx={{
                  mt: { xs: 5, md: 7 },
                  pt: 3,
                  borderTop: '1px solid rgba(255, 255, 255, 0.20)',
                  display: 'grid',
                  gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' },
                  gap: 3,
                }}
              >
                {[
                  { label: 'Published R&D Projects', value: counts.publishedProjects },
                  { label: 'Published Ideas', value: counts.publishedIdeas },
                  { label: 'Technical Presentations', value: counts.publishedPresentations },
                  { label: 'Contributing Divisions', value: counts.departmentsCount },
                ].map((stat) => (
                  <Box key={stat.label}>
                    <Typography sx={{ fontSize: { xs: '1.65rem', md: '2rem' }, fontWeight: 700, color: PORTAL_COLORS.white, lineHeight: 1.1 }}>
                      {overviewLoading ? '—' : Number(stat.value || 0).toLocaleString()}
                    </Typography>
                    <Typography sx={{ fontSize: '0.78rem', color: '#CDE5D6', fontWeight: 500, mt: 0.4 }}>
                      {stat.label}
                    </Typography>
                  </Box>
                ))}
              </Box>
            </Container>
          </Box>

          {/* 3. THREE INNOVATION ECOSYSTEM SECTIONS */}
          <Box sx={{ py: { xs: 6, md: 8 }, bgcolor: PORTAL_COLORS.lightBg, borderBottom: `1px solid ${PORTAL_COLORS.border}` }}>
            <Container maxWidth="lg">
              <SectionHeader
                eyebrow="Corporate Innovation Ecosystem"
                title="Three Pillars of Highway Research & Innovation"
                description="MINDS connects field ideas, applied highway engineering R&D programs, and technical knowledge-sharing across Cube Highways."
              />

              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' },
                  gap: 3,
                }}
              >
                {[
                  {
                    key: 'ideas',
                    icon: <IdeasIcon sx={{ fontSize: 24, color: PORTAL_COLORS.green }} />,
                    eyebrow: `${counts.publishedIdeas} Published`,
                    title: 'Ideas & Innovations',
                    desc: 'Field-originated operational, safety, sustainability, and digital process innovations curated across highway corridors.',
                    cta: 'Explore Ideas Repository',
                  },
                  {
                    key: 'projects',
                    icon: <ProjectsIcon sx={{ fontSize: 24, color: PORTAL_COLORS.green }} />,
                    eyebrow: `${counts.publishedProjects} Published`,
                    title: 'Research & Development Projects',
                    desc: 'Applied pavement materials, bridge durability, traffic engineering, and pilot validation studies executed by R&D.',
                    cta: 'Explore R&D Showcase',
                    highlighted: true,
                  },
                  {
                    key: 'presentations',
                    icon: <PresentationsIcon sx={{ fontSize: 24, color: PORTAL_COLORS.green }} />,
                    eyebrow: `${counts.publishedPresentations} Published`,
                    title: 'MINDS Presentations',
                    desc: 'Corporate technical seminars, engineering reviews, and documented research presentations with approved PDF papers.',
                    cta: 'Explore Presentations',
                  },
                ].map((pillar) => (
                  <Paper
                    key={pillar.key}
                    elevation={0}
                    onClick={() => navigateTab(pillar.key)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') navigateTab(pillar.key);
                    }}
                    sx={{
                      p: 3.5,
                      borderRadius: '8px',
                      bgcolor: pillar.highlighted ? PORTAL_COLORS.lightBg : PORTAL_COLORS.white,
                      border: `1px solid ${pillar.highlighted ? '#C5DDD0' : PORTAL_COLORS.border}`,
                      borderTop: `4px solid ${pillar.highlighted ? PORTAL_COLORS.deepGreen : PORTAL_COLORS.green}`,
                      display: 'flex',
                      flexDirection: 'column',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      '&:hover': {
                        borderColor: PORTAL_COLORS.green,
                        boxShadow: '0 6px 20px rgba(16, 75, 52, 0.08)',
                      },
                    }}
                  >
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                      <Box
                        sx={{
                          width: 44,
                          height: 44,
                          borderRadius: '6px',
                          bgcolor: PORTAL_COLORS.softGreenTint,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {pillar.icon}
                      </Box>
                      <Typography sx={{ fontSize: '0.75rem', fontWeight: 700, color: PORTAL_COLORS.green }}>
                        {overviewLoading ? '—' : pillar.eyebrow}
                      </Typography>
                    </Box>

                    <Typography variant="h6" sx={{ fontWeight: 700, color: PORTAL_COLORS.textPrimary, mb: 1.25 }}>
                      {pillar.title}
                    </Typography>
                    <Typography sx={{ fontSize: '0.88rem', color: PORTAL_COLORS.textSecondary, lineHeight: 1.65, flex: 1, mb: 2.5 }}>
                      {pillar.desc}
                    </Typography>

                    <Stack direction="row" spacing={0.75} alignItems="center" sx={{ color: PORTAL_COLORS.deepGreen }}>
                      <Typography sx={{ fontSize: '0.84rem', fontWeight: 700 }}>
                        {pillar.cta}
                      </Typography>
                      <ArrowRightIcon sx={{ fontSize: 16 }} />
                    </Stack>
                  </Paper>
                ))}
              </Box>
            </Container>
          </Box>
        </>
      ) : (
        /* DEDICATED SECTION VIEWS (IDEAS / R&D PROJECTS / PRESENTATIONS) */
        <Box sx={{ flex: 1 }}>
          {/* Deep Green Corporate Sub-Header */}
          <Box sx={{ bgcolor: PORTAL_COLORS.deepGreen, color: PORTAL_COLORS.white, py: { xs: 4, md: 5 }, borderBottom: `1px solid ${PORTAL_COLORS.deepGreen}` }}>
            <Container maxWidth="lg">
              <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" sx={{ mb: 1.25 }}>
                <Typography sx={{ fontSize: '0.74rem', fontWeight: 700, letterSpacing: '0.09em', textTransform: 'uppercase', color: '#CDE5D6' }}>
                  Cube Highways Innovation Centre
                </Typography>
                <Typography sx={{ fontSize: '0.74rem', color: 'rgba(255,255,255,0.45)' }}>/</Typography>
                <Typography sx={{ fontSize: '0.74rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: PORTAL_COLORS.white }}>
                  {activeTab === 'ideas'
                    ? 'Ideas & Innovations'
                    : activeTab === 'projects'
                      ? 'R&D Projects'
                      : 'MINDS Presentations'}
                </Typography>
              </Stack>
              <Typography variant="h3" sx={{ color: PORTAL_COLORS.white, fontWeight: 700, fontSize: { xs: '1.75rem', md: '2.35rem' }, mb: 1 }}>
                {activeTab === 'ideas'
                  ? 'Ideas & Innovations Repository'
                  : activeTab === 'projects'
                    ? 'Research & Development Projects'
                    : 'MINDS Technical Presentations'}
              </Typography>
              <Typography sx={{ fontSize: '0.95rem', color: 'rgba(255,255,255,0.88)', maxWidth: 680 }}>
                {activeTab === 'ideas'
                  ? 'Browse published innovation concepts submitted across highway operations, engineering, safety, and sustainability.'
                  : activeTab === 'projects'
                    ? 'Explore approved highway engineering R&D projects, objectives, expected impacts, and verified outcomes.'
                    : 'Access published MINDS technical presentations, abstracts, and approved engineering reference PDFs.'}
              </Typography>
            </Container>
          </Box>

          <Container maxWidth="lg" sx={{ py: { xs: 4, md: 5 } }}>
            {/* IDEAS TAB */}
            {activeTab === 'ideas' && (
              <>
                <Paper
                  elevation={0}
                  component="form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    fetchIdeas();
                  }}
                  sx={{
                    p: 2,
                    mb: 3.5,
                    bgcolor: PORTAL_COLORS.white,
                    border: `1px solid ${PORTAL_COLORS.border}`,
                    borderRadius: '8px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 1.5,
                    alignItems: 'center',
                  }}
                >
                  <TextField
                    size="small"
                    placeholder="Search ideas by title, keyword, or department..."
                    value={ideaSearch}
                    onChange={(e) => setIdeaSearch(e.target.value)}
                    sx={{ flex: 1, minWidth: { xs: '100%', sm: 260 } }}
                    slotProps={{
                      input: {
                        startAdornment: (
                          <InputAdornment position="start">
                            <SearchIcon fontSize="small" sx={{ color: PORTAL_COLORS.textSecondary }} />
                          </InputAdornment>
                        ),
                      },
                    }}
                  />

                  {ideaCategories.length > 0 && (
                    <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 185 } }}>
                      <InputLabel>Sub-Category</InputLabel>
                      <Select value={ideaCategory} label="Sub-Category" onChange={(e) => setIdeaCategory(e.target.value)}>
                        <MenuItem value="All">All Sub-Categories</MenuItem>
                        {ideaCategories.map((c) => (
                          <MenuItem key={c} value={c}>{c}</MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  )}

                  {ideaTypes.length > 0 && (
                    <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 180 } }}>
                      <InputLabel>Innovation Type</InputLabel>
                      <Select value={ideaType} label="Innovation Type" onChange={(e) => setIdeaType(e.target.value)}>
                        <MenuItem value="All">All Types</MenuItem>
                        {ideaTypes.map((t) => (
                          <MenuItem key={t} value={t}>{t}</MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  )}

                  <Button
                    type="submit"
                    variant="contained"
                    sx={{
                      bgcolor: PORTAL_COLORS.green,
                      '&:hover': { bgcolor: PORTAL_COLORS.deepGreen },
                      textTransform: 'none',
                      fontWeight: 600,
                      px: 2.5,
                      boxShadow: 'none',
                    }}
                  >
                    Search
                  </Button>

                  {(ideaSearch || ideaCategory !== 'All' || ideaType !== 'All') && (
                    <Button
                      size="small"
                      startIcon={<ClearIcon />}
                      onClick={() => {
                        setIdeaSearch('');
                        setIdeaCategory('All');
                        setIdeaType('All');
                        fetchIdeas({ search: '', category: 'All', innovationType: 'All' });
                      }}
                      sx={{ textTransform: 'none', color: PORTAL_COLORS.textSecondary }}
                    >
                      Reset
                    </Button>
                  )}
                </Paper>

                {ideasLoading ? (
                  <CardsSkeletonGrid count={6} cols={3} />
                ) : ideas.length === 0 ? (
                  <EmptySectionState
                    title="No Published Ideas Found"
                    message={
                      ideaSearch || ideaCategory !== 'All' || ideaType !== 'All'
                        ? 'No published ideas matched your current search or filter selection.'
                        : 'No published Ideas & Innovations are currently live. Approved records appear here once published from Public Engagement management.'
                    }
                    onReset={
                      ideaSearch || ideaCategory !== 'All' || ideaType !== 'All'
                        ? () => {
                            setIdeaSearch('');
                            setIdeaCategory('All');
                            setIdeaType('All');
                            fetchIdeas({ search: '', category: 'All', innovationType: 'All' });
                          }
                        : () => navigateTab('overview')
                    }
                    resetLabel={ideaSearch || ideaCategory !== 'All' || ideaType !== 'All' ? 'Clear Filters' : 'Back to Overview'}
                  />
                ) : (
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' },
                      gap: 3,
                    }}
                  >
                    {ideas.map((idea) => (
                      <IdeaCard key={idea.id} idea={idea} onView={setActiveIdea} />
                    ))}
                  </Box>
                )}
              </>
            )}

            {/* R&D PROJECTS TAB */}
            {activeTab === 'projects' && (
              <>
                <Paper
                  elevation={0}
                  component="form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    fetchProjects();
                  }}
                  sx={{
                    p: 2,
                    mb: 3.5,
                    bgcolor: PORTAL_COLORS.white,
                    border: `1px solid ${PORTAL_COLORS.border}`,
                    borderRadius: '8px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 1.5,
                    alignItems: 'center',
                  }}
                >
                  <TextField
                    size="small"
                    placeholder="Search R&D projects by title, abstract, or department..."
                    value={projectSearch}
                    onChange={(e) => setProjectSearch(e.target.value)}
                    sx={{ flex: 1, minWidth: { xs: '100%', sm: 260 } }}
                    slotProps={{
                      input: {
                        startAdornment: (
                          <InputAdornment position="start">
                            <SearchIcon fontSize="small" sx={{ color: PORTAL_COLORS.textSecondary }} />
                          </InputAdornment>
                        ),
                      },
                    }}
                  />

                  {projectDepartments.length > 0 && (
                    <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 185 } }}>
                      <InputLabel>Department</InputLabel>
                      <Select value={projectDept} label="Department" onChange={(e) => setProjectDept(e.target.value)}>
                        <MenuItem value="All">All Departments</MenuItem>
                        {projectDepartments.map((d) => (
                          <MenuItem key={d} value={d}>{d}</MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  )}

                  {projectStatuses.length > 0 && (
                    <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 170 } }}>
                      <InputLabel>Project Status</InputLabel>
                      <Select value={projectStatus} label="Project Status" onChange={(e) => setProjectStatus(e.target.value)}>
                        <MenuItem value="All">All Statuses</MenuItem>
                        {projectStatuses.map((s) => (
                          <MenuItem key={s} value={s}>{s}</MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  )}

                  <Button
                    type="submit"
                    variant="contained"
                    sx={{
                      bgcolor: PORTAL_COLORS.green,
                      '&:hover': { bgcolor: PORTAL_COLORS.deepGreen },
                      textTransform: 'none',
                      fontWeight: 600,
                      px: 2.5,
                      boxShadow: 'none',
                    }}
                  >
                    Search
                  </Button>

                  {(projectSearch || projectDept !== 'All' || projectStatus !== 'All') && (
                    <Button
                      size="small"
                      startIcon={<ClearIcon />}
                      onClick={() => {
                        setProjectSearch('');
                        setProjectDept('All');
                        setProjectStatus('All');
                        fetchProjects({ search: '', department: 'All', status: 'All' });
                      }}
                      sx={{ textTransform: 'none', color: PORTAL_COLORS.textSecondary }}
                    >
                      Reset
                    </Button>
                  )}
                </Paper>

                {projectsLoading ? (
                  <CardsSkeletonGrid count={4} cols={2} />
                ) : projects.length === 0 ? (
                  <EmptySectionState
                    title="No Published R&D Projects Found"
                    message={
                      projectSearch || projectDept !== 'All' || projectStatus !== 'All'
                        ? 'No published R&D projects matched your current search or filter selection.'
                        : 'No published R&D Projects are currently live. Approved R&D projects appear here once published from Public Engagement management.'
                    }
                    onReset={
                      projectSearch || projectDept !== 'All' || projectStatus !== 'All'
                        ? () => {
                            setProjectSearch('');
                            setProjectDept('All');
                            setProjectStatus('All');
                            fetchProjects({ search: '', department: 'All', status: 'All' });
                          }
                        : () => navigateTab('overview')
                    }
                    resetLabel={projectSearch || projectDept !== 'All' || projectStatus !== 'All' ? 'Clear Filters' : 'Back to Overview'}
                  />
                ) : (
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' },
                      gap: 3,
                    }}
                  >
                    {projects.map((proj) => (
                      <ProjectCard key={proj.id} project={proj} onViewProject={openProjectDetail} />
                    ))}
                  </Box>
                )}
              </>
            )}

            {/* PRESENTATIONS TAB */}
            {activeTab === 'presentations' && (
              <>
                <Paper
                  elevation={0}
                  component="form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    fetchPresentations();
                  }}
                  sx={{
                    p: 2,
                    mb: 3.5,
                    bgcolor: PORTAL_COLORS.white,
                    border: `1px solid ${PORTAL_COLORS.border}`,
                    borderRadius: '8px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 1.5,
                    alignItems: 'center',
                  }}
                >
                  <TextField
                    size="small"
                    placeholder="Search presentations by title, presenter, proposer, or department..."
                    value={presSearch}
                    onChange={(e) => setPresSearch(e.target.value)}
                    sx={{ flex: 1, minWidth: { xs: '100%', sm: 260 } }}
                    slotProps={{
                      input: {
                        startAdornment: (
                          <InputAdornment position="start">
                            <SearchIcon fontSize="small" sx={{ color: PORTAL_COLORS.textSecondary }} />
                          </InputAdornment>
                        ),
                      },
                    }}
                  />

                  {presDepartments.length > 0 && (
                    <FormControl size="small" sx={{ minWidth: { xs: '100%', sm: 190 } }}>
                      <InputLabel>Department</InputLabel>
                      <Select value={presDept} label="Department" onChange={(e) => setPresDept(e.target.value)}>
                        <MenuItem value="All">All Departments</MenuItem>
                        {presDepartments.map((d) => (
                          <MenuItem key={d} value={d}>{d}</MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  )}

                  <Button
                    type="submit"
                    variant="contained"
                    sx={{
                      bgcolor: PORTAL_COLORS.green,
                      '&:hover': { bgcolor: PORTAL_COLORS.deepGreen },
                      textTransform: 'none',
                      fontWeight: 600,
                      px: 2.5,
                      boxShadow: 'none',
                    }}
                  >
                    Search
                  </Button>

                  {(presSearch || presDept !== 'All') && (
                    <Button
                      size="small"
                      startIcon={<ClearIcon />}
                      onClick={() => {
                        setPresSearch('');
                        setPresDept('All');
                        fetchPresentations({ search: '', department: 'All' });
                      }}
                      sx={{ textTransform: 'none', color: PORTAL_COLORS.textSecondary }}
                    >
                      Reset
                    </Button>
                  )}
                </Paper>

                {presentationsLoading ? (
                  <CardsSkeletonGrid count={6} cols={3} />
                ) : presentations.length === 0 ? (
                  <EmptySectionState
                    title="No Published Presentations Found"
                    message={
                      presSearch || presDept !== 'All'
                        ? 'No published MINDS presentations matched your current search or department filter.'
                        : 'No published MINDS Presentations are currently live. Approved records appear here once published from Public Engagement management.'
                    }
                    onReset={
                      presSearch || presDept !== 'All'
                        ? () => {
                            setPresSearch('');
                            setPresDept('All');
                            fetchPresentations({ search: '', department: 'All' });
                          }
                        : () => navigateTab('overview')
                    }
                    resetLabel={presSearch || presDept !== 'All' ? 'Clear Filters' : 'Back to Overview'}
                  />
                ) : (
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' },
                      gap: 3,
                    }}
                  >
                    {presentations.map((pres) => (
                      <PresentationCard
                        key={pres.id}
                        presentation={pres}
                        onView={setActivePresentation}
                        onDownloadPdf={handleDownloadPresentationPdf}
                        busyId={pdfBusyId}
                      />
                    ))}
                  </Box>
                )}
              </>
            )}
          </Container>
        </Box>
      )}

      {/* 7. CORPORATE FOOTER */}
      <PublicFooter onNavigate={navigateTab} />

      {/* Detail Modals */}
      <IdeaDetailDialog
        idea={activeIdea}
        onClose={() => setActiveIdea(null)}
        onCopyLink={handleCopyPortalLink}
      />

      <PresentationDetailDialog
        presentation={activePresentation}
        onClose={() => setActivePresentation(null)}
        onError={(msg) => showToast(msg, 'error')}
      />

      {/* Toast Notifications */}
      <Snackbar
        open={toast.open}
        autoHideDuration={4000}
        onClose={() => setToast((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          severity={toast.severity}
          sx={{
            bgcolor: toast.severity === 'error' ? '#991B1B' : PORTAL_COLORS.deepGreen,
            color: PORTAL_COLORS.white,
            fontWeight: 600,
          }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default PublicIdeas;

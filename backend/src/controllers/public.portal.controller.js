const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Submission = require('../models/Submission.model');
const PresentationRecord = require('../models/PresentationRecord.model');
const ApiResponse = require('../utils/ApiResponse');
const ApiError = require('../utils/ApiError');
const { generatePresignedDownloadUrl } = require('../services/s3.service');
const { extractSafeIdea, findSubmissionVal } = require('./public.ideas.controller');

const ELIGIBLE_PUBLIC_PROJECT_FILTER = {
  'publicProjectVisibility.status': 'Published',
  $or: [
    { status: { $in: ['APPROVED', 'IMPLEMENTATION', 'COMPLETED'] } },
    { 'projectDetails.implementationStatus': { $exists: true, $ne: null } },
  ],
};

/**
 * Strictly extract ONLY public-approved fields from an R&D Project Submission.
 * Never exposes submitter email, phone, internal tracking IDs, WBS codes,
 * evaluation scores, committee remarks, budgets, or unapproved internal attachments.
 */
const extractSafeProject = (sub) => {
  const pv = sub.publicProjectVisibility || {};
  const pd = sub.projectDetails || {};

  const title =
    pv.customTitle?.trim() ||
    findSubmissionVal(sub, ['title', 'proposaltitle', 'projecttitle', 'projectname']) ||
    'Research & Development Initiative';

  const abstract =
    pv.customDescription?.trim() ||
    pd.abstract?.trim() ||
    findSubmissionVal(sub, ['abstract', 'description', 'summary', 'overview', 'details']) ||
    '';

  const rawDept = pd.department?.trim();
  const department =
    (rawDept && rawDept.toLowerCase() !== 'unknown' && rawDept.toLowerCase() !== 'n/a' ? rawDept : '') ||
    findSubmissionVal(sub, ['department', 'dept', 'category', 'division']) ||
    'Highway Engineering R&D';

  const expectedBenefits =
    pd.expectedBenefits?.trim() ||
    pd.initiation?.confirmedExpectedOutcomes?.trim() ||
    findSubmissionVal(sub, ['expectedbenefits', 'benefits', 'expectedoutcome']) ||
    '';

  const actualBenefits = pv.showActualBenefitsPublicly
    ? (pd.actualBenefits?.trim() || '')
    : null;

  const owner = pv.showOwnerPublicly
    ? (pd.owner?.trim() || null)
    : null;

  const researchApproach = pv.showApproachPublicly
    ? (pd.initiation?.workPlan?.trim() || pd.origin?.trim() || '')
    : null;

  const scope =
    pd.origin?.trim() ||
    findSubmissionVal(sub, ['scope', 'problemstatement', 'background']) ||
    '';

  const objectives = Array.isArray(pd.objectives)
    ? pd.objectives
        .filter((o) => o && (o.name || o.description))
        .map((o) => ({
          name: o.name || '',
          description: o.description || '',
          status: o.status || 'In Progress',
        }))
    : [];

  const benefitMetrics = Array.isArray(pd.benefitMetrics)
    ? pd.benefitMetrics
        .filter((m) => m && m.description)
        .map((m) => ({
          description: m.description || '',
          target: m.target || '',
          value: pv.showActualBenefitsPublicly ? (m.value || '') : '',
          unit: m.unit || '',
        }))
    : [];

  const approvedDocuments = Array.isArray(pv.approvedDocuments)
    ? pv.approvedDocuments.map((doc) => ({
        docId: doc.docId,
        filename: doc.filename || 'Document',
        mimetype: doc.mimetype || 'application/octet-stream',
        size: doc.size || 0,
        isImage: Boolean(doc.mimetype && doc.mimetype.startsWith('image/')),
      }))
    : [];

  return {
    id: sub._id.toString(),
    title,
    abstract,
    department,
    owner,
    publicStatus: pd.implementationStatus || 'Approved',
    progressPercentage: Number.isFinite(Number(pd.progressPercentage))
      ? Number(pd.progressPercentage)
      : 0,
    expectedBenefits,
    actualBenefits,
    benefitMetrics,
    objectives,
    scope,
    researchApproach,
    coverImage: pv.coverImageUrl?.trim() || null,
    featured: !!pv.featured,
    approvedDocuments,
    publishedAt: pv.publishedAt || sub.updatedAt || sub.createdAt,
  };
};

/**
 * Strictly extract ONLY public-approved fields from a MINDS Presentation Record.
 * Never exposes internal file keys, batch IDs, or audit emails.
 */
const extractSafePresentation = (rec) => {
  const pv = rec.publicVisibility || {};
  const hasApprovedPdf = Boolean(rec.pdfFileKey && pv.allowPdfDownload !== false);

  return {
    id: rec._id.toString(),
    presentationTitle: rec.presentationTitle || 'Technical Presentation',
    presenterName: rec.presenterName || '',
    proposerName: rec.proposerName || '',
    department: rec.department || 'Innovation Centre',
    date: rec.date,
    abstract: rec.abstract || '',
    hasApprovedPdf,
    pdfFileName: hasApprovedPdf ? (rec.pdfFileName || 'Presentation.pdf') : null,
    publishedAt: pv.publishedAt || rec.createdAt,
  };
};

// @desc    Get Public Portal overview (counts + featured/latest items from all 3 categories)
// @route   GET /api/v1/public/portal/overview
// @access  Public
exports.getPublicPortalOverview = async (req, res, next) => {
  try {
    const [rawIdeas, rawProjects, rawPresentations] = await Promise.all([
      Submission.find({
        'publicVisibility.status': 'Published',
        submissionType: { $not: /proposal/i },
      })
        .sort({ 'publicVisibility.featured': -1, 'publicVisibility.publishedAt': -1, createdAt: -1 })
        .lean(),
      Submission.find(ELIGIBLE_PUBLIC_PROJECT_FILTER)
        .sort({ 'publicProjectVisibility.featured': -1, 'publicProjectVisibility.publishedAt': -1, updatedAt: -1 })
        .lean(),
      PresentationRecord.find({
        'publicVisibility.status': 'Published',
      })
        .sort({ date: -1, createdAt: -1 })
        .lean(),
    ]);

    const safeIdeas = rawIdeas.map(extractSafeIdea).filter(Boolean);
    const safeProjects = rawProjects.map(extractSafeProject);
    const safePresentations = rawPresentations.map(extractSafePresentation);

    const departments = new Set([
      ...safeIdeas.map((i) => i.department).filter(Boolean),
      ...safeProjects.map((p) => p.department).filter(Boolean),
      ...safePresentations.map((pr) => pr.department).filter(Boolean),
    ]);

    res.status(200).json(
      new ApiResponse(
        200,
        {
          counts: {
            publishedIdeas: safeIdeas.length,
            publishedProjects: safeProjects.length,
            publishedPresentations: safePresentations.length,
            departmentsCount: departments.size,
          },
          latestIdeas: safeIdeas.slice(0, 4),
          featuredProjects: safeProjects.slice(0, 4),
          recentPresentations: safePresentations.slice(0, 4),
        },
        'Public portal overview retrieved successfully'
      )
    );
  } catch (err) {
    next(err);
  }
};

// @desc    Get all publicly published R&D Projects
// @route   GET /api/v1/public/portal/projects
// @access  Public
exports.getPublicProjects = async (req, res, next) => {
  try {
    const { department, status, search } = req.query;

    const rawProjects = await Submission.find(ELIGIBLE_PUBLIC_PROJECT_FILTER)
      .sort({ 'publicProjectVisibility.featured': -1, 'publicProjectVisibility.publishedAt': -1, updatedAt: -1 })
      .lean();

    let safeProjects = rawProjects.map(extractSafeProject);

    const departments = Array.from(new Set(safeProjects.map((p) => p.department).filter(Boolean))).sort();
    const statuses = Array.from(new Set(safeProjects.map((p) => p.publicStatus).filter(Boolean)));

    if (department && department !== 'All') {
      safeProjects = safeProjects.filter(
        (p) => p.department.toLowerCase() === department.toLowerCase()
      );
    }

    if (status && status !== 'All') {
      safeProjects = safeProjects.filter(
        (p) => p.publicStatus.toLowerCase() === status.toLowerCase()
      );
    }

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      safeProjects = safeProjects.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.abstract.toLowerCase().includes(q) ||
          p.department.toLowerCase().includes(q)
      );
    }

    res.status(200).json(
      new ApiResponse(
        200,
        {
          projects: safeProjects,
          departments,
          statuses,
          total: safeProjects.length,
        },
        'Public R&D projects retrieved successfully'
      )
    );
  } catch (err) {
    next(err);
  }
};

// @desc    Get single publicly published R&D Project details
// @route   GET /api/v1/public/portal/projects/:id
// @access  Public
exports.getPublicProjectById = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(new ApiError(400, 'Invalid project ID'));
    }

    const sub = await Submission.findOne({
      _id: req.params.id,
      ...ELIGIBLE_PUBLIC_PROJECT_FILTER,
    }).lean();

    if (!sub) {
      return next(new ApiError(404, 'Published R&D project not found'));
    }

    res.status(200).json(
      new ApiResponse(200, { project: extractSafeProject(sub) }, 'Public R&D project retrieved')
    );
  } catch (err) {
    next(err);
  }
};

// @desc    Access an explicitly approved document/image on a published R&D Project
// @route   GET /api/v1/public/portal/projects/:id/documents/:docId
// @access  Public
exports.getPublicProjectDocument = async (req, res, next) => {
  try {
    const { id, docId } = req.params;
    const mode = req.query.mode === 'download' ? 'download' : 'view';

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new ApiError(400, 'Invalid project ID'));
    }

    const sub = await Submission.findOne({
      _id: id,
      ...ELIGIBLE_PUBLIC_PROJECT_FILTER,
    }).lean();

    if (!sub) {
      return next(new ApiError(404, 'Published R&D project not found'));
    }

    const approvedDocs = sub.publicProjectVisibility?.approvedDocuments || [];
    const doc = approvedDocs.find((d) => d.docId === docId);

    if (!doc) {
      return next(new ApiError(404, 'Approved public document not found'));
    }

    const safeFileName = (doc.filename || 'document').replace(/["\r\n]/g, '_');

    if (doc.storageProvider === 's3' && doc.objectKey) {
      const disposition =
        mode === 'download'
          ? `attachment; filename="${safeFileName}"`
          : `inline; filename="${safeFileName}"`;

      const presignedUrl = await generatePresignedDownloadUrl(doc.objectKey, 900, {
        ResponseContentDisposition: disposition,
        ResponseContentType: doc.mimetype || 'application/octet-stream',
      });

      if (!presignedUrl) {
        return next(new ApiError(500, 'Unable to generate secure document link'));
      }

      if (req.query.redirect === 'true') {
        return res.redirect(presignedUrl);
      }

      return res.status(200).json(
        new ApiResponse(
          200,
          { url: presignedUrl, filename: doc.filename, storageProvider: 's3' },
          'Document URL generated'
        )
      );
    }

    // Local fallback
    const keyOrUrl = doc.objectKey || (doc.url ? doc.url.replace(/^\/uploads\//, '') : '');
    const localPath = path.resolve('uploads', path.basename(keyOrUrl));
    if (keyOrUrl && fs.existsSync(localPath)) {
      if (req.query.stream === 'true' || req.query.redirect === 'true') {
        res.setHeader('Content-Type', doc.mimetype || 'application/octet-stream');
        res.setHeader(
          'Content-Disposition',
          mode === 'download' ? `attachment; filename="${safeFileName}"` : `inline; filename="${safeFileName}"`
        );
        return fs.createReadStream(localPath).pipe(res);
      }
      return res.status(200).json(
        new ApiResponse(
          200,
          {
            url: `/api/v1/public/portal/projects/${id}/documents/${encodeURIComponent(docId)}?mode=${mode}&stream=true`,
            filename: doc.filename,
            storageProvider: 'local',
          },
          'Local document access path generated'
        )
      );
    }

    return next(new ApiError(404, 'Document file unavailable'));
  } catch (err) {
    next(err);
  }
};

// @desc    Get all publicly published MINDS Presentations
// @route   GET /api/v1/public/portal/presentations
// @access  Public
exports.getPublicPresentations = async (req, res, next) => {
  try {
    const { department, search } = req.query;

    const rawPresentations = await PresentationRecord.find({
      'publicVisibility.status': 'Published',
    })
      .sort({ date: -1, createdAt: -1 })
      .lean();

    let safePresentations = rawPresentations.map(extractSafePresentation);
    const departments = Array.from(
      new Set(safePresentations.map((p) => p.department).filter(Boolean))
    ).sort();

    if (department && department !== 'All') {
      safePresentations = safePresentations.filter(
        (p) => p.department.toLowerCase() === department.toLowerCase()
      );
    }

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      safePresentations = safePresentations.filter(
        (p) =>
          p.presentationTitle.toLowerCase().includes(q) ||
          p.presenterName.toLowerCase().includes(q) ||
          p.proposerName.toLowerCase().includes(q) ||
          p.department.toLowerCase().includes(q) ||
          p.abstract.toLowerCase().includes(q)
      );
    }

    res.status(200).json(
      new ApiResponse(
        200,
        {
          presentations: safePresentations,
          departments,
          total: safePresentations.length,
        },
        'Public presentations retrieved successfully'
      )
    );
  } catch (err) {
    next(err);
  }
};

// @desc    Get single publicly published MINDS Presentation
// @route   GET /api/v1/public/portal/presentations/:id
// @access  Public
exports.getPublicPresentationById = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(new ApiError(400, 'Invalid presentation ID'));
    }

    const rec = await PresentationRecord.findOne({
      _id: req.params.id,
      'publicVisibility.status': 'Published',
    }).lean();

    if (!rec) {
      return next(new ApiError(404, 'Published presentation not found'));
    }

    res.status(200).json(
      new ApiResponse(200, { presentation: extractSafePresentation(rec) }, 'Public presentation retrieved')
    );
  } catch (err) {
    next(err);
  }
};

// @desc    Secure public PDF access for published presentations with approved PDFs
// @route   GET /api/v1/public/portal/presentations/:id/pdf
// @access  Public (Published + allowPdfDownload only)
exports.getPublicPresentationPdf = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return next(new ApiError(400, 'Invalid presentation ID'));
    }

    const rec = await PresentationRecord.findOne({
      _id: req.params.id,
      'publicVisibility.status': 'Published',
    }).lean();

    if (!rec) {
      return next(new ApiError(404, 'Published presentation not found'));
    }

    if (!rec.pdfFileKey || rec.publicVisibility?.allowPdfDownload === false) {
      return next(new ApiError(404, 'No public PDF document is approved for this presentation'));
    }

    const mode = req.query.mode === 'download' ? 'download' : 'view';
    const safeFileName = (rec.pdfFileName || 'presentation.pdf').replace(/["\r\n]/g, '_');

    if (rec.pdfStorageProvider === 's3') {
      const disposition =
        mode === 'download'
          ? `attachment; filename="${safeFileName}"`
          : `inline; filename="${safeFileName}"`;

      const presignedUrl = await generatePresignedDownloadUrl(rec.pdfFileKey, 900, {
        ResponseContentDisposition: disposition,
        ResponseContentType: 'application/pdf',
      });

      if (!presignedUrl) {
        return next(new ApiError(500, 'Unable to generate secure PDF link'));
      }

      return res.status(200).json(
        new ApiResponse(
          200,
          { url: presignedUrl, fileName: rec.pdfFileName, storageProvider: 's3' },
          'Public presigned PDF URL generated'
        )
      );
    }

    // Local fallback
    const localPath = path.resolve('uploads', rec.pdfFileKey);
    if (!fs.existsSync(localPath)) {
      return next(new ApiError(404, 'PDF file unavailable on storage server'));
    }

    if (req.query.stream === 'true') {
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        mode === 'download' ? `attachment; filename="${safeFileName}"` : `inline; filename="${safeFileName}"`
      );
      return fs.createReadStream(localPath).pipe(res);
    }

    return res.status(200).json(
      new ApiResponse(
        200,
        {
          url: `/api/v1/public/portal/presentations/${rec._id}/pdf?mode=${mode}&stream=true`,
          fileName: rec.pdfFileName,
          storageProvider: 'local',
        },
        'Local PDF access path generated'
      )
    );
  } catch (err) {
    next(err);
  }
};

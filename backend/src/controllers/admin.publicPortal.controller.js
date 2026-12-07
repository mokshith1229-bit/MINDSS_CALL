const Submission = require('../models/Submission.model');
const PresentationRecord = require('../models/PresentationRecord.model');
const ApiResponse = require('../utils/ApiResponse');
const ApiError = require('../utils/ApiError');
const { findSubmissionVal } = require('./public.ideas.controller');

const collectAvailableDocuments = (sub) => {
  const docs = [];
  const seenKeys = new Set();

  const pushDoc = (att, sourceLabel, idx) => {
    if (!att || (!att.objectKey && !att.url)) return;
    const key = att.objectKey || att.url;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    const docId = (att._id ? att._id.toString() : `${sourceLabel}-${idx}`).replace(/[^a-zA-Z0-9_-]/g, '_');
    docs.push({
      docId,
      filename: att.filename || 'Attachment',
      mimetype: att.mimetype || 'application/octet-stream',
      size: att.size || 0,
      storageProvider: att.storageProvider || 'local',
      objectKey: att.objectKey || '',
      url: att.url || '',
      source: sourceLabel,
    });
  };

  (sub.attachments || []).forEach((a, i) => pushDoc(a, 'submission', i));
  (sub.projectDetails?.documents || []).forEach((a, i) => pushDoc(a, 'project', i));
  (sub.projectDetails?.updates || []).forEach((u, ui) => {
    (u.attachments || []).forEach((a, i) => pushDoc(a, `update-${ui}`, i));
  });
  (sub.projectDetails?.testMatrix || []).forEach((t, ti) => {
    (t.attachments || []).forEach((a, i) => pushDoc(a, `test-${ti}`, i));
  });
  (sub.projectDetails?.samples || []).forEach((s, si) => {
    (s.attachments || []).forEach((a, i) => pushDoc(a, `sample-${si}`, i));
  });

  return docs;
};

const formatAdminProject = (sub) => {
  const pd = sub.projectDetails || {};
  const pv = sub.publicProjectVisibility || {};

  const title =
    findSubmissionVal(sub, ['title', 'proposaltitle', 'projecttitle', 'projectname']) ||
    'Untitled R&D Project';
  const abstract =
    pd.abstract?.trim() ||
    findSubmissionVal(sub, ['abstract', 'description', 'summary', 'overview', 'details']) ||
    '';
  const rawDept = pd.department?.trim();
  const department =
    (rawDept && rawDept.toLowerCase() !== 'unknown' && rawDept.toLowerCase() !== 'n/a' ? rawDept : '') ||
    findSubmissionVal(sub, ['department', 'dept', 'category', 'division']) ||
    'Engineering';

  return {
    id: sub._id.toString(),
    businessId: sub.businessId || '',
    trackingId: sub.trackingId || '',
    title,
    abstract,
    department,
    owner: pd.owner || '',
    implementationStatus: pd.implementationStatus || 'Approved',
    expectedBenefits: pd.expectedBenefits || '',
    actualBenefits: pd.actualBenefits || '',
    availableDocuments: collectAvailableDocuments(sub),
    publicProjectVisibility: {
      status: pv.status || 'Draft',
      publishedAt: pv.publishedAt || null,
      publishedBy: pv.publishedBy || null,
      customTitle: pv.customTitle || '',
      customDescription: pv.customDescription || '',
      coverImageUrl: pv.coverImageUrl || '',
      featured: !!pv.featured,
      showOwnerPublicly: !!pv.showOwnerPublicly,
      showActualBenefitsPublicly: !!pv.showActualBenefitsPublicly,
      showApproachPublicly: !!pv.showApproachPublicly,
      approvedDocuments: pv.approvedDocuments || [],
    },
  };
};

// @desc    Get R&D projects for Public Portal curation
// @route   GET /api/v1/admin/public-portal/projects
// @access  Private (Developer, Admin, Super Admin)
exports.getAdminPublicProjects = async (req, res, next) => {
  try {
    const { status, search } = req.query;

    const query = {
      $or: [
        { status: { $in: ['APPROVED', 'IMPLEMENTATION', 'COMPLETED'] } },
        { 'projectDetails.implementationStatus': { $exists: true, $ne: null } },
      ],
    };

    if (status && status !== 'all' && status !== 'All') {
      query['publicProjectVisibility.status'] = status;
    }

    const rawSubs = await Submission.find(query).sort({ updatedAt: -1, createdAt: -1 }).lean();
    let projects = rawSubs.map(formatAdminProject);

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      projects = projects.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.department.toLowerCase().includes(q) ||
          (p.businessId && p.businessId.toLowerCase().includes(q)) ||
          (p.trackingId && p.trackingId.toLowerCase().includes(q))
      );
    }

    res.status(200).json(
      new ApiResponse(
        200,
        {
          projects,
          counts: {
            total: projects.length,
            published: projects.filter((p) => p.publicProjectVisibility.status === 'Published').length,
            draft: projects.filter((p) => p.publicProjectVisibility.status === 'Draft').length,
            unpublished: projects.filter((p) => p.publicProjectVisibility.status === 'Unpublished').length,
          },
        },
        'Admin public projects retrieved'
      )
    );
  } catch (err) {
    next(err);
  }
};

// @desc    Update R&D project public visibility & field-level approvals
// @route   PATCH /api/v1/admin/public-portal/projects/:id/visibility
// @access  Private (Developer, Admin, Super Admin)
exports.updateProjectPublicVisibility = async (req, res, next) => {
  try {
    const { id } = req.params;
    const {
      status,
      customTitle,
      customDescription,
      coverImageUrl,
      featured,
      showOwnerPublicly,
      showActualBenefitsPublicly,
      showApproachPublicly,
      approvedDocIds,
    } = req.body;

    if (status && !['Draft', 'Published', 'Unpublished'].includes(status)) {
      return next(new ApiError(400, 'Invalid publication status'));
    }

    const submission = await Submission.findById(id);
    if (!submission) {
      return next(new ApiError(404, 'R&D project not found'));
    }

    if (!submission.publicProjectVisibility) {
      submission.publicProjectVisibility = {
        status: 'Draft',
        publishedAt: null,
        publishedBy: null,
        customTitle: '',
        customDescription: '',
        coverImageUrl: '',
        featured: false,
        showOwnerPublicly: false,
        showActualBenefitsPublicly: false,
        showApproachPublicly: false,
        approvedDocuments: [],
      };
    }

    const prevStatus = submission.publicProjectVisibility.status;

    if (status) {
      submission.publicProjectVisibility.status = status;
      if (status === 'Published' && (!submission.publicProjectVisibility.publishedAt || prevStatus !== 'Published')) {
        submission.publicProjectVisibility.publishedAt = new Date();
      }
      submission.publicProjectVisibility.publishedBy = req.user?.email || req.user?.name || 'Admin';
    }

    if (customTitle !== undefined) submission.publicProjectVisibility.customTitle = String(customTitle).trim();
    if (customDescription !== undefined) submission.publicProjectVisibility.customDescription = String(customDescription).trim();
    if (coverImageUrl !== undefined) submission.publicProjectVisibility.coverImageUrl = String(coverImageUrl).trim();
    if (featured !== undefined) submission.publicProjectVisibility.featured = !!featured;
    if (showOwnerPublicly !== undefined) submission.publicProjectVisibility.showOwnerPublicly = !!showOwnerPublicly;
    if (showActualBenefitsPublicly !== undefined) submission.publicProjectVisibility.showActualBenefitsPublicly = !!showActualBenefitsPublicly;
    if (showApproachPublicly !== undefined) submission.publicProjectVisibility.showApproachPublicly = !!showApproachPublicly;

    if (Array.isArray(approvedDocIds)) {
      const available = collectAvailableDocuments(submission);
      const idSet = new Set(approvedDocIds);
      submission.publicProjectVisibility.approvedDocuments = available
        .filter((d) => idSet.has(d.docId))
        .map(({ docId, filename, mimetype, size, storageProvider, objectKey, url }) => ({
          docId,
          filename,
          mimetype,
          size,
          storageProvider,
          objectKey,
          url,
        }));
    }

    await submission.save();

    res.status(200).json(
      new ApiResponse(
        200,
        { project: formatAdminProject(submission) },
        'Project public visibility updated successfully'
      )
    );
  } catch (err) {
    next(err);
  }
};

// @desc    Get MINDS Presentations for Public Portal curation
// @route   GET /api/v1/admin/public-portal/presentations
// @access  Private (Developer, Admin, Super Admin)
exports.getAdminPublicPresentations = async (req, res, next) => {
  try {
    const { status, search } = req.query;
    const query = {};

    if (status && status !== 'all' && status !== 'All') {
      if (status === 'Draft') {
        query.$or = [
          { 'publicVisibility.status': 'Draft' },
          { 'publicVisibility.status': { $exists: false } },
        ];
      } else {
        query['publicVisibility.status'] = status;
      }
    }

    if (search && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      query.$and = [
        ...(query.$and || []),
        {
          $or: [
            { presentationTitle: regex },
            { presenterName: regex },
            { proposerName: regex },
            { department: regex },
          ],
        },
      ];
    }

    const raw = await PresentationRecord.find(query).sort({ date: -1, createdAt: -1 }).lean();

    const presentations = raw.map((rec) => ({
      id: rec._id.toString(),
      date: rec.date,
      presentationTitle: rec.presentationTitle,
      presenterName: rec.presenterName || '',
      proposerName: rec.proposerName || '',
      department: rec.department || '',
      abstract: rec.abstract || '',
      hasPdf: Boolean(rec.pdfFileKey),
      pdfFileName: rec.pdfFileName || null,
      publicVisibility: {
        status: rec.publicVisibility?.status || 'Draft',
        publishedAt: rec.publicVisibility?.publishedAt || null,
        publishedBy: rec.publicVisibility?.publishedBy || null,
        allowPdfDownload: rec.publicVisibility?.allowPdfDownload !== false,
      },
    }));

    res.status(200).json(
      new ApiResponse(
        200,
        {
          presentations,
          counts: {
            total: presentations.length,
            published: presentations.filter((p) => p.publicVisibility.status === 'Published').length,
            draft: presentations.filter((p) => p.publicVisibility.status === 'Draft').length,
            unpublished: presentations.filter((p) => p.publicVisibility.status === 'Unpublished').length,
          },
        },
        'Admin public presentations retrieved'
      )
    );
  } catch (err) {
    next(err);
  }
};

// @desc    Update MINDS Presentation public visibility
// @route   PATCH /api/v1/admin/public-portal/presentations/:id/visibility
// @access  Private (Developer, Admin, Super Admin)
exports.updatePresentationPublicVisibility = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, allowPdfDownload } = req.body;

    if (status && !['Draft', 'Published', 'Unpublished'].includes(status)) {
      return next(new ApiError(400, 'Invalid publication status'));
    }

    const rec = await PresentationRecord.findById(id);
    if (!rec) {
      return next(new ApiError(404, 'Presentation record not found'));
    }

    if (!rec.publicVisibility) {
      rec.publicVisibility = {
        status: 'Draft',
        publishedAt: null,
        publishedBy: null,
        allowPdfDownload: true,
      };
    }

    const prevStatus = rec.publicVisibility.status;

    if (status) {
      rec.publicVisibility.status = status;
      if (status === 'Published' && (!rec.publicVisibility.publishedAt || prevStatus !== 'Published')) {
        rec.publicVisibility.publishedAt = new Date();
      }
      rec.publicVisibility.publishedBy = req.user?.email || req.user?.name || 'Admin';
    }

    if (allowPdfDownload !== undefined) {
      rec.publicVisibility.allowPdfDownload = !!allowPdfDownload;
    }

    await rec.save();

    res.status(200).json(
      new ApiResponse(
        200,
        {
          presentation: {
            id: rec._id.toString(),
            presentationTitle: rec.presentationTitle,
            publicVisibility: rec.publicVisibility,
          },
        },
        'Presentation public visibility updated successfully'
      )
    );
  } catch (err) {
    next(err);
  }
};

const ELIGIBLE_ADMIN_PROJECTS_QUERY = {
  $or: [
    { status: { $in: ['APPROVED', 'IMPLEMENTATION', 'COMPLETED'] } },
    { 'projectDetails.implementationStatus': { $exists: true, $ne: null } },
  ],
};

// @desc    Publish all eligible R&D Projects to Public Portal
// @route   POST /api/v1/admin/public-portal/projects/publish-all
// @access  Private (Developer, Admin, Super Admin)
exports.publishAllProjects = async (req, res, next) => {
  try {
    const actor = req.user?.email || req.user?.name || 'Admin';
    const now = new Date();
    const result = await Submission.updateMany(
      {
        ...ELIGIBLE_ADMIN_PROJECTS_QUERY,
        'publicProjectVisibility.status': { $ne: 'Published' },
      },
      {
        $set: {
          'publicProjectVisibility.status': 'Published',
          'publicProjectVisibility.publishedAt': now,
          'publicProjectVisibility.publishedBy': actor,
        },
      }
    );

    res.status(200).json(
      new ApiResponse(
        200,
        { modifiedCount: result.modifiedCount || 0 },
        `Published ${result.modifiedCount || 0} R&D project(s) successfully`
      )
    );
  } catch (err) {
    next(err);
  }
};

// @desc    Publish all MINDS Presentations to Public Portal
// @route   POST /api/v1/admin/public-portal/presentations/publish-all
// @access  Private (Developer, Admin, Super Admin)
exports.publishAllPresentations = async (req, res, next) => {
  try {
    const actor = req.user?.email || req.user?.name || 'Admin';
    const now = new Date();
    const result = await PresentationRecord.updateMany(
      { 'publicVisibility.status': { $ne: 'Published' } },
      {
        $set: {
          'publicVisibility.status': 'Published',
          'publicVisibility.publishedAt': now,
          'publicVisibility.publishedBy': actor,
        },
      }
    );

    res.status(200).json(
      new ApiResponse(
        200,
        { modifiedCount: result.modifiedCount || 0 },
        `Published ${result.modifiedCount || 0} MINDS presentation(s) successfully`
      )
    );
  } catch (err) {
    next(err);
  }
};

// @desc    Publish all Ideas, eligible R&D Projects, and MINDS Presentations at once
// @route   POST /api/v1/admin/public-portal/publish-all
// @access  Private (Developer, Admin, Super Admin)
exports.publishAllPortalRecords = async (req, res, next) => {
  try {
    const actor = req.user?.email || req.user?.name || 'Admin';
    const now = new Date();

    const [ideasRes, projRes, presRes] = await Promise.all([
      Submission.updateMany(
        {
          submissionType: { $not: /proposal/i },
          'publicVisibility.status': { $ne: 'Published' },
        },
        {
          $set: {
            'publicVisibility.status': 'Published',
            'publicVisibility.publishedAt': now,
            'publicVisibility.publishedBy': actor,
          },
        }
      ),
      Submission.updateMany(
        {
          ...ELIGIBLE_ADMIN_PROJECTS_QUERY,
          'publicProjectVisibility.status': { $ne: 'Published' },
        },
        {
          $set: {
            'publicProjectVisibility.status': 'Published',
            'publicProjectVisibility.publishedAt': now,
            'publicProjectVisibility.publishedBy': actor,
          },
        }
      ),
      PresentationRecord.updateMany(
        { 'publicVisibility.status': { $ne: 'Published' } },
        {
          $set: {
            'publicVisibility.status': 'Published',
            'publicVisibility.publishedAt': now,
            'publicVisibility.publishedBy': actor,
          },
        }
      ),
    ]);

    const summary = {
      ideas: ideasRes.modifiedCount || 0,
      projects: projRes.modifiedCount || 0,
      presentations: presRes.modifiedCount || 0,
    };
    const totalPublished = summary.ideas + summary.projects + summary.presentations;

    res.status(200).json(
      new ApiResponse(
        200,
        { ...summary, totalPublished },
        `Published ${totalPublished} record(s) across all public portal categories`
      )
    );
  } catch (err) {
    next(err);
  }
};

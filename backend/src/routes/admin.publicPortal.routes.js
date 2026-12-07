const express = require('express');
const {
  getAdminPublicProjects,
  updateProjectPublicVisibility,
  publishAllProjects,
  getAdminPublicPresentations,
  updatePresentationPublicVisibility,
  publishAllPresentations,
  publishAllPortalRecords,
} = require('../controllers/admin.publicPortal.controller');
const { protect, authorize } = require('../middlewares/auth.middleware');
const auditLog = require('../middlewares/audit.middleware');

const router = express.Router();

router.use(protect);
router.use(authorize('DEVELOPER', 'ADMIN', 'SUPER_ADMIN'));

router.post(
  '/publish-all',
  auditLog('PUBLISH_ALL_PORTAL_RECORDS', 'PublicPortal'),
  publishAllPortalRecords
);

router.get('/projects', getAdminPublicProjects);
router.post(
  '/projects/publish-all',
  auditLog('PUBLISH_ALL_PROJECTS', 'Submission'),
  publishAllProjects
);
router.patch(
  '/projects/:id/visibility',
  auditLog('UPDATE_PROJECT_PUBLIC_VISIBILITY', 'Submission'),
  updateProjectPublicVisibility
);

router.get('/presentations', getAdminPublicPresentations);
router.post(
  '/presentations/publish-all',
  auditLog('PUBLISH_ALL_PRESENTATIONS', 'PresentationRecord'),
  publishAllPresentations
);
router.patch(
  '/presentations/:id/visibility',
  auditLog('UPDATE_PRESENTATION_PUBLIC_VISIBILITY', 'PresentationRecord'),
  updatePresentationPublicVisibility
);

module.exports = router;

const express = require('express');
const {
  getPublicPortalOverview,
  getPublicProjects,
  getPublicProjectById,
  getPublicProjectDocument,
  getPublicPresentations,
  getPublicPresentationById,
  getPublicPresentationPdf,
} = require('../controllers/public.portal.controller');

const router = express.Router();

// Public Portal endpoints — No login required, strictly Published & sanitized records only
router.get('/overview', getPublicPortalOverview);
router.get('/projects', getPublicProjects);
router.get('/projects/:id', getPublicProjectById);
router.get('/projects/:id/documents/:docId', getPublicProjectDocument);
router.get('/presentations', getPublicPresentations);
router.get('/presentations/:id', getPublicPresentationById);
router.get('/presentations/:id/pdf', getPublicPresentationPdf);

module.exports = router;

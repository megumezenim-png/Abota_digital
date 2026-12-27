const express = require('express');
const router = express.Router();
const dashboard = require('../controllers/dashboard.controller');
const { authenticate } = require('../middleware/auth');
const routes = require('../constants/routes');

router.get(routes.groups.overview, authenticate, dashboard.getOverview);

module.exports = router;


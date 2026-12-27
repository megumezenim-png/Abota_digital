const express = require('express');
const router = express.Router();

router.use(require('./auth.routes'));
router.use(require('./group.routes'));
router.use(require('./member.routes'));
router.use(require('./cycle.routes'));
router.use(require('./payment.routes'));
router.use(require('./dashboard.routes'));
router.use(require('./plan.routes'));
router.use(require('./invoice.routes'));

module.exports = router;

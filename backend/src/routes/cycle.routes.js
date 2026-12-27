const express = require('express');
const router = express.Router();
const cycle = require('../controllers/cycle.controller');
const { authenticate } = require('../middleware/auth');
const routes = require('../constants/routes');

router.get(routes.groups.cycles, authenticate, cycle.listCycles);
router.get(routes.cycles.get, authenticate, cycle.getCycle);
router.patch(routes.cycles.status, authenticate, cycle.setCycleStatus);
router.post(routes.cycles.autoAssign, authenticate, cycle.autoAssign);

router.get(routes.months.beneficiaries, authenticate, cycle.listMonthBeneficiaries);
router.post(routes.months.beneficiaries, authenticate, cycle.assignBeneficiaries);
router.patch(routes.beneficiaries.confirm, authenticate, cycle.confirmBeneficiary);

module.exports = router;


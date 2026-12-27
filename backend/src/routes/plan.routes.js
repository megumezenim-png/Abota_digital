const express = require('express');
const router = express.Router();
const plan = require('../controllers/plan.controller');
const cinetpay = require('../controllers/cinetpay.controller');
const stripe = require('../controllers/stripe.controller');
const { authenticate } = require('../middleware/auth');
const routes = require('../constants/routes');

router.get(routes.plans.list, authenticate, plan.listPlans);
router.post(routes.plans.checkout, authenticate, cinetpay.checkout);
router.post(routes.subscription.cancel, authenticate, cinetpay.cancel);
router.post(routes.subscription.portal, authenticate, stripe.portal);

module.exports = router;
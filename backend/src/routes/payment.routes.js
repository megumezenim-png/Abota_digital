const express = require('express');
const router = express.Router();
const payment = require('../controllers/payment.controller');
const { authenticate } = require('../middleware/auth');
const routes = require('../constants/routes');

router.get(routes.months.payments, authenticate, payment.listMonthPayments);
router.post(routes.payments.create, authenticate, payment.recordPayment);

module.exports = router;


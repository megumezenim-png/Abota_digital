const express = require('express');
const router = express.Router();
const invoice = require('../controllers/invoice.controller');
const { authenticate } = require('../middleware/auth');
const routes = require('../constants/routes');

router.get(routes.invoices.list, authenticate, invoice.listInvoices);

module.exports = router;

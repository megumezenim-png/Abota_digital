const pool = require('../config/db');

// Lista as faturas do utilizador autenticado
exports.listInvoices = async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM invoices WHERE user_id = ? ORDER BY created_at DESC',
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
};

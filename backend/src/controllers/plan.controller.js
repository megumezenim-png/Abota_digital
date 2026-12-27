const pool = require('../config/db');

// Lista os planos de assinatura
exports.listPlans = async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM plans ORDER BY sort_order ASC');
    res.json(rows);
  } catch (err) {
    next(err);
  }
};


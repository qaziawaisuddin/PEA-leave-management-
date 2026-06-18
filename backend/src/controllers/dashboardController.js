// backend/src/controllers/dashboardController.js

const pool = require('../config/db');

async function getDashboardStats(req, res, next) {
  try {
    const totals = await pool.query(`
      SELECT
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE status = 'approved') AS approved,
        COUNT(*) FILTER (WHERE status = 'rejected') AS rejected,
        COUNT(*) FILTER (WHERE status = 'pending')  AS pending
      FROM leave_requests
    `);

    const byCategory = await pool.query(`
      SELECT leave_category, COUNT(*) AS count
      FROM leave_requests
      GROUP BY leave_category
      ORDER BY count DESC
    `);

    const monthlyTrend = await pool.query(`
      SELECT to_char(date_trunc('month', leave_start_date), 'YYYY-MM') AS month,
             COUNT(*) AS count
      FROM leave_requests
      WHERE leave_start_date >= (CURRENT_DATE - INTERVAL '12 months')
      GROUP BY 1
      ORDER BY 1
    `);

    res.json({
      totals: totals.rows[0],
      byCategory: byCategory.rows,
      monthlyTrend: monthlyTrend.rows,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getDashboardStats };

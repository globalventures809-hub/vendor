const { authenticateToken } = require('./auth');

// Admin email - set this to your admin email
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'collinsrono359@gmail.com';

const isAdmin = async (req, res, next) => {
    try {
        // First authenticate the token
        await new Promise((resolve, reject) => {
            authenticateToken(req, res, (err) => {
                if (err) reject(err);
                else resolve();
            });
        });

        // Check if user is admin
        const pool = req.app.locals.pool;
        const user = await pool.query('SELECT email FROM users WHERE id = $1', [req.user.userId]);
        
        if (user.rows.length === 0 || user.rows[0].email !== ADMIN_EMAIL) {
            return res.status(403).json({ error: 'Admin access required' });
        }

        next();
    } catch (error) {
        return res.status(401).json({ error: 'Authentication required' });
    }
};

module.exports = { isAdmin };

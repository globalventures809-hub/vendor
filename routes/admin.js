const express = require('express');
const nodemailer = require('nodemailer');
const { body, validationResult } = require('express-validator');
const { isAdmin } = require('../middleware/admin');
const { getEmailTemplate } = require('../utils/emailTemplates');
const router = express.Router();

// Email transporter
let transporter;
try {
    transporter = nodemailer.createTransport({
        service: process.env.EMAIL_SERVICE,
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS
        }
    });
} catch (error) {
    console.error('Email transporter initialization error:', error);
    transporter = null;
}

// Suspend seller
router.post('/suspend-seller', isAdmin, [
    body('userId').isInt(),
    body('reason').notEmpty().trim(),
    body('details').optional().trim(),
    body('appealDays').optional().isInt({ min: 1, max: 30 })
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { userId, reason, details, appealDays = 7 } = req.body;
        const pool = req.app.locals.pool;
        const io = req.app.locals.io;

        // Get user info
        const userResult = await pool.query(
            'SELECT email, full_name FROM users WHERE id = $1',
            [userId]
        );

        if (userResult.rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        const user = userResult.rows[0];
        const suspendedAt = new Date();
        const appealUntil = new Date(suspendedAt.getTime() + appealDays * 24 * 60 * 60 * 1000);

        // Update user status - add suspended column if not exists
        await pool.query(`
            ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended BOOLEAN DEFAULT FALSE;
            ALTER TABLE users ADD COLUMN IF NOT EXISTS suspension_reason TEXT;
            ALTER TABLE users ADD COLUMN IF NOT EXISTS suspension_details TEXT;
            ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMP;
            ALTER TABLE users ADD COLUMN IF NOT EXISTS appeal_until TIMESTAMP;
        `);

        await pool.query(
            `UPDATE users SET 
                suspended = TRUE,
                suspension_reason = $1,
                suspension_details = $2,
                suspended_at = $3,
                appeal_until = $4
             WHERE id = $5`,
            [reason, details || null, suspendedAt, appealUntil, userId]
        );

        // Hide user's products
        await pool.query(
            'UPDATE products SET boosted = FALSE WHERE user_id = $1',
            [userId]
        );

        // Send suspension email
        if (transporter) {
            try {
                const emailHtml = getEmailTemplate('suspension', {
                    fullName: user.full_name,
                    reason,
                    details,
                    suspendedAt,
                    appealUntil,
                    frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000'
                });

                await transporter.sendMail({
                    from: process.env.EMAIL_USER,
                    to: user.email,
                    cc: process.env.ADMIN_EMAIL || 'collinsrono359@gmail.com',
                    subject: '⚠️ Your Globex Account Has Been Suspended',
                    html: emailHtml
                });
            } catch (emailError) {
                console.error('Email send error:', emailError);
            }
        }

        // Emit real-time notification
        io.to(`user-${userId}`).emit('account-suspended', {
            reason,
            details,
            appealUntil: appealUntil.toISOString()
        });

        // Notify all admins
        io.emit('admin-action', {
            type: 'seller-suspended',
            userId,
            adminId: req.user.userId
        });

        res.json({
            message: 'Seller suspended successfully',
            suspended: true,
            appealUntil: appealUntil.toISOString()
        });
    } catch (error) {
        console.error('Suspend seller error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Unsuspend seller
router.post('/unsuspend-seller', isAdmin, [
    body('userId').isInt()
], async (req, res) => {
    try {
        const { userId } = req.body;
        const pool = req.app.locals.pool;
        const io = req.app.locals.io;

        await pool.query(
            `UPDATE users SET 
                suspended = FALSE,
                suspension_reason = NULL,
                suspension_details = NULL,
                suspended_at = NULL,
                appeal_until = NULL
             WHERE id = $1`,
            [userId]
        );

        // Emit real-time notification
        io.to(`user-${userId}`).emit('account-unsuspended', {});

        res.json({ message: 'Seller unsuspended successfully' });
    } catch (error) {
        console.error('Unsuspend seller error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get suspended sellers
router.get('/suspended-sellers', isAdmin, async (req, res) => {
    try {
        const pool = req.app.locals.pool;
        const result = await pool.query(
            `SELECT id, email, full_name, suspended_at, appeal_until, suspension_reason 
             FROM users 
             WHERE suspended = TRUE 
             ORDER BY suspended_at DESC`
        );

        res.json({ sellers: result.rows });
    } catch (error) {
        console.error('Get suspended sellers error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;

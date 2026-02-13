const express = require('express');
const nodemailer = require('nodemailer');
const { body, validationResult } = require('express-validator');
const { authenticateToken } = require('../middleware/auth');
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

// Initialize appeals table
async function initAppealsTable(pool) {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS appeals (
            id SERIAL PRIMARY KEY,
            user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
            suspension_reason TEXT,
            appeal_text TEXT NOT NULL,
            evidence_urls TEXT[],
            status VARCHAR(50) DEFAULT 'pending',
            admin_response TEXT,
            reviewed_by INTEGER REFERENCES users(id),
            reviewed_at TIMESTAMP,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `);
}

// Submit appeal
router.post('/submit', authenticateToken, [
    body('appealText').notEmpty().trim().isLength({ min: 50 }),
    body('evidenceUrls').optional().isArray()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { appealText, evidenceUrls } = req.body;
        const pool = req.app.locals.pool;
        const io = req.app.locals.io;

        await initAppealsTable(pool);

        // Check if user is suspended
        const userResult = await pool.query(
            'SELECT suspended, appeal_until, suspension_reason FROM users WHERE id = $1',
            [req.user.userId]
        );

        if (userResult.rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        const user = userResult.rows[0];

        if (!user.suspended) {
            return res.status(400).json({ error: 'Your account is not suspended' });
        }

        if (user.appeal_until && new Date(user.appeal_until) < new Date()) {
            return res.status(400).json({ error: 'Appeal deadline has passed' });
        }

        // Check if appeal already exists
        const existingAppeal = await pool.query(
            'SELECT id FROM appeals WHERE user_id = $1 AND status = $2',
            [req.user.userId, 'pending']
        );

        if (existingAppeal.rows.length > 0) {
            return res.status(400).json({ error: 'You already have a pending appeal' });
        }

        // Create appeal
        const appealResult = await pool.query(
            `INSERT INTO appeals (user_id, suspension_reason, appeal_text, evidence_urls, status)
             VALUES ($1, $2, $3, $4, 'pending')
             RETURNING *`,
            [req.user.userId, user.suspension_reason, appealText, evidenceUrls || []]
        );

        const appeal = appealResult.rows[0];

        // Get user info for email
        const userInfo = await pool.query(
            'SELECT email, full_name FROM users WHERE id = $1',
            [req.user.userId]
        );

        // Send confirmation email
        if (transporter && userInfo.rows.length > 0) {
            try {
                const emailHtml = getEmailTemplate('appeal-received', {
                    fullName: userInfo.rows[0].full_name,
                    appealId: appeal.id,
                    frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000'
                });

                await transporter.sendMail({
                    from: process.env.EMAIL_USER,
                    to: userInfo.rows[0].email,
                    cc: process.env.ADMIN_EMAIL || 'collinsrono359@gmail.com',
                    subject: '📝 Your Appeal Has Been Received - Globex',
                    html: emailHtml
                });
            } catch (emailError) {
                console.error('Email send error:', emailError);
            }
        }

        // Notify admins
        io.emit('new-appeal', {
            appealId: appeal.id,
            userId: req.user.userId,
            timestamp: new Date().toISOString()
        });

        res.status(201).json({
            message: 'Appeal submitted successfully',
            appeal: {
                id: appeal.id,
                status: appeal.status,
                createdAt: appeal.created_at
            }
        });
    } catch (error) {
        console.error('Submit appeal error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get user's appeals
router.get('/my-appeals', authenticateToken, async (req, res) => {
    try {
        const pool = req.app.locals.pool;
        await initAppealsTable(pool);

        const result = await pool.query(
            'SELECT * FROM appeals WHERE user_id = $1 ORDER BY created_at DESC',
            [req.user.userId]
        );

        res.json({ appeals: result.rows });
    } catch (error) {
        console.error('Get appeals error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;

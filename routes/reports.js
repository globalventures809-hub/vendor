const express = require('express');
const nodemailer = require('nodemailer');
const { body, validationResult } = require('express-validator');
const { authenticateToken } = require('../middleware/auth');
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

// Submit report
router.post('/', [
    body('productId').isInt(),
    body('reason').notEmpty().trim(),
    body('details').optional().trim()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { productId, reason, details } = req.body;
        const pool = req.app.locals.pool;
        const io = req.app.locals.io;

        // Get product and seller info
        const productResult = await pool.query(
            `SELECT p.*, u.email as seller_email, u.full_name as seller_name
             FROM products p
             JOIN users u ON p.user_id = u.id
             WHERE p.id = $1`,
            [productId]
        );

        if (productResult.rows.length === 0) {
            return res.status(404).json({ error: 'Product not found' });
        }

        const product = productResult.rows[0];
        const reporterEmail = req.user ? req.user.email : 'anonymous';

        // Create report
        const reportResult = await pool.query(
            `INSERT INTO reports (product_id, reporter_email, reason, details, seller_email, status)
             VALUES ($1, $2, $3, $4, $5, 'pending')
             RETURNING *`,
            [productId, reporterEmail, reason, details || null, product.seller_email]
        );

        // Send notification email to admin
        if (transporter) {
            try {
                await transporter.sendMail({
                    from: process.env.EMAIL_USER,
                    to: process.env.EMAIL_USER,
                    subject: `New Report: ${reason} - Product #${productId}`,
                    html: `
                        <h2>New Report Submitted</h2>
                        <p><strong>Reason:</strong> ${reason}</p>
                        <p><strong>Product:</strong> ${product.title}</p>
                        <p><strong>Seller:</strong> ${product.seller_name} (${product.seller_email})</p>
                        <p><strong>Reporter:</strong> ${reporterEmail}</p>
                        ${details ? `<p><strong>Details:</strong> ${details}</p>` : ''}
                        <p><strong>Report ID:</strong> ${reportResult.rows[0].id}</p>
                    `
                });
            } catch (emailError) {
                console.error('Email send error:', emailError);
            }
        }

        // Emit real-time notification to admins (if any connected)
        io.emit('new-report', {
            reportId: reportResult.rows[0].id,
            productId: parseInt(productId),
            reason,
            timestamp: new Date().toISOString()
        });

        res.status(201).json({
            message: 'Report submitted successfully. We will review it shortly.',
            reportId: reportResult.rows[0].id
        });
    } catch (error) {
        console.error('Submit report error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get reports (admin only - add admin check in production)
router.get('/', authenticateToken, async (req, res) => {
    try {
        const pool = req.app.locals.pool;
        const result = await pool.query(
            `SELECT r.*, p.title as product_title, p.user_id as seller_id
             FROM reports r
             JOIN products p ON r.product_id = p.id
             ORDER BY r.created_at DESC
             LIMIT 50`
        );

        res.json({ reports: result.rows });
    } catch (error) {
        console.error('Get reports error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;

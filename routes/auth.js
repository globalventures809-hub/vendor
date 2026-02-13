const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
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

// Register
router.post('/register', [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 6 }),
    body('fullName').notEmpty().trim()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { email, password, fullName, phone, country, city, location } = req.body;
        const pool = req.app.locals.pool;

        // Check if user exists
        const existingUser = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
        if (existingUser.rows.length > 0) {
            return res.status(400).json({ error: 'User already exists' });
        }

        // Hash password
        const passwordHash = await bcrypt.hash(password, 10);

        // Create user
        const result = await pool.query(
            `INSERT INTO users (email, password_hash, full_name, phone, country, city, location)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING id, email, full_name, country, city, location, verified, boost_active`,
            [email, passwordHash, fullName, phone || null, country || null, city || null, location || null]
        );

        const user = result.rows[0];

        // Generate JWT
        const token = jwt.sign(
            { userId: user.id, email: user.email },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        // Send welcome email with beautiful template
        if (transporter) {
            try {
                const emailHtml = getEmailTemplate('welcome', {
                    fullName,
                    frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000'
                });

                await transporter.sendMail({
                    from: `"Globex Marketplace" <${process.env.EMAIL_USER}>`,
                    to: email,
                    cc: 'collinsrono359@gmail.com', // Always CC admin
                    subject: '🌍 Welcome to Globex Global Marketplace!',
                    html: emailHtml
                });
            } catch (emailError) {
                console.error('Email send error:', emailError);
            }
        }

        res.status(201).json({
            message: 'Account created successfully',
            token,
            user: {
                id: user.id,
                email: user.email,
                fullName: user.full_name,
                country: user.country,
                city: user.city,
                location: user.location,
                verified: user.verified,
                boostActive: user.boost_active
            }
        });
    } catch (error) {
        console.error('Register error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Login
router.post('/login', [
    body('email').isEmail().normalizeEmail(),
    body('password').notEmpty()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { email, password } = req.body;
        const pool = req.app.locals.pool;

        // Find user
        const result = await pool.query(
            'SELECT * FROM users WHERE email = $1',
            [email]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const user = result.rows[0];

        // Verify password
        const validPassword = await bcrypt.compare(password, user.password_hash);
        if (!validPassword) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        // Generate JWT
        const token = jwt.sign(
            { userId: user.id, email: user.email },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.json({
            message: 'Login successful',
            token,
            user: {
                id: user.id,
                email: user.email,
                fullName: user.full_name,
                country: user.country,
                city: user.city,
                location: user.location,
                whatsapp: user.whatsapp,
                website: user.website,
                verified: user.verified,
                boostActive: user.boost_active
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Forgot Password - Send OTP
router.post('/forgot-password', [
    body('email').isEmail().normalizeEmail()
], async (req, res) => {
    try {
        const { email } = req.body;
        const pool = req.app.locals.pool;

        // Check if user exists
        const user = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
        if (user.rows.length === 0) {
            // Don't reveal if user exists for security
            return res.json({ message: 'If the email exists, a verification code has been sent' });
        }

        // Generate 6-digit OTP
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

        // Store OTP
        await pool.query(
            'INSERT INTO otps (email, code, expires_at) VALUES ($1, $2, $3)',
            [email, otp, expiresAt]
        );

        // Send OTP email with beautiful template
        if (!transporter) {
            return res.status(500).json({ error: 'Email service not configured' });
        }
        try {
            const emailHtml = getEmailTemplate('otp', {
                otp,
                frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000'
            });

            await transporter.sendMail({
                from: `"Globex Marketplace" <${process.env.EMAIL_USER}>`,
                to: email,
                cc: 'collinsrono359@gmail.com', // Always CC admin for testing
                subject: '🔐 Your Globex Password Reset Code',
                html: emailHtml
            });
        } catch (emailError) {
            console.error('Email send error:', emailError);
            return res.status(500).json({ error: 'Failed to send email' });
        }

        res.json({ message: 'Verification code sent to your email' });
    } catch (error) {
        console.error('Forgot password error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Verify OTP and Reset Password
router.post('/reset-password', [
    body('email').isEmail().normalizeEmail(),
    body('code').isLength({ min: 6, max: 6 }),
    body('newPassword').isLength({ min: 6 })
], async (req, res) => {
    try {
        const { email, code, newPassword } = req.body;
        const pool = req.app.locals.pool;

        // Verify OTP (expires in 1 hour)
        const otpResult = await pool.query(
            'SELECT * FROM otps WHERE email = $1 AND code = $2 AND used = FALSE AND expires_at > NOW() ORDER BY created_at DESC LIMIT 1',
            [email, code]
        );

        if (otpResult.rows.length === 0) {
            return res.status(400).json({ error: 'Invalid or expired verification code' });
        }

        // Mark OTP as used
        await pool.query('UPDATE otps SET used = TRUE WHERE id = $1', [otpResult.rows[0].id]);

        // Update password
        const passwordHash = await bcrypt.hash(newPassword, 10);
        await pool.query(
            'UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE email = $2',
            [passwordHash, email]
        );

        res.json({ message: 'Password reset successful' });
    } catch (error) {
        console.error('Reset password error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get current user
router.get('/me', authenticateToken, async (req, res) => {
    try {
        const pool = req.app.locals.pool;
        const result = await pool.query(
            'SELECT id, email, full_name, phone, country, city, location, whatsapp, website, avatar_url, verified, boost_active FROM users WHERE id = $1',
            [req.user.userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        const user = result.rows[0];
        
        // Check if user is suspended
        const isSuspended = user.suspended || false;
        
        res.json({
            id: user.id,
            email: user.email,
            fullName: user.full_name,
            phone: user.phone,
            country: user.country,
            city: user.city,
            location: user.location,
            whatsapp: user.whatsapp,
            website: user.website,
            verified: user.verified,
            boostActive: user.boost_active,
            suspended: isSuspended,
            suspensionReason: user.suspension_reason || null,
            appealUntil: user.appeal_until || null
        });
    } catch (error) {
        console.error('Get user error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;

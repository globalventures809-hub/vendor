const express = require('express');
const multer = require('multer');
const { body, validationResult } = require('express-validator');
const { authenticateToken } = require('../middleware/auth');
const router = express.Router();

// Configure multer for avatar upload
const storage = multer.memoryStorage();
const upload = multer({
    storage: storage,
    limits: { fileSize: 2 * 1024 * 1024 }, // 2MB limit
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Only image files are allowed'));
        }
    }
});

// Get user profile
router.get('/profile', authenticateToken, async (req, res) => {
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
            avatarUrl: user.avatar_url,
            verified: user.verified,
            boostActive: user.boost_active
        });
    } catch (error) {
        console.error('Get profile error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Update user profile
router.put('/profile', authenticateToken, [
    body('fullName').optional().trim(),
    body('phone').optional().trim(),
    body('country').optional().trim(),
    body('city').optional().trim(),
    body('location').optional().trim(),
    body('whatsapp').optional().trim(),
    body('website').optional().isURL()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { fullName, phone, country, city, location, whatsapp, website } = req.body;
        const pool = req.app.locals.pool;
        const io = req.app.locals.io;

        const updates = [];
        const params = [];
        let paramCount = 0;

        if (fullName !== undefined) {
            updates.push(`full_name = $${++paramCount}`);
            params.push(fullName);
        }
        if (phone !== undefined) {
            updates.push(`phone = $${++paramCount}`);
            params.push(phone);
        }
        if (country !== undefined) {
            updates.push(`country = $${++paramCount}`);
            params.push(country);
        }
        if (city !== undefined) {
            updates.push(`city = $${++paramCount}`);
            params.push(city);
        }
        if (location !== undefined) {
            updates.push(`location = $${++paramCount}`);
            params.push(location);
        }
        if (whatsapp !== undefined) {
            updates.push(`whatsapp = $${++paramCount}`);
            params.push(whatsapp);
        }
        if (website !== undefined) {
            updates.push(`website = $${++paramCount}`);
            params.push(website);
        }

        if (updates.length === 0) {
            return res.status(400).json({ error: 'No fields to update' });
        }

        updates.push(`updated_at = CURRENT_TIMESTAMP`);
        params.push(req.user.userId);

        const result = await pool.query(
            `UPDATE users SET ${updates.join(', ')} WHERE id = $${++paramCount} RETURNING *`,
            params
        );

        // Emit real-time update
        io.to(`user-${req.user.userId}`).emit('profile-updated', {
            userId: req.user.userId
        });

        const user = result.rows[0];
        res.json({
            message: 'Profile updated successfully',
            user: {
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
                boostActive: user.boost_active
            }
        });
    } catch (error) {
        console.error('Update profile error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Upload avatar
router.post('/avatar', authenticateToken, upload.single('avatar'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No image file provided' });
        }

        const pool = req.app.locals.pool;
        const io = req.app.locals.io;

        // Convert to base64 (in production, use cloud storage)
        const avatarUrl = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;

        await pool.query(
            'UPDATE users SET avatar_url = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
            [avatarUrl, req.user.userId]
        );

        // Emit real-time update
        io.to(`user-${req.user.userId}`).emit('avatar-updated', {
            userId: req.user.userId,
            avatarUrl
        });

        res.json({
            message: 'Avatar updated successfully',
            avatarUrl
        });
    } catch (error) {
        console.error('Upload avatar error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get user's dashboard stats
router.get('/dashboard/stats', authenticateToken, async (req, res) => {
    try {
        const pool = req.app.locals.pool;

        const [productsResult, viewsResult, reportsResult] = await Promise.all([
            pool.query('SELECT COUNT(*) as count FROM products WHERE user_id = $1', [req.user.userId]),
            pool.query('SELECT SUM(views) as total FROM products WHERE user_id = $1', [req.user.userId]),
            pool.query('SELECT COUNT(*) as count FROM reports WHERE seller_email = (SELECT email FROM users WHERE id = $1)', [req.user.userId])
        ]);

        res.json({
            totalProducts: parseInt(productsResult.rows[0].count) || 0,
            totalViews: parseInt(viewsResult.rows[0].total) || 0,
            reports: parseInt(reportsResult.rows[0].count) || 0
        });
    } catch (error) {
        console.error('Get dashboard stats error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;

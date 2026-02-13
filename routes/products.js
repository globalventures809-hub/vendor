const express = require('express');
const multer = require('multer');
const { body, validationResult, query } = require('express-validator');
const { authenticateToken } = require('../middleware/auth');
const router = express.Router();

// Configure multer for image uploads
const storage = multer.memoryStorage();
const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Only image files are allowed'));
        }
    }
});

// Get all products with filters
router.get('/', [
    query('category').optional().trim(),
    query('search').optional().trim(),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 })
], async (req, res) => {
    try {
        const { category, search, page = 1, limit = 20 } = req.query;
        const pool = req.app.locals.pool;
        const io = req.app.locals.io;

        let query = `
            SELECT p.*, 
                   u.full_name as seller_name,
                   u.country as seller_country,
                   u.city as seller_city,
                   u.whatsapp as seller_whatsapp,
                   u.email as seller_email,
                   u.verified as seller_verified,
                   u.boost_active as seller_boosted,
                   u.suspended as seller_suspended
            FROM products p
            JOIN users u ON p.user_id = u.id
            WHERE u.suspended = FALSE
        `;
        const params = [];
        let paramCount = 0;

        if (category && category !== 'all') {
            paramCount++;
            query += ` AND p.category = $${paramCount}`;
            params.push(category);
        }

        if (search) {
            paramCount++;
            query += ` AND (p.title ILIKE $${paramCount} OR p.description ILIKE $${paramCount} OR u.full_name ILIKE $${paramCount} OR u.country ILIKE $${paramCount} OR u.city ILIKE $${paramCount})`;
            params.push(`%${search}%`);
        }

        query += ` ORDER BY p.boosted DESC, p.created_at DESC LIMIT $${++paramCount} OFFSET $${++paramCount}`;
        params.push(parseInt(limit), (parseInt(page) - 1) * parseInt(limit));

        const result = await pool.query(query, params);

        // Format products
        const products = result.rows.map(row => ({
            id: row.id,
            title: row.title,
            description: row.description,
            price: parseFloat(row.price),
            currency: row.currency,
            category: row.category,
            condition: row.condition,
            images: row.images || [],
            boosted: row.boosted,
            views: row.views,
            seller: {
                name: row.seller_name,
                country: row.seller_country,
                city: row.seller_city,
                whatsapp: row.seller_whatsapp,
                email: row.seller_email,
                verified: row.seller_verified,
                boosted: row.seller_boosted
            },
            createdAt: row.created_at
        }));

        res.json({ products, page: parseInt(page), limit: parseInt(limit) });
    } catch (error) {
        console.error('Get products error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get single product
router.get('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const pool = req.app.locals.pool;

        // Increment views
        await pool.query('UPDATE products SET views = views + 1 WHERE id = $1', [id]);

        const result = await pool.query(
            `SELECT p.*, 
                    u.full_name as seller_name,
                    u.country as seller_country,
                    u.city as seller_city,
                    u.whatsapp as seller_whatsapp,
                    u.email as seller_email,
                    u.verified as seller_verified,
                    u.boost_active as seller_boosted,
                    u.avatar_url as seller_avatar
             FROM products p
             JOIN users u ON p.user_id = u.id
             WHERE p.id = $1`,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Product not found' });
        }

        const row = result.rows[0];
        const product = {
            id: row.id,
            title: row.title,
            description: row.description,
            price: parseFloat(row.price),
            currency: row.currency,
            category: row.category,
            condition: row.condition,
            images: row.images || [],
            boosted: row.boosted,
            views: row.views,
            seller: {
                name: row.seller_name,
                country: row.seller_country,
                city: row.seller_city,
                whatsapp: row.seller_whatsapp,
                email: row.seller_email,
                verified: row.seller_verified,
                boosted: row.seller_boosted,
                avatar: row.seller_avatar
            },
            createdAt: row.created_at
        };

        res.json(product);
    } catch (error) {
        console.error('Get product error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Create product
router.post('/', authenticateToken, upload.array('images', 5), [
    body('title').notEmpty().trim(),
    body('price').isFloat({ min: 0 }),
    body('currency').notEmpty(),
    body('category').notEmpty()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { title, description, price, currency, category, condition, boost } = req.body;
        const pool = req.app.locals.pool;
        const io = req.app.locals.io;

        // Check if user is suspended
        const userCheck = await pool.query(
            'SELECT suspended, appeal_until FROM users WHERE id = $1',
            [req.user.userId]
        );

        if (userCheck.rows.length > 0 && userCheck.rows[0].suspended) {
            const appealUntil = userCheck.rows[0].appeal_until;
            const canAppeal = !appealUntil || new Date(appealUntil) > new Date();
            
            return res.status(403).json({ 
                error: 'Your account is suspended. You cannot create products.',
                suspended: true,
                canAppeal,
                appealUntil: appealUntil || null
            });
        }

        // Process images (in production, upload to cloud storage)
        const images = req.files ? req.files.map(file => {
            // Convert to base64 for now (in production, use cloud storage)
            return `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
        }) : [];

        const result = await pool.query(
            `INSERT INTO products (user_id, title, description, price, currency, category, condition, images, boosted)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
             RETURNING *`,
            [req.user.userId, title, description || null, price, currency, category, condition || 'new', images, boost === 'true' || boost === true]
        );

        const product = result.rows[0];

        // Emit real-time update
        io.emit('new-product', {
            id: product.id,
            title: product.title,
            price: product.price,
            currency: product.currency
        });

        res.status(201).json({
            message: 'Product created successfully',
            product: {
                id: product.id,
                title: product.title,
                price: parseFloat(product.price),
                currency: product.currency,
                category: product.category
            }
        });
    } catch (error) {
        console.error('Create product error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Update product
router.put('/:id', authenticateToken, upload.array('images', 5), async (req, res) => {
    try {
        const { id } = req.params;
        const pool = req.app.locals.pool;
        const io = req.app.locals.io;

        // Check ownership
        const productCheck = await pool.query('SELECT user_id FROM products WHERE id = $1', [id]);
        if (productCheck.rows.length === 0) {
            return res.status(404).json({ error: 'Product not found' });
        }
        if (productCheck.rows[0].user_id !== req.user.userId) {
            return res.status(403).json({ error: 'Not authorized' });
        }

        // Handle FormData fields
        const title = req.body.title;
        const description = req.body.description;
        const price = req.body.price;
        const currency = req.body.currency;
        const category = req.body.category;
        const condition = req.body.condition;
        const boost = req.body.boost;

        const updates = [];
        const params = [];
        let paramCount = 0;

        if (title) {
            updates.push(`title = $${++paramCount}`);
            params.push(title);
        }
        if (description !== undefined) {
            updates.push(`description = $${++paramCount}`);
            params.push(description);
        }
        if (price) {
            updates.push(`price = $${++paramCount}`);
            params.push(parseFloat(price));
        }
        if (currency) {
            updates.push(`currency = $${++paramCount}`);
            params.push(currency);
        }
        if (category) {
            updates.push(`category = $${++paramCount}`);
            params.push(category);
        }
        if (condition) {
            updates.push(`condition = $${++paramCount}`);
            params.push(condition);
        }
        if (boost !== undefined) {
            updates.push(`boosted = $${++paramCount}`);
            params.push(boost === 'true' || boost === true);
        }
        if (req.files && req.files.length > 0) {
            const images = req.files.map(file => 
                `data:${file.mimetype};base64,${file.buffer.toString('base64')}`
            );
            updates.push(`images = $${++paramCount}`);
            params.push(images);
        }

        if (updates.length === 0) {
            return res.status(400).json({ error: 'No fields to update' });
        }

        updates.push(`updated_at = CURRENT_TIMESTAMP`);
        params.push(id);

        const result = await pool.query(
            `UPDATE products SET ${updates.join(', ')} WHERE id = $${++paramCount} RETURNING *`,
            params
        );

        // Emit real-time update
        io.emit('product-updated', { id: parseInt(id) });

        res.json({
            message: 'Product updated successfully',
            product: result.rows[0]
        });
    } catch (error) {
        console.error('Update product error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Delete product
router.delete('/:id', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        const pool = req.app.locals.pool;
        const io = req.app.locals.io;

        // Check ownership
        const productCheck = await pool.query('SELECT user_id FROM products WHERE id = $1', [id]);
        if (productCheck.rows.length === 0) {
            return res.status(404).json({ error: 'Product not found' });
        }
        if (productCheck.rows[0].user_id !== req.user.userId) {
            return res.status(403).json({ error: 'Not authorized' });
        }

        await pool.query('DELETE FROM products WHERE id = $1', [id]);

        // Emit real-time update
        io.emit('product-deleted', { id: parseInt(id) });

        res.json({ message: 'Product deleted successfully' });
    } catch (error) {
        console.error('Delete product error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get user's products
router.get('/user/my-products', authenticateToken, async (req, res) => {
    try {
        const pool = req.app.locals.pool;
        const result = await pool.query(
            'SELECT * FROM products WHERE user_id = $1 ORDER BY created_at DESC',
            [req.user.userId]
        );

        const products = result.rows.map(row => ({
            id: row.id,
            title: row.title,
            description: row.description,
            price: parseFloat(row.price),
            currency: row.currency,
            category: row.category,
            condition: row.condition,
            images: row.images || [],
            boosted: row.boosted,
            views: row.views,
            createdAt: row.created_at
        }));

        res.json({ products });
    } catch (error) {
        console.error('Get user products error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;

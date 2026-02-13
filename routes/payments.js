const express = require('express');
const axios = require('axios');
const { body, validationResult } = require('express-validator');
const { authenticateToken } = require('../middleware/auth');
const router = express.Router();

// Pesapal API base URL
const PESAPAL_BASE_URL = process.env.PESAPAL_ENVIRONMENT === 'LIVE' 
    ? 'https://pay.pesapal.com/v3'
    : 'https://cybqa.pesapal.com/pesapalv3';

// Generate Pesapal access token
async function getPesapalToken() {
    try {
        const response = await axios.post(
            `${PESAPAL_BASE_URL}/api/Auth/RequestToken`,
            {
                consumer_key: process.env.PESAPAL_KEY,
                consumer_secret: process.env.PESAPAL_SECRET
            },
            {
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                }
            }
        );
        return response.data.token;
    } catch (error) {
        console.error('Pesapal token error:', error.response?.data || error.message);
        throw error;
    }
}

// Create payment order
router.post('/create-order', authenticateToken, [
    body('productId').isInt(),
    body('amount').isFloat({ min: 0.01 }),
    body('currency').notEmpty()
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { productId, amount, currency } = req.body;
        const pool = req.app.locals.pool;
        const io = req.app.locals.io;

        // Get product details
        const productResult = await pool.query(
            'SELECT * FROM products WHERE id = $1',
            [productId]
        );

        if (productResult.rows.length === 0) {
            return res.status(404).json({ error: 'Product not found' });
        }

        const product = productResult.rows[0];

        // Get user details
        const userResult = await pool.query(
            'SELECT email, full_name, phone FROM users WHERE id = $1',
            [req.user.userId]
        );

        if (userResult.rows.length === 0) {
            return res.status(404).json({ error: 'User not found' });
        }

        const user = userResult.rows[0];

        // Get Pesapal token
        const token = await getPesapalToken();

        // Create order data
        const orderData = {
            id: `GLOBEX-${Date.now()}-${req.user.userId}`,
            currency: currency,
            amount: parseFloat(amount),
            description: `Payment for ${product.title}`,
            callback_url: `${process.env.FRONTEND_URL}/payment-callback`,
            notification_id: `${process.env.FRONTEND_URL}/api/payments/ipn`,
            billing_address: {
                email_address: user.email,
                phone_number: user.phone || '',
                country_code: 'KE',
                first_name: user.full_name?.split(' ')[0] || 'User',
                middle_name: '',
                last_name: user.full_name?.split(' ').slice(1).join(' ') || '',
                line_1: '',
                line_2: '',
                city: '',
                state: '',
                postal_code: '',
                zip_code: ''
            }
        };

        // Submit order to Pesapal
        const pesapalResponse = await axios.post(
            `${PESAPAL_BASE_URL}/api/Transactions/SubmitOrderRequest`,
            orderData,
            {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                }
            }
        );

        const orderTrackingId = pesapalResponse.data.order_tracking_id;
        const redirectUrl = pesapalResponse.data.redirect_url;

        // Save order to database
        await pool.query(
            `INSERT INTO orders (user_id, product_id, amount, currency, pesapal_order_tracking_id, status)
             VALUES ($1, $2, $3, $4, $5, 'pending')`,
            [req.user.userId, productId, amount, currency, orderTrackingId]
        );

        // Emit real-time notification
        io.to(`user-${req.user.userId}`).emit('order-created', {
            orderTrackingId,
            amount,
            currency
        });

        res.json({
            message: 'Order created successfully',
            orderTrackingId,
            redirectUrl
        });
    } catch (error) {
        console.error('Create order error:', error.response?.data || error.message);
        res.status(500).json({ 
            error: 'Failed to create order',
            details: error.response?.data || error.message
        });
    }
});

// Payment callback handler
router.get('/callback', async (req, res) => {
    try {
        const { OrderTrackingId, OrderMerchantReference } = req.query;
        
        if (!OrderTrackingId) {
            return res.redirect(`${process.env.FRONTEND_URL}/payment-error`);
        }

        // Get Pesapal token
        const token = await getPesapalToken();

        // Get transaction status
        const statusResponse = await axios.get(
            `${PESAPAL_BASE_URL}/api/Transactions/GetTransactionStatus?OrderTrackingId=${OrderTrackingId}`,
            {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Accept': 'application/json'
                }
            }
        );

        const transactionStatus = statusResponse.data.payment_status_description;

        // Update order status in database
        const pool = req.app.locals.pool;
        const io = req.app.locals.io;

        const orderResult = await pool.query(
            'SELECT * FROM orders WHERE pesapal_order_tracking_id = $1',
            [OrderTrackingId]
        );

        if (orderResult.rows.length > 0) {
            const order = orderResult.rows[0];
            const newStatus = transactionStatus === 'COMPLETED' ? 'completed' : 
                            transactionStatus === 'FAILED' ? 'failed' : 'pending';

            await pool.query(
                'UPDATE orders SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
                [newStatus, order.id]
            );

            // Emit real-time notification
            io.to(`user-${order.user_id}`).emit('payment-status', {
                orderId: order.id,
                status: newStatus,
                orderTrackingId
            });
        }

        if (transactionStatus === 'COMPLETED') {
            return res.redirect(`${process.env.FRONTEND_URL}/payment-success?order=${OrderTrackingId}`);
        } else {
            return res.redirect(`${process.env.FRONTEND_URL}/payment-error?order=${OrderTrackingId}`);
        }
    } catch (error) {
        console.error('Payment callback error:', error.response?.data || error.message);
        return res.redirect(`${process.env.FRONTEND_URL}/payment-error`);
    }
});

// IPN (Instant Payment Notification) handler - Enhanced with logging
router.post('/ipn', async (req, res) => {
    try {
        console.log('📥 Pesapal IPN received:', JSON.stringify(req.body, null, 2));
        
        const { OrderTrackingId, OrderNotificationType } = req.body;

        if (OrderNotificationType === 'CHANGE' && OrderTrackingId) {
            const token = await getPesapalToken();
            const pool = req.app.locals.pool;
            const io = req.app.locals.io;

            // Get transaction status
            const statusResponse = await axios.get(
                `${PESAPAL_BASE_URL}/api/Transactions/GetTransactionStatus?OrderTrackingId=${OrderTrackingId}`,
                {
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Accept': 'application/json'
                    }
                }
            );

            const transactionStatus = statusResponse.data.payment_status_description;
            console.log(`💰 Payment status for ${OrderTrackingId}: ${transactionStatus}`);

            // Update order status
            const orderResult = await pool.query(
                'SELECT * FROM orders WHERE pesapal_order_tracking_id = $1',
                [OrderTrackingId]
            );

            if (orderResult.rows.length > 0) {
                const order = orderResult.rows[0];
                const newStatus = transactionStatus === 'COMPLETED' ? 'completed' : 
                                transactionStatus === 'FAILED' ? 'failed' : 'pending';

                await pool.query(
                    'UPDATE orders SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
                    [newStatus, order.id]
                );

                // Send email notification for completed payments
                if (newStatus === 'completed') {
                    const nodemailer = require('nodemailer');
                    const { getEmailTemplate } = require('../utils/emailTemplates');
                    
                    const transporter = nodemailer.createTransport({
                        service: process.env.EMAIL_SERVICE,
                        auth: {
                            user: process.env.EMAIL_USER,
                            pass: process.env.EMAIL_PASS
                        }
                    });

                    const userResult = await pool.query('SELECT email, full_name FROM users WHERE id = $1', [order.user_id]);
                    const productResult = await pool.query('SELECT title FROM products WHERE id = $1', [order.product_id]);

                    if (userResult.rows.length > 0 && productResult.rows.length > 0) {
                        try {
                            const emailHtml = getEmailTemplate('payment-success', {
                                fullName: userResult.rows[0].full_name,
                                orderId: order.id,
                                amount: order.amount,
                                currency: order.currency,
                                productTitle: productResult.rows[0].title,
                                frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000'
                            });

                            await transporter.sendMail({
                                from: `"Globex Marketplace" <${process.env.EMAIL_USER}>`,
                                to: userResult.rows[0].email,
                                cc: 'collinsrono359@gmail.com',
                                subject: '✅ Payment Successful - Globex',
                                html: emailHtml
                            });
                        } catch (emailError) {
                            console.error('Payment email error:', emailError);
                        }
                    }
                }

                // Emit real-time notification
                io.to(`user-${order.user_id}`).emit('payment-status', {
                    orderId: order.id,
                    status: newStatus,
                    orderTrackingId,
                    amount: order.amount,
                    currency: order.currency
                });

                console.log(`✅ Order ${order.id} updated to status: ${newStatus}`);
            } else {
                console.warn(`⚠️ Order not found for tracking ID: ${OrderTrackingId}`);
            }
        }

        res.status(200).json({ message: 'IPN received and processed' });
    } catch (error) {
        console.error('❌ IPN error:', error.response?.data || error.message);
        // Still return 200 to prevent Pesapal from retrying
        res.status(200).json({ error: 'IPN processing failed but acknowledged' });
    }
});

// Get user's orders
router.get('/my-orders', authenticateToken, async (req, res) => {
    try {
        const pool = req.app.locals.pool;
        const result = await pool.query(
            `SELECT o.*, p.title as product_title, p.images as product_images
             FROM orders o
             JOIN products p ON o.product_id = p.id
             WHERE o.user_id = $1
             ORDER BY o.created_at DESC`,
            [req.user.userId]
        );

        res.json({ orders: result.rows });
    } catch (error) {
        console.error('Get orders error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;

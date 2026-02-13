/**
 * Test Email Sending
 * Tests email templates and sending to collinsrono359@gmail.com
 */

require('dotenv').config();
const nodemailer = require('nodemailer');
const { getEmailTemplate } = require('./utils/emailTemplates');

const transporter = nodemailer.createTransport({
    service: process.env.EMAIL_SERVICE,
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

async function testEmails() {
    console.log('📧 Testing email sending...\n');

    const testEmail = 'collinsrono359@gmail.com';
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';

    // Test 1: Welcome Email
    console.log('1. Testing Welcome Email...');
    try {
        const welcomeHtml = getEmailTemplate('welcome', {
            fullName: 'Collins Rono',
            frontendUrl
        });

        await transporter.sendMail({
            from: `"Globex Marketplace" <${process.env.EMAIL_USER}>`,
            to: testEmail,
            subject: '🌍 Welcome to Globex Global Marketplace!',
            html: welcomeHtml
        });
        console.log('   ✅ Welcome email sent successfully\n');
    } catch (error) {
        console.error('   ❌ Welcome email failed:', error.message, '\n');
    }

    // Test 2: OTP Email
    console.log('2. Testing OTP Email...');
    try {
        const otp = '123456';
        const otpHtml = getEmailTemplate('otp', {
            otp,
            frontendUrl
        });

        await transporter.sendMail({
            from: `"Globex Marketplace" <${process.env.EMAIL_USER}>`,
            to: testEmail,
            subject: '🔐 Your Globex Password Reset Code',
            html: otpHtml
        });
        console.log('   ✅ OTP email sent successfully\n');
    } catch (error) {
        console.error('   ❌ OTP email failed:', error.message, '\n');
    }

    // Test 3: Suspension Email
    console.log('3. Testing Suspension Email...');
    try {
        const suspensionHtml = getEmailTemplate('suspension', {
            fullName: 'Collins Rono',
            reason: 'Violation of Terms of Service',
            details: 'Multiple reports of fraudulent activity',
            suspendedAt: new Date(),
            appealUntil: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            frontendUrl
        });

        await transporter.sendMail({
            from: `"Globex Marketplace" <${process.env.EMAIL_USER}>`,
            to: testEmail,
            subject: '⚠️ Your Globex Account Has Been Suspended',
            html: suspensionHtml
        });
        console.log('   ✅ Suspension email sent successfully\n');
    } catch (error) {
        console.error('   ❌ Suspension email failed:', error.message, '\n');
    }

    // Test 4: Appeal Received Email
    console.log('4. Testing Appeal Received Email...');
    try {
        const appealHtml = getEmailTemplate('appeal-received', {
            fullName: 'Collins Rono',
            appealId: 'APL-12345',
            frontendUrl
        });

        await transporter.sendMail({
            from: `"Globex Marketplace" <${process.env.EMAIL_USER}>`,
            to: testEmail,
            subject: '📝 Your Appeal Has Been Received - Globex',
            html: appealHtml
        });
        console.log('   ✅ Appeal received email sent successfully\n');
    } catch (error) {
        console.error('   ❌ Appeal received email failed:', error.message, '\n');
    }

    // Test 5: Payment Success Email
    console.log('5. Testing Payment Success Email...');
    try {
        const paymentHtml = getEmailTemplate('payment-success', {
            fullName: 'Collins Rono',
            orderId: 'ORD-12345',
            amount: 99.99,
            currency: 'USD',
            productTitle: 'Test Product',
            frontendUrl
        });

        await transporter.sendMail({
            from: `"Globex Marketplace" <${process.env.EMAIL_USER}>`,
            to: testEmail,
            subject: '✅ Payment Successful - Globex',
            html: paymentHtml
        });
        console.log('   ✅ Payment success email sent successfully\n');
    } catch (error) {
        console.error('   ❌ Payment success email failed:', error.message, '\n');
    }

    console.log('✅ Email testing completed!');
    console.log('📬 Check your inbox at:', testEmail);
}

testEmails().catch(console.error);

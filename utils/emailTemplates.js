/**
 * Beautiful Email Templates for Globex Marketplace
 */

const getEmailTemplate = (type, data) => {
    const baseStyle = `
        <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 0; background-color: #f5f7fa; }
            .email-container { max-width: 600px; margin: 0 auto; background-color: #ffffff; }
            .header { background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%); padding: 30px; text-align: center; }
            .header h1 { color: #ffffff; margin: 0; font-size: 28px; font-weight: 700; }
            .content { padding: 40px 30px; color: #374151; line-height: 1.6; }
            .button { display: inline-block; padding: 14px 28px; background: #2563eb; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 20px 0; }
            .button:hover { background: #1d4ed8; }
            .otp-box { background: #f3f4f6; border: 2px dashed #2563eb; padding: 20px; text-align: center; margin: 20px 0; border-radius: 8px; }
            .otp-code { font-size: 32px; font-weight: 700; color: #2563eb; letter-spacing: 8px; font-family: 'Courier New', monospace; }
            .footer { background: #f9fafb; padding: 20px; text-align: center; color: #6b7280; font-size: 12px; }
            .alert { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0; border-radius: 4px; }
            .success { background: #d1fae5; border-left: 4px solid #10b981; }
            .danger { background: #fee2e2; border-left: 4px solid #ef4444; }
        </style>
    `;

    switch (type) {
        case 'welcome':
            return `
                ${baseStyle}
                <div class="email-container">
                    <div class="header">
                        <h1>🌍 Welcome to Globex!</h1>
                    </div>
                    <div class="content">
                        <h2 style="color: #1f2937; margin-top: 0;">Hi ${data.fullName},</h2>
                        <p>Welcome to <strong>Globex Global Marketplace</strong> - your gateway to buying and selling products worldwide!</p>
                        <div class="success">
                            <strong>✓ Your account has been created successfully!</strong>
                        </div>
                        <p>You can now:</p>
                        <ul>
                            <li>📦 List your products for sale</li>
                            <li>🛒 Browse products from sellers worldwide</li>
                            <li>💬 Connect directly with buyers and sellers</li>
                            <li>⚡ Boost your listings for more visibility</li>
                        </ul>
                        <a href="${data.frontendUrl}" class="button">Start Selling Now</a>
                        <p style="margin-top: 30px; color: #6b7280; font-size: 14px;">
                            If you have any questions, feel free to contact our support team.
                        </p>
                    </div>
                    <div class="footer">
                        <p>© ${new Date().getFullYear()} Globex Marketplace. All rights reserved.</p>
                        <p>This is an automated email, please do not reply.</p>
                    </div>
                </div>
            `;

        case 'otp':
            return `
                ${baseStyle}
                <div class="email-container">
                    <div class="header">
                        <h1>🔐 Password Reset Code</h1>
                    </div>
                    <div class="content">
                        <h2 style="color: #1f2937; margin-top: 0;">Hi there,</h2>
                        <p>You requested to reset your password for your Globex account.</p>
                        <div class="otp-box">
                            <p style="margin: 0 0 10px 0; color: #6b7280; font-size: 14px;">Your verification code is:</p>
                            <div class="otp-code">${data.otp}</div>
                        </div>
                        <div class="alert">
                            <strong>⏰ This code will expire in 1 hour.</strong>
                            <p style="margin: 10px 0 0 0; font-size: 13px;">If you didn't request this code, please ignore this email or contact support.</p>
                        </div>
                        <p style="color: #6b7280; font-size: 14px; margin-top: 30px;">
                            For security reasons, never share this code with anyone.
                        </p>
                    </div>
                    <div class="footer">
                        <p>© ${new Date().getFullYear()} Globex Marketplace. All rights reserved.</p>
                        <p>This is an automated email, please do not reply.</p>
                    </div>
                </div>
            `;

        case 'suspension':
            return `
                ${baseStyle}
                <div class="email-container">
                    <div class="header" style="background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);">
                        <h1>⚠️ Account Suspended</h1>
                    </div>
                    <div class="content">
                        <h2 style="color: #1f2937; margin-top: 0;">Hi ${data.fullName},</h2>
                        <div class="danger">
                            <strong>Your Globex seller account has been suspended.</strong>
                        </div>
                        <p><strong>Reason:</strong> ${data.reason}</p>
                        ${data.details ? `<p><strong>Details:</strong> ${data.details}</p>` : ''}
                        <p>Suspension Date: ${new Date(data.suspendedAt).toLocaleString()}</p>
                        ${data.appealUntil ? `<p>You can appeal this suspension until: <strong>${new Date(data.appealUntil).toLocaleString()}</strong></p>` : ''}
                        <div style="background: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
                            <h3 style="margin-top: 0;">What happens now?</h3>
                            <ul>
                                <li>Your products are temporarily hidden from the marketplace</li>
                                <li>You cannot create new listings</li>
                                <li>You can still access your account and appeal</li>
                            </ul>
                        </div>
                        <a href="${data.frontendUrl}/appeal" class="button" style="background: #ef4444;">Submit Appeal</a>
                        <p style="margin-top: 30px; color: #6b7280; font-size: 14px;">
                            If you believe this suspension is a mistake, please submit an appeal with supporting evidence.
                        </p>
                    </div>
                    <div class="footer">
                        <p>© ${new Date().getFullYear()} Globex Marketplace. All rights reserved.</p>
                        <p>This is an automated email, please do not reply.</p>
                    </div>
                </div>
            `;

        case 'appeal-received':
            return `
                ${baseStyle}
                <div class="email-container">
                    <div class="header">
                        <h1>📝 Appeal Received</h1>
                    </div>
                    <div class="content">
                        <h2 style="color: #1f2937; margin-top: 0;">Hi ${data.fullName},</h2>
                        <div class="success">
                            <strong>✓ Your appeal has been received!</strong>
                        </div>
                        <p>We have received your appeal regarding the suspension of your account.</p>
                        <p><strong>Appeal ID:</strong> ${data.appealId}</p>
                        <p><strong>Submitted:</strong> ${new Date().toLocaleString()}</p>
                        <div style="background: #f3f4f6; padding: 20px; border-radius: 8px; margin: 20px 0;">
                            <h3 style="margin-top: 0;">What's next?</h3>
                            <p>Our team will review your appeal within 2-3 business days. You will receive an email notification once a decision has been made.</p>
                        </div>
                        <p style="color: #6b7280; font-size: 14px; margin-top: 30px;">
                            Thank you for your patience.
                        </p>
                    </div>
                    <div class="footer">
                        <p>© ${new Date().getFullYear()} Globex Marketplace. All rights reserved.</p>
                        <p>This is an automated email, please do not reply.</p>
                    </div>
                </div>
            `;

        case 'payment-success':
            return `
                ${baseStyle}
                <div class="email-container">
                    <div class="header" style="background: linear-gradient(135deg, #10b981 0%, #059669 100%);">
                        <h1>✅ Payment Successful</h1>
                    </div>
                    <div class="content">
                        <h2 style="color: #1f2937; margin-top: 0;">Hi ${data.fullName},</h2>
                        <div class="success">
                            <strong>Your payment has been processed successfully!</strong>
                        </div>
                        <p><strong>Order ID:</strong> ${data.orderId}</p>
                        <p><strong>Amount:</strong> ${data.currency} ${data.amount}</p>
                        <p><strong>Product:</strong> ${data.productTitle}</p>
                        <p><strong>Date:</strong> ${new Date().toLocaleString()}</p>
                        <a href="${data.frontendUrl}/orders" class="button" style="background: #10b981;">View Order</a>
                    </div>
                    <div class="footer">
                        <p>© ${new Date().getFullYear()} Globex Marketplace. All rights reserved.</p>
                    </div>
                </div>
            `;

        default:
            return '';
    }
};

module.exports = { getEmailTemplate };

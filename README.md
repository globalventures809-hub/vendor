# Globex Global Marketplace

A full-stack global marketplace application with real-time features, payment integration, and user management.

## Features

- **User Authentication**: Register, login, password reset with OTP
- **Product Management**: Create, read, update, delete products
- **Real-time Updates**: WebSocket integration for live notifications
- **Payment Integration**: Pesapal payment gateway
- **User Profiles**: Manage profile information and avatar
- **Reporting System**: Report products/sellers
- **Search & Filter**: Search products by category, keyword, location

## Tech Stack

### Backend
- Node.js + Express
- PostgreSQL database
- Socket.io for real-time features
- JWT authentication
- Pesapal payment integration
- Nodemailer for emails

### Frontend
- Vanilla JavaScript
- Socket.io client
- Responsive CSS design

## Setup Instructions

### Prerequisites
- Node.js (v14 or higher)
- PostgreSQL database
- npm or yarn

### Installation

1. **Install dependencies:**
```bash
npm install
```

2. **Configure environment variables:**
The `.env` file is already configured with your credentials. Make sure all values are correct.

3. **Start the backend server:**
```bash
npm start
```
Or for development with auto-reload:
```bash
npm run dev
```

The server will start on `http://localhost:5000`

4. **Open the frontend:**
Open `index.html` in your browser or serve it using a local server:
```bash
# Using Python
python -m http.server 3000

# Using Node.js http-server
npx http-server -p 3000
```

Then open `http://localhost:3000` in your browser.

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `POST /api/auth/forgot-password` - Request password reset OTP
- `POST /api/auth/reset-password` - Reset password with OTP
- `GET /api/auth/me` - Get current user (requires auth)

### Products
- `GET /api/products` - Get all products (supports query params: category, search, page, limit)
- `GET /api/products/:id` - Get single product
- `POST /api/products` - Create product (requires auth)
- `PUT /api/products/:id` - Update product (requires auth)
- `DELETE /api/products/:id` - Delete product (requires auth)
- `GET /api/products/user/my-products` - Get user's products (requires auth)

### Users
- `GET /api/users/profile` - Get user profile (requires auth)
- `PUT /api/users/profile` - Update profile (requires auth)
- `POST /api/users/avatar` - Upload avatar (requires auth)
- `GET /api/users/dashboard/stats` - Get dashboard statistics (requires auth)

### Reports
- `POST /api/reports` - Submit a report
- `GET /api/reports` - Get all reports (requires auth)

### Payments
- `POST /api/payments/create-order` - Create Pesapal order (requires auth)
- `GET /api/payments/callback` - Pesapal payment callback
- `POST /api/payments/ipn` - Pesapal IPN handler
- `GET /api/payments/my-orders` - Get user's orders (requires auth)

## Real-time Events (WebSocket)

### Client → Server
- `join-room` - Join user's notification room

### Server → Client
- `new-product` - New product added
- `product-updated` - Product updated
- `product-deleted` - Product deleted
- `profile-updated` - User profile updated
- `avatar-updated` - User avatar updated
- `payment-status` - Payment status update
- `new-report` - New report submitted

## Database Schema

The application automatically creates the following tables:
- `users` - User accounts
- `products` - Product listings
- `reports` - User reports
- `otps` - Password reset OTPs
- `orders` - Payment orders

## Environment Variables

All environment variables are configured in `.env`:
- `DATABASE_URL` - PostgreSQL connection string
- `JWT_SECRET` - JWT signing secret
- `EMAIL_USER` - Email service username
- `EMAIL_PASS` - Email service password
- `PESAPAL_KEY` - Pesapal consumer key
- `PESAPAL_SECRET` - Pesapal consumer secret
- `PESAPAL_ENVIRONMENT` - LIVE or SANDBOX
- `PORT` - Server port (default: 5000)
- `FRONTEND_URL` - Frontend URL for CORS

## Notes

- Image uploads are currently stored as base64 in the database. For production, consider using cloud storage (AWS S3, Cloudinary, etc.)
- The application uses JWT tokens stored in localStorage for authentication
- WebSocket connections are automatically established when the page loads
- Password reset OTPs expire after 10 minutes

## Troubleshooting

1. **Database connection error**: Check your `DATABASE_URL` in `.env`
2. **CORS errors**: Ensure `FRONTEND_URL` matches your frontend URL
3. **Email not sending**: Verify `EMAIL_USER` and `EMAIL_PASS` are correct
4. **Payment errors**: Check Pesapal credentials and environment setting

## License

ISC

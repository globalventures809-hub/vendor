# Deployment Guide

## Quick Start

1. **Install dependencies:**
```bash
npm install
```

2. **Configure environment variables:**
Ensure your `.env` file has all required variables.

3. **Start the server:**
```bash
npm start
```

## Production Deployment

### Option 1: Using PM2 (Recommended)

1. **Install PM2 globally:**
```bash
npm install -g pm2
```

2. **Start the application:**
```bash
pm2 start ecosystem.config.js --env production
```

3. **Save PM2 configuration:**
```bash
pm2 save
pm2 startup
```

### Option 2: Using Docker

1. **Build the Docker image:**
```bash
docker build -t globex-backend .
```

2. **Run the container:**
```bash
docker run -d \
  -p 5000:5000 \
  --name globex-backend \
  --env-file .env \
  globex-backend
```

### Option 3: Railway/Render/Heroku

The application is ready to deploy on platforms like Railway, Render, or Heroku:

1. Connect your repository
2. Set environment variables in the platform's dashboard
3. The platform will automatically detect `package.json` and start the server

### Environment Variables for Production

Make sure to set these in your production environment:

- `DATABASE_URL` - PostgreSQL connection string
- `JWT_SECRET` - Strong random secret for JWT
- `EMAIL_USER` - Email service username
- `EMAIL_PASS` - Email service password
- `PESAPAL_KEY` - Pesapal consumer key
- `PESAPAL_SECRET` - Pesapal consumer secret
- `PESAPAL_ENVIRONMENT` - LIVE or SANDBOX
- `PORT` - Server port (usually set by platform)
- `NODE_ENV` - Set to `production`
- `FRONTEND_URL` - Your frontend URL (comma-separated for multiple origins)

### Frontend Deployment

1. Update `API_BASE_URL` in `index.html` to match your backend URL
2. Deploy `index.html` to any static hosting (Netlify, Vercel, GitHub Pages, etc.)
3. Ensure CORS is configured correctly in backend

### Health Check

The application includes a health check endpoint:
```
GET /api/health
```

Use this for monitoring and load balancer health checks.

### Monitoring

- Check logs: `pm2 logs` (if using PM2)
- Monitor resources: `pm2 monit`
- Restart on crash: PM2 handles this automatically

### Troubleshooting

1. **Database connection issues:**
   - Verify `DATABASE_URL` is correct
   - Check database is accessible from your server
   - Ensure SSL is configured if required

2. **CORS errors:**
   - Verify `FRONTEND_URL` matches your frontend domain
   - Check browser console for specific CORS errors

3. **Email not sending:**
   - Verify email credentials
   - Check email service allows SMTP from your server IP
   - Review email service logs

4. **Port already in use:**
   - Change `PORT` in `.env`
   - Or kill the process using the port

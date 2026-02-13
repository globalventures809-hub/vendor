# Railway Deployment Guide

## Quick Deploy to Railway

### Step 1: Prepare Your Repository

1. Make sure all files are committed:
```bash
git add .
git commit -m "Ready for Railway deployment"
git push
```

### Step 2: Deploy on Railway

1. **Go to Railway**: https://railway.app
2. **Click "New Project"**
3. **Select "Deploy from GitHub repo"** (or GitLab/Bitbucket)
4. **Choose your repository**
5. **Railway will auto-detect** Node.js and start building

### Step 3: Configure Environment Variables

In Railway dashboard, go to your project → Variables tab, add:

```
DATABASE_URL=postgresql://postgres:ZUNyEjTQRhLwVicVdDyebBQvuDZsBehw@interchange.proxy.rlwy.net:39052/railway
JWT_SECRET=3bf37bedd013a8a54b2f73994ad23ef9195debe4d21a7e37a27e01f7c92d0442
EMAIL_USER=globalventures809@gmail.com
EMAIL_PASS=hlsg khup nebp zaek
EMAIL_SERVICE=gmail
PESAPAL_KEY=a6L/HdIpAfFgCuTlbCTn6tUAID5gRNEa
PESAPAL_SECRET=qHWPEpzq+AYYCAQxy4Cfb/bywgk=
PESAPAL_ENVIRONMENT=LIVE
NODE_ENV=production
PORT=5000
FRONTEND_URL=https://your-frontend-domain.com
```

**Important**: Replace `FRONTEND_URL` with your actual frontend URL after deployment.

### Step 4: Add PostgreSQL Database (if not using external)

1. In Railway dashboard, click **"+ New"**
2. Select **"Database"** → **"Add PostgreSQL"**
3. Railway will automatically create `DATABASE_URL` variable
4. **Note**: If using external database, keep your existing `DATABASE_URL`

### Step 5: Initialize Database

After first deployment, the database tables will be created automatically. If not:

1. Go to your service → **"Deployments"** tab
2. Click **"View Logs"**
3. Check if you see "Database tables initialized successfully"
4. If not, you can run the init script manually via Railway CLI or add it to startup

### Step 6: Get Your Backend URL

1. Railway will provide a URL like: `https://your-app.up.railway.app`
2. Copy this URL - you'll need it for frontend configuration

### Step 7: Update Frontend

Update `index.html` to use your Railway backend URL:

```javascript
// Option 1: Set BACKEND_URL before loading script
window.BACKEND_URL = 'https://your-app.up.railway.app';

// Option 2: Or update the API_BASE_URL directly in index.html
const API_BASE_URL = 'https://your-app.up.railway.app/api';
```

### Step 8: Deploy Frontend

Deploy `index.html` to:
- **Netlify** (recommended)
- **Vercel**
- **GitHub Pages**
- **Railway** (as static site)

Make sure to set CORS in backend to allow your frontend domain.

## Railway-Specific Configuration

### Automatic Deployments

Railway automatically deploys on every push to your main branch.

### Custom Domain

1. Go to your service → **"Settings"**
2. Click **"Generate Domain"** or add custom domain
3. Update `FRONTEND_URL` with your domain

### Health Checks

Railway uses `/api/health` endpoint for health checks (already configured).

### Logs

View logs in Railway dashboard → **"Deployments"** → **"View Logs"**

### Environment Variables

- Set in Railway dashboard → **"Variables"** tab
- Changes require redeployment
- Never commit `.env` file to git

## Post-Deployment Checklist

- [ ] Backend is accessible at Railway URL
- [ ] Health check endpoint works: `https://your-app.up.railway.app/api/health`
- [ ] Database tables created (check logs)
- [ ] Frontend can connect to backend
- [ ] CORS is configured correctly
- [ ] Environment variables are set
- [ ] WebSocket connections work
- [ ] Test user registration/login
- [ ] Test product creation
- [ ] Test file uploads

## Troubleshooting

### Database Connection Issues

- Check `DATABASE_URL` is correct
- Verify database is accessible from Railway
- Check SSL settings (Railway requires SSL)

### CORS Errors

- Update `FRONTEND_URL` in Railway variables
- Restart service after changing variables
- Check browser console for specific CORS errors

### Build Failures

- Check Railway build logs
- Verify `package.json` has correct scripts
- Ensure Node.js version is compatible (18+)

### Port Issues

- Railway sets `PORT` automatically
- Don't hardcode port in code
- Use `process.env.PORT || 5000`

## Monitoring

Railway provides:
- **Metrics**: CPU, Memory, Network
- **Logs**: Real-time application logs
- **Deployments**: Deployment history
- **Alerts**: Set up alerts for failures

## Cost Optimization

- Railway free tier includes:
  - $5 credit/month
  - 500 hours of usage
  - Perfect for small projects

- Upgrade for:
  - More resources
  - Custom domains
  - Better performance

## Support

- Railway Docs: https://docs.railway.app
- Railway Discord: https://discord.gg/railway
- Check logs for specific errors

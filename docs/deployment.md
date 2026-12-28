# Foody Production Deployment Guide

This guide details instructions to run and deploy the **Foody Ordering Platform** in containerized or native VPS host environments.

---

## 🏛️ System Architecture

```mermaid
graph TD
    Client[Angular Nginx Frontend] -->|REST / WebSockets| Nginx[Nginx Reverse Proxy]
    Nginx -->|Port 5000| Backend[Node.js Express App]
    Backend -->|Database| Mongo[MongoDB Database]
    Backend -->|Cache & PubSub| Redis[Redis Instance]
```

---

## 🐋 1. Containerized Deployment (Docker Compose)

The simplest way to spin up the entire production stack (Frontend, Backend, MongoDB, Redis) is using Docker Compose.

### Step 1: Clone and Configure Environment Files
Create a `.env` file in the `./backend` directory:
```env
PORT=5000
MONGO_URI=mongodb://mongodb:27017/foody
JWT_SECRET=production_secret_key_change_me
JWT_EXPIRE=30d
CLIENT_ORIGIN=http://localhost:80
PAYMOB_API_KEY=your_paymob_api_key
STRIPE_SECRET_KEY=your_stripe_secret_key
STRIPE_WEBHOOK_SECRET=your_stripe_webhook_secret
```

### Step 2: Build and Run Containers
Run the build and orchestrate command:
```bash
docker-compose up --build -d
```

Verify running containers:
```bash
docker-compose ps
```

---

## ☁️ 2. Virtual Private Server (VPS) Native Deployment

To deploy without Docker (e.g. Ubuntu VPS on AWS, DigitalOcean, or Linode) using PM2 and Nginx.

### Step 1: Install Node.js, PM2, and Nginx
```bash
# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PM2 globally
sudo npm install pm2 -g

# Install Nginx
sudo apt-get update
sudo apt-get install nginx -y
```

### Step 2: Start Backend with PM2 Clustered Process
Clustering leverages all available CPU cores:
```bash
cd /var/www/foody/backend
npm ci --only=production
pm2 start ecosystem.config.js --env production
```

Verify PM2 processes:
```bash
pm2 status
pm2 logs
```

### Step 3: Serve Angular Statics & Configure Nginx Proxy
1. Build Angular app:
   ```bash
   cd /var/www/foody/frontend
   npm ci
   npm run build
   ```
2. Copy contents of `dist/frontend-app` to `/var/www/html/foody`.
3. Configure Nginx virtual host (`/etc/nginx/sites-available/foody`):
   ```nginx
   server {
       listen 80;
       server_name yourdomain.com www.yourdomain.com;

       root /var/www/html/foody;
       index index.html;

       # SPA Router Redirection
       location / {
           try_files $uri $uri/ /index.html;
       }

       # Backend API Proxy
       location /api/ {
           proxy_pass http://localhost:5000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_cache_bypass $http_upgrade;
       }

       # Socket.io Proxy
       location /socket.io/ {
           proxy_pass http://localhost:5000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection "Upgrade";
           proxy_set_header Host $host;
       }
   }
   ```
4. Enable site and reload Nginx:
   ```bash
   sudo ln -s /etc/nginx/sites-available/foody /etc/nginx/sites-enabled/
   sudo nginx -t
   sudo systemctl reload nginx
   ```

### Step 4: Secure with SSL (Let's Encrypt Certbot)
```bash
sudo apt install certbot python3-certbot-nginx -y
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
```

---

## 🗄️ 3. Database Maintenance (Backups)

Automated database backup cron job:
```bash
# Create backup directory
mkdir -p ~/db_backups

# Export database
mongodump --db foody --out ~/db_backups/backup-$(date +%F)
```
Configure Cron Job:
```bash
crontab -e
# Add line to backup daily at 2 AM
0 2 * * * mongodump --db foody --out ~/db_backups/backup-$(date +%F)
```

## Vercel (frontend) + persistent backend
Vercel hosts the Angular frontend only. Deploy `backend/` to a persistent Node host (Render/Railway/VPS/Docker) with MongoDB Atlas, set env vars from `backend/.env.example` (long random `JWT_SECRET`, `CLIENT_ORIGIN` = Vercel domain), then replace `REPLACE-WITH-BACKEND-URL` in `frontend/vercel.json` with the backend URL and deploy `frontend/` on Vercel. Socket.io connects same-origin via the rewrite host; for websockets use the backend URL directly in `environment.prod.ts` `socketUrl` if your host requires it.
Rotate any secret that was ever committed before going live.

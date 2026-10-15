# Production Deployment Guide

## 1. Production Architecture Overview

In production, **SchoolManagementSystem** is architected for high availability, security, and performance:

```
[ Client Devices: Browser / WPF Desktop ]
                │
                ▼ (HTTPS / Port 443)
       [ NGINX / Cloudflare ]
                │
        ┌───────┴────────┐
        ▼ (Port 3000)    ▼ (Port 5000)
   [ Next.js SSR ]   [ ASP.NET Core API ]
                         │
                         ▼ (Port 3306)
                [ MySQL 8 Database ]
```

---

## 2. Database Server (MySQL 8)

1. **Character Set**:
   Always verify `utf8mb4` and `utf8mb4_unicode_ci` to support Khmer Unicode:
   ```ini
   [mysqld]
   character-set-server=utf8mb4
   collation-server=utf8mb4_unicode_ci
   default_time_zone='+00:00'
   ```

2. **Automated Backups**:
   Schedule daily backups using the provided PowerShell script or Linux cron:
   ```bash
   # Crontab daily backup at 2 AM UTC
   0 2 * * * mysqldump -u root -pSecurePassword --routines --triggers --single-transaction --default-character-set=utf8mb4 SchoolManagementSystem > /var/backups/sms_$(date +\%F).sql
   ```

---

## 3. Backend Deployment (ASP.NET Core Web API)

1. **Publish Release Bundle**:
   ```bash
   dotnet publish src/School.Api/School.Api.csproj -c Release -o /app/api-publish
   ```

2. **Systemd Service Setup (Linux)**:
   Create `/etc/systemd/system/school-api.service`:
   ```ini
   [Unit]
   Description=SchoolManagementSystem ASP.NET Core API
   After=network.target

   [Service]
   WorkingDirectory=/app/api-publish
   ExecStart=/usr/bin/dotnet /app/api-publish/School.Api.dll
   Restart=always
   RestartSec=10
   SyslogIdentifier=school-api
   User=www-data
   Environment=ASPNETCORE_ENVIRONMENT=Production
   Environment=PORT=5000

   [Install]
   WantedBy=multi-user.target
   ```

3. **Enable and Start**:
   ```bash
   systemctl daemon-reload
   systemctl enable school-api
   systemctl start school-api
   ```

---

## 4. Frontend Deployment (Next.js)

1. **Build Production Bundle**:
   ```bash
   cd src/School.Web
   npm run build
   ```

2. **Run with PM2**:
   ```bash
   pm2 start npm --name "school-web" -- start -- -p 3000
   pm2 save
   pm2 startup
   ```

---

## 5. Reverse Proxy Configuration (NGINX)

```nginx
server {
    listen 80;
    server_name school.edu.kh;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name school.edu.kh;

    ssl_certificate /etc/letsencrypt/live/school.edu.kh/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/school.edu.kh/privkey.pem;

    # API Endpoints
    location /api/ {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection keep-alive;
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Web Frontend
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

---

## 6. Windows WPF Desktop Deployment

Publish the WPF Desktop application as a self-contained single executable:
```bash
dotnet publish src/School.Desktop/School.Desktop.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -o ./publish-desktop
```
Distribute `School.Desktop.exe` to administrative workstations.

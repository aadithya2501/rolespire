# Deployment

How to put Rolespire on a Linux server. The site is one origin: Laravel serves the API under
`/api/v1`, the built React app from `public/spa`, and per-page HTML (titles, link previews,
Google for Jobs data) for every other path.

## 1. Server requirements

- PHP 8.3+ with `pdo_mysql`, `mbstring`, `openssl`, `fileinfo`, `zip` (checks DOCX resumes), `intl` (pay in link previews), `bcmath`, `gd` with FreeType and PNG (the pictures shown when a job link is shared; drawn into `storage/app/share-images`)
- MySQL 8.0+ (full-text search needs InnoDB, the default)
- nginx or Apache 2.4 with HTTPS (Let's Encrypt is fine)
- Node 20+ only on the machine that builds the frontend (it can be your laptop or CI)
- Composer 2

PHP settings for 5 MB resume uploads (`php.ini` / the FPM pool):

```ini
upload_max_filesize = 8M
post_max_size = 10M
memory_limit = 256M
expose_php = Off
```

## 2. Database

```sql
CREATE DATABASE job_portal CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'job_portal'@'localhost' IDENTIFIED BY '<a long random password>';
GRANT ALL PRIVILEGES ON job_portal.* TO 'job_portal'@'localhost';
```

Use this user, not `root`.

## 3. Get the code and configure

```bash
cd /var/www
git clone <your repository> rolespire && cd rolespire/backend
composer install --no-dev --optimize-autoloader
cp .env.production.example .env
php artisan key:generate
# edit .env: APP_URL, DB_*, SESSION_DOMAIN, SANCTUM_STATEFUL_DOMAINS, FRONTEND_URL, TRUSTED_PROXIES
```

What the important settings do:

| Setting | Why |
|---|---|
| `APP_DEBUG=false` | Debug pages show code and data. The app refuses to start in production with it on. |
| `SESSION_SECURE_COOKIE=true`, `SESSION_ENCRYPT=true` | Session cookie only over HTTPS; session data encrypted at rest. |
| `SANCTUM_STATEFUL_DOMAINS`, `FRONTEND_URL`, `SESSION_DOMAIN` | Your domain, without `https://`, except `FRONTEND_URL`. Sign-in fails if these don't match the address people use. |
| `TRUSTED_PROXIES` | Only behind a load balancer or CDN: its addresses. Use `*` only if a firewall makes the server unreachable except through the proxy; otherwise anyone can fake their address and dodge every rate limit. Unset behind a proxy: every visitor shares the proxy's IP, and its rate limits. |

## 4. Database tables and reference data

```bash
php artisan migrate --force
php artisan db:seed --force    # industries and skills only; demo accounts are never created in production
php artisan storage:link       # company logos (public disk)
```

## 5. Build the frontend

```bash
cd ../frontend
npm ci
npm run build                  # writes to ../backend/public/spa
```

Building on another machine? Copy `backend/public/spa` to the server instead.

## 6. Caches and permissions

```bash
cd ../backend
php artisan config:cache
php artisan route:cache
php artisan view:cache
chown -R www-data:www-data storage bootstrap/cache
chmod -R ug+rwX storage bootstrap/cache
```

Run `php artisan config:cache` again after every `.env` change.

## 7. Web server

The document root is `backend/public`.

### nginx

```nginx
server {
    listen 443 ssl http2;
    server_name jobs.example.com;
    root /var/www/rolespire/backend/public;
    index index.php;

    ssl_certificate     /etc/letsencrypt/live/jobs.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/jobs.example.com/privkey.pem;

    client_max_body_size 10m;    # resume uploads (5 MB) plus form fields
    server_tokens off;

    # Compress pages, API replies, scripts and styles. The app's first-load JavaScript
    # is ~127 kB gzipped and ~430 kB without it, so this matters on phones.
    gzip on;
    gzip_comp_level 5;
    gzip_min_length 1024;
    gzip_vary on;
    gzip_types text/css text/javascript application/javascript application/json image/svg+xml;

    # Built app files have content hashes in their names: cache for a year.
    location /spa/assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable";
        try_files $uri =404;
    }

    location / {
        try_files $uri $uri/ /index.php?$query_string;
    }

    location ~ \.php$ {
        include fastcgi_params;
        fastcgi_pass unix:/run/php/php8.3-fpm.sock;
        fastcgi_param SCRIPT_FILENAME $realpath_root$fastcgi_script_name;
        fastcgi_hide_header X-Powered-By;
    }

    location ~ /\.(?!well-known) { deny all; }
}

server {
    listen 80;
    server_name jobs.example.com;
    return 301 https://$host$request_uri;
}
```

### Apache

Point the virtual host at `backend/public` with `AllowOverride All`, and enable `mod_rewrite`,
`mod_headers` and `mod_deflate` (compression: the app's scripts are about a third of their size
gzipped; also compress API replies with `AddOutputFilterByType DEFLATE application/json`). The `.htaccess` files in `public/` and `public/spa/` handle routing and
asset caching. Set `LimitRequestBody 10485760` for uploads.

Laravel adds the security headers itself (content security policy, frame blocking, `nosniff`,
referrer and permissions policies, and HSTS over HTTPS), so the web server doesn't need to.

## 8. Scheduler

Closes listings when they expire (hourly). Add to the web user's crontab (`crontab -u www-data -e`):

```cron
* * * * * cd /var/www/rolespire/backend && php artisan schedule:run >> /dev/null 2>&1
```

## 8b. Queue worker (sends every email)

Emails are queued so pages never wait on the mail server. A worker sends them; keep it
running with systemd (`/etc/systemd/system/rolespire-queue.service`):

```ini
[Unit]
Description=Rolespire queue worker (emails)
After=network.target mysql.service

[Service]
User=www-data
WorkingDirectory=/var/www/rolespire/backend
ExecStart=/usr/bin/php artisan queue:work --sleep=3 --tries=3 --max-time=3600
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload && sudo systemctl enable --now rolespire-queue
```

After every update run `php artisan queue:restart` so the worker loads the new code. Failed
emails are kept in the `failed_jobs` table: `php artisan queue:failed` lists them and
`php artisan queue:retry all` sends them again.

### Email (SMTP)

Set these in `.env` (any SMTP provider: Amazon SES, Postmark, Mailgun, your host):

```dotenv
MAIL_MAILER=smtp
MAIL_HOST=smtp.your-provider.com
MAIL_PORT=587
MAIL_USERNAME=...
MAIL_PASSWORD=...
MAIL_FROM_ADDRESS="no-reply@jobs.example.com"
```

Set up SPF, DKIM and DMARC for the sending domain (your provider explains how), or the
emails will land in spam. Send yourself a test: `php artisan tinker`, then
`IlluminateSupportacadesmail::raw('test', fn ($m) => $m->to('you@example.com')->subject('test'));`.

### Robot check (optional)

Sign-up and password reset always carry a hidden field that turns away form-filling bots, and
every route is rate-limited. If fake sign-ups appear anyway, switch on a captcha for those two
forms with three settings, then `php artisan config:cache`:

```dotenv
CAPTCHA_PROVIDER=turnstile        # recommended (Cloudflare Turnstile); or: recaptcha (Google reCAPTCHA v2)
CAPTCHA_SITE_KEY=...              # from the provider's dashboard, for your domain
CAPTCHA_SECRET=...
```

Off (the default), nothing is loaded from the provider and no visitor data goes to it. On, the
pages allow only that provider's script and frames, and the server checks each token with the
provider (a provider that can't be reached counts as a failed check). Turnstile is the
recommended choice: no tracking, and most people never see a puzzle.

### Moderation: the support address and the first admin

Employers whose listing is removed and suspended accounts are told to write to a support
address. Set it to a mailbox someone reads:

```dotenv
ROLESPIRE_SUPPORT_EMAIL=support@yourdomain.example
```

Admins can't sign up. Make the first one on the server (the queue worker must be running, since
it sends the set-password email):

```bash
php artisan rolespire:admin you@yourdomain.example "Your Name"
```

It creates the account with a confirmed email and emails a link to set the password. For an
existing account it asks before making it an admin (`--force` skips the question) and keeps its
password. Admins sign in as usual and land on `/admin`.

### Privacy policy details

The privacy policy and terms pages show your company's details from these settings, and a
highlighted "[to be added]" until each is set. Fill them in before going live, and have a lawyer
check the pages' wording:

```dotenv
ROLESPIRE_LEGAL_NAME="Your Company Pvt Ltd"
ROLESPIRE_LEGAL_ADDRESS="Street, City PIN, India"
ROLESPIRE_GRIEVANCE_NAME="Name of the person who handles complaints"
ROLESPIRE_GRIEVANCE_EMAIL=grievance@yourdomain.example   # defaults to ROLESPIRE_SUPPORT_EMAIL
ROLESPIRE_HOSTING="Your host, city, country"           # e.g. DigitalOcean, Bengaluru, India
ROLESPIRE_EMAIL_PROVIDER="Your email service"          # e.g. Amazon SES
```

The policy also states two retention periods, which this guide sets up: backups kept 30 days
(section 9) and server logs kept 14 days (`LOG_CHANNEL=daily`, `LOG_DAILY_DAYS=14`). Change the
policy if you change them.

## 9. Backups

Back up nightly, keep each backup for 30 days and then delete it (the privacy policy promises
that erased data leaves backups within 30 days), and test a restore now and then:

- **The database:** `mysqldump --single-transaction job_portal | gzip > job_portal-$(date +%F).sql.gz`
- **`backend/storage/app/private`:** resumes and the copies sent with applications. These exist nowhere else.
- **`backend/storage/app/public`:** company logos.
- **`backend/.env`:** keep it somewhere safe, separate from the backups. Without `APP_KEY`, encrypted sessions and password reset links stop working.

## 10. Updating

```bash
cd /var/www/rolespire && git pull
cd backend && composer install --no-dev --optimize-autoloader && php artisan migrate --force
cd ../frontend && npm ci && npm run build
cd ../backend && php artisan config:cache && php artisan route:cache && php artisan view:cache && php artisan queue:restart
sudo systemctl reload php8.3-fpm
```

## Before going live: checklist

- [ ] `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL` is the https address
- [ ] `APP_KEY` set, and a copy stored outside the server
- [ ] HTTPS works and http redirects to it
- [ ] Sign in works from a fresh browser (if not, check `SANCTUM_STATEFUL_DOMAINS` and `SESSION_DOMAIN`)
- [ ] A 5 MB PDF resume uploads (if not, check `upload_max_filesize`, `post_max_size` and `client_max_body_size`)
- [ ] `composer audit` and `npm audit --omit=dev` (in `frontend`) report nothing
- [ ] Cron entry added; `php artisan schedule:list` shows the expiry task
- [ ] Queue worker running (`systemctl status rolespire-queue`); a password reset email arrives
- [ ] SPF, DKIM and DMARC set up for the sending domain
- [ ] Backups scheduled, and one restore tried
- [ ] No demo accounts exist (`seeker@jobportal.test`, `employer@jobportal.test`)
- [ ] `ROLESPIRE_SUPPORT_EMAIL` is a mailbox someone reads, and an admin exists (`php artisan rolespire:admin`)
- [ ] The privacy settings are filled in (`/privacy` shows no "[to be added]"), and a lawyer has checked `/privacy` and `/terms`
- [ ] Backups older than 30 days are deleted automatically
- [ ] `https://<domain>/robots.txt` and `/sitemap.xml` show your domain

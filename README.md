# Business OS

A fast, self-hosted app for daily business and personal tracking:

- **Ledger**: add an income or expense in 3 taps. Category and bank are remembered and suggested.
- **Invoices**: service and product lines. Purchase vs selling profit appears on the same page and is never printed. PDF with your logo, signature and a UPI QR for the exact amount. Share to WhatsApp.
- **Estimates**: convert one to an invoice in a single tap. Estimates never count in your totals.
- **Payments**: record partial or full payments. Each one adds an income entry to the ledger automatically.
- **Reports**: monthly P&L, item-wise profit and client-wise profit for any date range (Indian financial year by default).
- **Habits and goals**: a yearly emoji habit grid with year and month summaries, plus revenue, profit and habit goals.
- Works on desktop and phone. Install it to your home screen (PWA) for long-press shortcuts.

## Run on your home server (Docker)

```bash
cp .env.example .env          # then set SESSION_SECRET (command is in the file)
docker compose up -d --build
```

Open `http://<server-ip>:3000`. On first visit you set a 4–6 digit PIN.

### Home server with Tailscale (no open ports)
Open only to devices on your Tailscale network, with HTTPS, next to any other app on the server:
```bash
cd /data/apps && git clone <this repo> bizos
cd bizos && mkdir -p data uploads
# .env: SESSION_SECRET (openssl rand -base64 48), APP_BIND=127.0.0.1, APP_PORT=3000, APP_UID/APP_GID from `id -u` / `id -g`
docker compose up -d --build
sudo tailscale serve --bg --https=8443 http://127.0.0.1:3000
```
Then open `https://<server-name>.<tailnet>.ts.net:8443`. `APP_BIND=127.0.0.1` keeps the app off the home network itself.

Update to a new version: `git pull && docker compose up -d --build`.

### Access from anywhere (HTTPS, no open ports)
Set your PIN on the local network **before** you turn the tunnel on. Until a PIN exists, whoever opens the app first gets to set it.

1. In the Cloudflare Zero Trust dashboard, create a **Tunnel** and copy its token into `.env` as `TUNNEL_TOKEN`.
2. Add a public hostname (e.g. `app.yourdomain.in`) pointing to `http://app:3000`.
3. Run `docker compose --profile tunnel up -d`.

On your phone, open the URL and choose **Add to Home Screen**.

### Backups
- **One click:** Settings → Backup → *Download full backup* gives a zip with the database and your images.
- **Nightly (cron on the server):**
  ```cron
  0 2 * * * cd /path/to/app && sqlite3 data/bizos.db ".backup 'backups/bizos-$(date +\%F).db'"
  ```
  This needs the `sqlite3` CLI on the host. `.backup` is safe while the app is running.
- **Restore:** stop the app, put `bizos.db` in `./data` and the images in `./uploads`, then start it again.

## Develop

```bash
npm install
npm run dev                    # http://localhost:3000
npm test                       # unit tests
npx playwright install chromium   # once
npm run build && npm run test:e2e   # end-to-end flows + accessibility
```

See [CLAUDE.md](CLAUDE.md) for architecture rules and `.claude/skills/` for the UI/UX standards.

# MD Diamond — Barcode Data Entry & Karigar Return Jama System

Full-stack **React (Vite) + Node.js (Express)** web application built for **MD Diamond** with persistent storage, USB/Bluetooth & camera barcode scanning, printable CODE128 barcode labels, **complete Diamond Return Jama process** (Pending Queue, Return Condition, Auto Weight Loss, Auto Labour ₹, Printable Return Jama Slip), and a **completely separate Admin Panel**.

## Portals & Default Logins

| Portal | URL | Username | Password | Role |
| --- | --- | --- | --- | --- |
| **Staff Barcode & Return Jama Portal** | `/` | `operator` | `op123` | Operator only |
| **Separate Admin Panel** | `/admin/login` | `admin` | `admin123` | Owner / Admin |

> Security: Operator accounts cannot log into `/admin/login` and receive `403 Forbidden` on admin-only API routes. Admin and Operator sessions also use separate localStorage token keys.

## Local Run

```powershell
cd C:\Users\hp\.gemini\antigravity\scratch\md-diamond
npm run install:all
npm run build
npm start
```

The server binds to `0.0.0.0:5000`, so any phone or computer on the same office Wi-Fi can open `http://<YOUR-PC-IP>:5000/`.

## Online Internet Deployment (HTTPS)

Ready-to-deploy configs are included in the project root:
- `render.yaml` — One-click **Render.com** Blueprint (Node.js + HTTPS + Persistent Disk mounted at `/var/data`)
- `Dockerfile` — Works on **Railway**, **Fly.io**, **DigitalOcean App Platform**, or any VPS
- `Procfile` — Standard PaaS start command
- `.env.example` — Environment variables (`PORT`, `HOST`, `DATA_DIR`, `JWT_SECRET`, `CORS_ORIGIN`)

### Deploy to Render.com (Recommended)
1. Upload this folder to a **private GitHub repository**.
2. Go to [render.com](https://render.com) → **New + → Blueprint** and select the repository.
3. Render reads `render.yaml`, builds React + Node.js, attaches persistent disk `/var/data`, generates `JWT_SECRET`, and gives you a live **HTTPS URL** (required for mobile camera barcode scanning!).
4. Optionally connect your custom domain (e.g., `app.mddiamond.in`).
5. **Important:** After going live, log into `/admin/login` and change the default `admin123` / `op123` passwords!

## Environment Variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `5000` | HTTP server port |
| `HOST` | `0.0.0.0` | Bind address (`0.0.0.0` required for cloud/LAN) |
| `DATA_DIR` | `./server/data` | Persistent directory for `md-diamond.json` |
| `JWT_SECRET` | dev fallback | Strong random secret in production |
| `CORS_ORIGIN` | `*` | Optional comma-separated allowed origins |

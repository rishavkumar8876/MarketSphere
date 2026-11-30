# MarketSphere Deployment Guide

## Environment Separation
- Local: `docker-compose.yml` + `.env` (copied from `.env.example`, never committed).
- Staging / Production: Configured via GitHub Actions `.github/workflows/deploy.yml` with environment-scoped secrets and manual production approval gate.

## Reverse Proxy & HTTPS
- Nginx configuration in `infra/nginx/marketsphere.conf` terminates TLS 1.2/1.3, enforces HSTS, and proxies `/api/` and `/docs` to `api:4000` and `/` to `web:3000`.
- PostgreSQL and Redis remain on the private `internal` Docker network with no public exposure.

## Backups & Restore
- Backup: `./infra/scripts/backup-postgres.sh`
- Restore: `./infra/scripts/restore-postgres.sh <backup_file.sql.gz>`

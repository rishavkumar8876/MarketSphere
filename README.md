# MarketSphere — Multi-Vendor Commerce, Inventory & Order Platform

MarketSphere is a modular, multi-vendor e-commerce marketplace built with **Next.js App Router**, **Express.js + TypeScript**, **Python FastAPI** microservices, **PostgreSQL 16**, **Redis 7**, **BullMQ**, and **Docker Compose**.

## Prerequisites
- Node.js 22+
- Python 3.11+
- Docker & Docker Compose
- PostgreSQL 16 & Redis 7 (or run via Docker Compose)

## Quick Start (Docker Compose)
```bash
cp .env.example .env
docker compose up -d --build
```

## Local Development Setup
```bash
# 1. Install Node.js workspace dependencies
npm install

# 2. Start PostgreSQL & Redis (via Docker or local services)
docker compose up -d postgres redis minio mailpit

# 3. Run database migrations & seed data
npm --workspace=apps/api run migrate:up
npm --workspace=apps/api run seed

# 4. Start services
npm run dev:api      # http://localhost:4000 (Swagger UI at /docs)
npm run dev:worker   # BullMQ background worker
npm run dev:web      # http://localhost:3000

# 5. Start Python FastAPI microservices
uvicorn app.main:app --app-dir services/pricing-feed --port 8001
uvicorn app.main:app --app-dir services/recommendations --port 8002
```

## Demo Seed Accounts
All seeded accounts use password `Password123!`:
- `admin@marketsphere.local` (admin)
- `seller1@marketsphere.local` (seller — TechNova Store)
- `seller2@marketsphere.local` (seller — UrbanCraft Goods)
- `warehouse@marketsphere.local` (warehouse_operator)
- `support@marketsphere.local` (support_agent)
- `customer@marketsphere.local` (customer)

## Running Tests & Typechecks
```bash
npm run typecheck
npm run test:api
npm run test:web
python -m pytest services/pricing-feed/tests -v
python -m pytest services/recommendations/tests -v
```

## Documentation Index
- [Architecture](docs/ARCHITECTURE.md)
- [Database & ER Diagram](docs/DATABASE.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Security](docs/SECURITY.md)
- [Testing](docs/TESTING.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Incident Simulation & RCA](docs/INCIDENT_SIMULATION.md)
- [Contributing](docs/CONTRIBUTING.md)

## Known Limitations & Sandbox Boundaries
- **Payment, Shipping, Email, and Object Storage**: Configured with local sandbox adapters (Mailpit SMTP, MinIO S3-compatible storage, and HMAC-signed webhook simulators) rather than live production credentials.
- **Cloud Deployment**: Production Nginx TLS, backup/restore scripts, and GitHub Actions deployment workflows are provided; live cloud VM/DNS provisioning is not executed in this local workspace.

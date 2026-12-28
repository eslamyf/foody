# Foody 🍔

A full-stack food-delivery platform: customers browse restaurants and menus, order and pay online, book tables, and track delivery in real time — while restaurants, drivers, and admins each get their own dashboard.

Built with **Angular 21** on the frontend and **Node.js / Express / MongoDB / Socket.io** on the backend.

![Foody](frontend/src/assets/images/delivery-boy.png)

## Features

- **Customers** — restaurant & menu browsing, cart and checkout against the real orders API, table booking, coupons, order tracking
- **Payments** — Stripe and Paymob with server-side amount calculation, signed webhooks (Stripe signature + Paymob HMAC), admin-controlled refunds
- **Restaurants** — vendor dashboard, menu management, order & booking handling with ownership checks
- **Delivery** — driver role with live location over Socket.io, scoped to the order room
- **Admin** — live platform stats and user management (suspend/activate) from real API aggregates
- **Auth** — JWT access + refresh tokens, OTP verification flow, role-based authorization (`customer`, `restaurant`, `delivery`, `admin`, `super-admin`); self-registration as admin is blocked
- **Realtime** — Socket.io with JWT handshake auth; roles come from the token, never from the client
- **Bilingual UI** — English / Arabic with RTL support
- **Security** — Helmet + CSP, rate limiting, Mongo sanitization, input validation, IDOR/ownership checks, no secrets in the repo

## Tech stack

| Layer | Tech |
|---|---|
| Frontend | Angular 21, TypeScript, RxJS, socket.io-client |
| Backend | Node.js 20+, Express 4, Mongoose 8, Socket.io, Joi, Winston |
| Database | MongoDB (Atlas in production) |
| Payments | Stripe, Paymob |
| Deploy | Vercel (frontend) · Render / Railway / VPS / Docker (backend) |

## Project structure

```
foody/
├── frontend/            Angular app (core / features / shared)
│   └── vercel.json      Vercel build + /api rewrite + security headers
├── backend/             Express API (controllers / models / routes / middlewares)
│   └── test/            node:test smoke + authz tests
├── docs/deployment.md   full deployment guide
└── docker-compose.yml   Mongo + Redis + backend + frontend (nginx)
```

## Getting started

Prerequisites: Node.js 20+, MongoDB locally (or an Atlas URI).

```bash
cp backend/.env.example backend/.env   # set a long random JWT_SECRET (32+ chars)
cd backend && npm ci && npm run dev    # http://localhost:5000
cd frontend && npm ci && npm start     # http://localhost:4210
```

The frontend calls a relative `/api`; in development a proxy forwards `/api` and `/socket.io` to the backend — no hardcoded URLs.

### Environment variables (`backend/.env`)

| Variable | Required | Notes |
|---|---|---|
| `PORT` | no | default `5000` |
| `NODE_ENV` | no | `development` / `production` |
| `MONGO_URI` | yes | MongoDB connection string |
| `JWT_SECRET` | yes | long random string, 32+ characters |
| `JWT_EXPIRE` | no | e.g. `30d` |
| `CLIENT_ORIGIN` | yes (prod) | frontend origin, e.g. your Vercel domain |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` | for Stripe | webhook secret is mandatory |
| `PAYMOB_API_KEY` / `PAYMOB_HMAC_SECRET` / `PAYMOB_IFRAME_ID` / integration IDs | for Paymob | from your Paymob dashboard |

Never commit a real `.env`. See `backend/.env.example`.

## Tests & build

```bash
cd backend && npm test        # token, app/404, admin authz tests
cd frontend && npm test       # unit tests (Vitest)
cd frontend && npm run build  # production build → dist/frontend-app/browser
```

## Deployment

**Frontend → Vercel.** Import the repo and set the project root to `frontend/`. `frontend/vercel.json` defines the Angular build, output directory, SPA fallback, security headers, and an `/api` rewrite — replace `REPLACE-WITH-BACKEND-URL` in it with your deployed backend URL.

**Backend → a persistent Node host.** Express + Socket.io is long-running and cannot run on Vercel. Deploy `backend/` to Render, Railway, a VPS, or Docker with MongoDB Atlas; set `CLIENT_ORIGIN` to your Vercel domain.

**All-in-one → Docker.** `docker compose up --build -d` runs Mongo, Redis, backend, and frontend behind nginx.

Full guide: [`docs/deployment.md`](docs/deployment.md).

## Security note

A JWT secret was previously committed in `docker-compose.yml`. It is removed from the working tree but still exists in git history — **rotate it before going live** and use a fresh long random `JWT_SECRET` in production.

## Known limitations

- OTP / email / SMS sending is stubbed — wire a real provider before launch.
- End-to-end payment/database flows need live MongoDB + Stripe/Paymob test keys to verify; tests cover tokens, routing, and admin authorization.

## Author

**Eslam Yasser** — [GitHub](https://github.com/eslamyf) · [LinkedIn](https://www.linkedin.com/in/eslamyf/) · [Portfolio](https://eslam-yasser-portfolio.vercel.app/)

# WaitWise

WaitWise is a queue-management application for walk-in businesses. It helps customers find active businesses, join an open service queue without registering, and check their place using a private tracking code. Business owners and assigned staff manage daily queues from a web dashboard.

## Features and roles

- **Business owners:** register and sign in, create one business, manage services, create staff accounts, open and control daily queues, and manage customer entries.
- **Staff:** sign in to view their assigned business queues, call the next customer, and complete or skip entries. Queue status and opening controls are owner-only.
- **Customers:** browse active businesses and services, join an open queue as a guest, receive a token, and retrieve the latest saved tracking code from the same browser.
- **Queue handling:** queue dates use the business timezone; token allocation uses an atomic MongoDB increment. Queue entries remain as history.

Staff accounts can currently be created and listed through the owner API; there is no staff-management form in the frontend.

## Tech stack

- **Backend:** Node.js, Express, MongoDB, Mongoose, Zod, bcryptjs, JSON Web Tokens
- **Frontend:** React, Vite, Tailwind CSS, React Router, Axios, Zustand

## Project structure

```text
client/
  src/
    components/       Protected route
    layouts/          Shared application layout
    pages/            Owner, staff, and customer pages
    services/         Axios clients and API helpers
    stores/           Persisted authentication state
server/
  src/
    config/           MongoDB connection
    controllers/      API request handling and validation
    middleware/       Authentication and owner authorization
    models/           User, business, service, queue, and entry schemas
    routes/           API route definitions
    utils/            Queue date helpers
  test/                Node test runner API and model tests
```

## Setup

Use a Node.js release supported by the installed Vite version and have a MongoDB instance available locally or remotely.

Install both applications from the repository root:

```sh
npm --prefix server install
npm --prefix client install
```

Create local environment files from the examples if they do not already exist. These PowerShell commands leave existing local configuration untouched:

```powershell
if (-not (Test-Path server\.env)) { Copy-Item server\.env.example server\.env }
if (-not (Test-Path client\.env)) { Copy-Item client\.env.example client\.env }
```

Configure the backend in `server/.env`:

| Variable | Required | Description |
| --- | --- | --- |
| `MONGO_URI` | Yes | MongoDB connection string, such as a local `mongodb://` URI or MongoDB Atlas `mongodb+srv://` URI |
| `JWT_SECRET` | Yes | A long, random secret used to sign and verify login tokens |
| `PORT` | No | Backend port; defaults to `5000` |

Configure the frontend in `client/.env`:

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_URL` | No | Backend API base URL; defaults to `http://localhost:5000/api` |

The backend must connect to MongoDB before it starts accepting requests. Keep real credentials out of source control; the `.env` files are ignored by Git.

## Run locally

Start the backend and frontend in separate terminals from the repository root:

```sh
npm --prefix server run dev
npm --prefix client run dev
```

The frontend is served by Vite (normally at `http://localhost:5173`) and the backend defaults to `http://localhost:5000`. The health check is `GET /api/health`.

Other useful commands:

```sh
npm --prefix server start
npm --prefix server test
npm --prefix client run build
```

## Main API functionality

Protected endpoints require `Authorization: Bearer <JWT>`. Owner-only endpoints require an owner token. Staff queue operations are limited to the assigned business.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register a business owner |
| `POST` | `/api/auth/login` | Public | Sign in and receive a JWT |
| `GET` | `/api/auth/me` | Authenticated | Get the current user's safe profile |
| `POST` | `/api/businesses` | Owner | Create the owner's business |
| `GET` | `/api/businesses` | Public | List active businesses |
| `GET` | `/api/businesses/:id` | Public | Get an active business |
| `GET` | `/api/businesses/mine` | Owner | Get the signed-in owner's business |
| `PATCH` | `/api/businesses/:id` | Owner | Update an owned business |
| `POST` / `GET` | `/api/businesses/:businessId/staff` | Owner | Create staff / list safe staff details |
| `POST` / `GET` | `/api/businesses/:businessId/services` | Owner for create; public for list | Create or list active services |
| `PATCH` / `DELETE` | `/api/services/:id` | Owner | Update or deactivate an owned service |
| `POST` | `/api/businesses/:businessId/services/:serviceId/queue` | Owner | Open or reuse today's queue |
| `GET` | `/api/businesses/:businessId/services/:serviceId/queue` | Public | Get today's queue status and the ID needed to join |
| `GET` | `/api/businesses/:businessId/queues` | Owner or assigned staff | List today's business queues |
| `PATCH` | `/api/queues/:id/status` | Owner | Pause, resume, or close a queue |
| `GET` | `/api/queues/:id` | Public | Get public queue information |
| `POST` | `/api/queues/:id/join` | Public | Join an open queue as a guest |
| `GET` | `/api/queue-entries/track/:code` | Public | Get status, position, and approximate wait for a tracking code |
| `GET` | `/api/queues/:id/entries` | Owner or assigned staff | List safe queue-entry details |
| `POST` | `/api/queues/:id/next` | Owner or assigned staff | Call the next waiting customer |
| `PATCH` | `/api/queue-entries/:id/complete` | Owner or assigned staff | Complete a called entry |
| `PATCH` | `/api/queue-entries/:id/skip` | Owner or assigned staff | Skip a waiting or called entry |

Business and service request bodies are validated by the API. Staff and owner responses omit password hashes; customer-facing queue endpoints do not expose customer phone numbers.

## Testing

Run the backend API/model suite:

```sh
npm --prefix server test
```

Build the frontend for production:

```sh
npm --prefix client run build
```

The backend tests use Node's built-in test runner and exercise route behavior with mocked model operations; they do not require a live MongoDB instance. A live end-to-end run requires a valid `MONGO_URI`.

## Screenshots

Screenshots are not included yet. Add captures here when available:

- Home and business browsing: _Screenshot placeholder_
- Owner dashboard and service management: _Screenshot placeholder_
- Queue management: _Screenshot placeholder_
- Guest join confirmation and tracking: _Screenshot placeholder_

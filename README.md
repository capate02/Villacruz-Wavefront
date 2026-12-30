# Wavefront & Villa Cruz Resort

Reservation and resort management application with a Node.js API and browser interfaces for customers, staff, and administrators.

## Run locally

1. Install Node.js 20 or later and MySQL.
2. In `Backend`, copy `.env.example` to `.env` and fill in the database and private settings.
3. Install and start the API:

   ```powershell
   cd Backend
   npm ci
   npm start
   ```

4. Open [http://localhost:5000/](http://localhost:5000/). The Node server serves both the frontend and API. When using a separate local Live Server, the frontend API helper uses port 5000 automatically.

## Deploy with Render

The root `render.yaml` describes a single Node web service. It serves the browser pages and API from one HTTPS origin, so the frontend can call `/api` without a hardcoded production URL. Render uses the documented Node build and start commands and checks `/api/health`.

1. Push this repository to GitHub, then create a Render Blueprint from that repository.
2. Provide the environment values requested by the Blueprint. Set `DB_NAME` to the exact schema name created in TiDB Cloud; this project uses `wavefront_villacruz` (underscore), not the Render service name `wavefront-villacruz` (hyphen). Use a production MySQL host and database. Remote MySQL hosts automatically use TLS; Render’s Blueprint also sets `DB_SSL=true`. Keep database credentials, SMTP credentials, signup codes, JWT secrets, and payment keys in the hosting provider’s environment settings only.
3. Provision the application database and load its schema before using the app. **This repository currently does not include a base database schema or migration file**, and the existing local database could not be reached while preparing this deployment. Do not use a data dump containing customer records as a substitute for a schema export.
4. Configure working SMTP credentials before customer registration; production registration intentionally fails without email delivery configured.
5. Set `ADMIN_SIGNUP_CODE` and `STAFF_SIGNUP_CODE` to private random strings at least 32 characters long. The short local code `223173` does not meet the backend’s access-code requirement. Keep these values private and enter them only on the signup page when provisioning accounts.
6. The Render Blueprint prompts for `PAYMONGO_SECRET_KEY` and `PAYMONGO_WEBHOOK_SECRET`. Enter both in Render’s private environment settings using the same PayMongo mode (test or live). For local development, put them in `Backend/.env`; never place them in `.env.example` or browser code.
7. Register `https://YOUR-APP.onrender.com/api/webhooks/paymongo` in PayMongo and subscribe to the `checkout_session.payment.paid` event. Payment confirmation depends on this signed webhook.

If the frontend is hosted separately, add `<meta name="wavefront-api-base" content="https://YOUR-API-HOST/api">` in each page’s `<head>` or update the shared API configuration, then allow that frontend origin with `ALLOWED_ORIGINS` on the backend.

## Environment files

`Backend/.env.example` contains placeholders only. `Backend/.env` is local and must never be committed. Root `.gitignore` excludes environment secrets, dependencies, and local editor files.

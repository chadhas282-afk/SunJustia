# SunJustia - Deployment Guide (Render & Vercel)

This project consists of:
- **Backend**: Node.js Express API in [`backend-js/`](file:///Users/sahilchadha/untitled%20folder%202/SunJustia/backend-js)
- **Frontend**: Vite + React (TypeScript) app in [`frontend/`](file:///Users/sahilchadha/untitled%20folder%202/SunJustia/frontend)

---

## Option 1: Deploy on Render (Single Web Service — Recommended)

You can deploy both the frontend and backend together in **one** Render Web Service (no Blueprint or separate static site required):

1. Push your code to GitHub or GitLab.
2. Go to [Render Dashboard](https://dashboard.render.com/) → **New +** → **Web Service**.
3. Connect your repository and keep **Root Directory** blank (`./`).
4. Set:
   - **Runtime:** `Node`
   - **Build Command:** `npm run build`
   - **Start Command:** `npm start`
5. Add optional Environment Variables:
   - `GEMINI_API_KEY`: *(Optional)* Your Google AI Studio API key (`AIza...`). If left blank, the built-in statutory Indian Law legal database fallback will serve advice.
   - `DATABASE_URL`: *(Optional)* PostgreSQL connection string with pgvector.
6. Click **Create Web Service**. Express automatically serves the built `frontend/dist` app and handles `/api/*` routes on the same URL.

*(A [`render.yaml`](file:///Users/sahilchadha/untitled%20folder%202/SunJustia/render.yaml) Blueprint is also included if you prefer two separate Render services via **Blueprints**.)*

---

## Option 2: Deploy on Vercel

A pre-configured [`vercel.json`](file:///Users/sahilchadha/untitled%20folder%202/SunJustia/vercel.json) is included for monorepo and serverless deployment.

### Method A: Monorepo Deployment (Frontend + Backend on Vercel)
1. Push your repository to GitHub.
2. In the [Vercel Dashboard](https://vercel.com/new), import your repository.
3. Keep the Root Directory as `SunJustia` (or `./` if `SunJustia` is the repo root).
4. Vercel will automatically read `vercel.json`:
   - Builds `backend-js/server.js` using `@vercel/node` for `/api/*` endpoints.
   - Builds `frontend` using `@vercel/static-build` into `dist` with SPA routing.
5. Add any Environment Variables (`GEMINI_API_KEY`, `DATABASE_URL`) in the Vercel project settings.

### Method B: Frontend on Vercel + Backend on Render/Railway
1. Import just the `frontend` folder into Vercel.
2. Framework Preset: **Vite**.
3. Build Command: `npm run build`
4. Output Directory: `dist`
5. In Environment Variables, set:
   ```env
   VITE_API_URL=https://your-backend-service.onrender.com
   ```
6. Deploy! The frontend's [`vercel.json`](file:///Users/sahilchadha/untitled%20folder%202/SunJustia/frontend/vercel.json) handles client-side route rewrites.
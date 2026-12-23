# SunJustia - Deployment Guide (Render & Vercel)

This project consists of:
- **Backend**: Node.js Express API in [`backend-js/`](file:///Users/sahilchadha/untitled%20folder%202/SunJustia/backend-js)
- **Frontend**: Vite + React (TypeScript) app in [`frontend/`](file:///Users/sahilchadha/untitled%20folder%202/SunJustia/frontend)

---

## Option 1: Deploy on Render (Recommended for Full-Stack)

A complete Infrastructure-as-Code blueprint is included in [`render.yaml`](file:///Users/sahilchadha/untitled%20folder%202/SunJustia/render.yaml).

### Steps:
1. Push your code to GitHub or GitLab.
2. Go to your [Render Dashboard](https://dashboard.render.com/).
3. Click **New +** and select **Blueprint**.
4. Connect your SunJustia repository.
5. Render will automatically detect `render.yaml` and provision:
   - **`sunjustia-backend`** (Node.js Web Service)
   - **`sunjustia-frontend`** (Static Site)
   - Automatically configure `VITE_API_URL` on the frontend pointing to your backend!
6. In your backend service settings on Render, set the following environment variables:
   - `GEMINI_API_KEY`: *(Optional)* Your Google AI Studio API key (`AIza...`). If left blank, the built-in statutory Indian Law legal database fallback will serve advice.
   - `DATABASE_URL`: *(Optional)* PostgreSQL connection string with pgvector.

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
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
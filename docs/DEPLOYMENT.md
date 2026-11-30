# Deployment Guide (Render + Vercel)

## 1. Backend Deployment on Render
1. Push the repository to GitHub (`main` branch).
2. In Render Dashboard, create a **New Web Service** (or **New Blueprint** using `render.yaml` at the repo root):
   - **Root Directory**: `backend`
   - **Build Command**: `npm install && npx prisma generate && npm run build`
   - **Start Command**: `npx prisma db push && npm run start:prod`
   - **Health Check Path**: `/api/health`
3. Set the following **Environment Variables** in Render:
   - `DATABASE_URL` = Your PostgreSQL connection string (Neon / Render Postgres / Supabase)
   - `JWT_SECRET` = Strong random secret string
   - `FRONTEND_URL` = Your Vercel deployment URL (e.g. `https://mittai-healthcare.vercel.app`)
   - `RAZORPAY_KEY_ID` = Your Razorpay Key ID (`rzp_test_...`)
   - `RAZORPAY_KEY_SECRET` = Your Razorpay Key Secret

## 2. Frontend Deployment on Vercel
1. In Vercel Dashboard, import the same GitHub repository.
2. Set **Root Directory** to `frontend`.
3. Framework Preset: **Vite**.
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Add **Environment Variable** in Vercel:
   - `VITE_API_URL` = Your Render backend URL (e.g. `https://mittai-healthcare-api.onrender.com`)
5. Deploy! `frontend/vercel.json` handles SPA routing rewrites automatically.
6. Copy the live Vercel URL back into Render's `FRONTEND_URL` env var so CORS allows requests from your deployed frontend.

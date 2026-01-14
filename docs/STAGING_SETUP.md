# Setting Up Your Staging Environment

This guide will help you set up a **Cloud Database** (PostgreSQL) and a **Staging Server** so we can test with real data.

## Phase 1: Create a Cloud Database (The Data Layer)
We will use **Supabase** (or Neon) because it gives you a free, managed PostgreSQL database instantly.

1.  **Sign Up**: Go to [https://supabase.com/](https://supabase.com/) and sign in with GitHub.
2.  **Create Project**: Click "New Project".
    *   **Name**: `vmark-staging`
    *   **Region**: Mumbai (or nearest)
    *   **Password**: *Generate a strong password and save it!*
3.  **Get Configuration**:
    *   Once the project creates (takes ~1 min), go to **Project Settings** (Cog icon) -> **Database**.
    *   Find the **Connection String** section.
    *   Switch to **URI** mode.
    *   Copy the string. It looks like:
        `postgresql://postgres.xxxx:[YOUR-PASSWORD]@aws-0-ap-south-1.pooler.supabase.com:6543/postgres`
    *   **Replace `[YOUR-PASSWORD]`** with the real password you saved in step 2.
    *   **Important**: Add `?pgbouncer=true` to the end if using Supabase Pooler (recommended for Serverless), or just use the direct connection for now.

## Phase 2: Connect Local App to Staging DB
Before creating a full cloud server, let's connect your *running* local backend to this new cloud database. This is the fastest way to start testing "Staging".

1.  **Update Environment**:
    Open `backend/.env` and update:
    ```env
    DATABASE_URL="postgresql://postgres.xxxx:password@host:port/postgres?schema=public"
    ```
    *(Paste the one you got from Supabase)*

2.  **Push Schema**:
    Run this command in your terminal (`backend` folder):
    ```bash
    npx prisma db push
    ```
    *This creates all your tables (Tenants, Invoices, Plans) in the new cloud DB.*

3.  **Restart Backend**:
    Stop and restart `npm run start:dev`.

**🎉 Result**: Your local backend is now saving data to the Cloud!

---

## Phase 3: Create Staging Server (Optional / Full Deployment)
If you want the backend *itself* to run on the cloud (so you don't need your laptop running):

We will use **Render** (easiest for Node.js).
*(Prerequisite: Push your code to a GitHub Repository)*

1.  **Sign Up**: Go to [https://render.com/](https://render.com/) and login with GitHub.
2.  **New Web Service**: Click "New" -> "Web Service".
3.  **Connect Repo**: Select your `vmark-ledger` repository.
4.  **Configure**:
    *   **Root Directory**: `backend`
    *   **Build Command**: `npm install && npx prisma generate && npm run build`
    *   **Start Command**: `npm run start:prod`
    *   **Environment Variables** (Add these):
        *   `DATABASE_URL`: (The Supabase URL from Phase 1)
        *   `PORT`: `10000` (Render default)
        *   `JWT_SECRET`: (Any secret string)
5.  **Deploy**: Click "Create Web Service".

Render will build and deploy your API. It provides a URL like `https://vmark-backend.onrender.com`.

## Phase 4: Connect Frontend
Finally, point your frontend to the new server.

1.  Update `web/.env` (or Vercel env vars):
    ```env
    NEXT_PUBLIC_API_URL="https://vmark-backend.onrender.com"
    ```
2.  Deploy frontend to Vercel (optional).

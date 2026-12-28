# CodeTrace — Free-Tier Deployment Guide

Everything here uses free tiers (no paid Judge0 required).

## 1. Database (Free Postgres)
SQLite (`file:./dev.db`) works locally, but serverless platforms like Vercel do not persist local files.
1. Create a free Postgres database on [Neon](https://neon.tech) or [Supabase](https://supabase.com).
2. In `prisma/schema.prisma`, change:
   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
   }
   ```
3. Run locally (pointing to your Postgres URL) or in CI:
   ```bash
   npx prisma db push
   ```

## 2. Environment Variables (Vercel Project Settings)
| Variable | Required | Value |
| :--- | :--- | :--- |
| `DATABASE_URL` | Yes | Your Neon/Supabase Postgres connection string |
| `NEXTAUTH_URL` | Yes | `https://your-app.vercel.app` |
| `NEXTAUTH_SECRET` | Yes | Random 32-byte hex (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) |
| `GROQ_API_KEY` | Recommended | Enables AI Mode tracing & Python step explanations |
| `GEMINI_API_KEY` | Optional | Enables detailed "Explain" button (`gemini-2.5-flash`) |
| `ENABLE_UNSAFE_LOCAL_EXEC` | Leave unset/`false` | Keeps host `python`/`g++`/`java` exec blocked in production |

## 3. What Runs Where in Production (Zero Cost)
- **JavaScript & TypeScript:** 100% browser Web Worker (`acorn` + `sucrase`).
- **Python:** Auto-falls back to **Pyodide (browser WASM)** when server exec is blocked (`403`).
- **SQL (SQLite) & MongoDB (NoSQL):** 100% in-browser (`sql.js` WASM & safe custom parser).
- **C/C++ & Java:** Server execution is safely disabled in serverless production unless you self-host in an isolated container with `ENABLE_UNSAFE_LOCAL_EXEC=true`.
- **Tests Tab:** Uses free Piston endpoint (`emkc.org/api/v2/piston/execute`).

## 4. Extensions
After deploying, set your production URL (`https://your-app.vercel.app`):
- **VS Code Extension:** Setting `codetrace.serverUrl`
- **Browser Extension:** Popup **Server URL** input (synced via `chrome.storage.sync`)

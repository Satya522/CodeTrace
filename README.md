<div align="center">
  <img src="public/hero_banner.jpg" alt="CodeTrace Banner" width="100%" />

  <br/>
  <br/>

  <a href="#">
    <img alt="CodeTrace Logo" src="public/logo-wordmark.png" width="600">
  </a>
  
  <p><b>See your code think. Step by step.</b></p>
  
  <p>
    A next-generation interactive execution engine that visualizes call stacks, heap memory,<br/>
    and algorithm flows in real-time — bridging the gap between abstract code and physical execution.
  </p>
  <p>
    <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-050505?style=for-the-badge&logo=nextdotjs&logoColor=00E676" alt="Next.js" /></a>
    <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-050505?style=for-the-badge&logo=typescript&logoColor=00E676" alt="TypeScript" /></a>
    <a href="https://tailwindcss.com/"><img src="https://img.shields.io/badge/Tailwind-050505?style=for-the-badge&logo=tailwind-css&logoColor=00E676" alt="Tailwind CSS" /></a>
    <a href="https://github.com/Satya522/CodeTrace/actions/workflows/ci.yml"><img src="https://github.com/Satya522/CodeTrace/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  </p>
  
  <p>
    <a href="https://trycodetrace.vercel.app"><img src="https://img.shields.io/badge/%F0%9F%A2%A2%20Live%20Demo-00E676?style=for-the-badge&logoColor=white" alt="Live Demo" /></a>
    <a href="#-time-travel-debugging"><img src="https://img.shields.io/badge/%E2%9C%A8%20Features-050505?style=for-the-badge" alt="Features" /></a>
    <a href="#directory-structure"><img src="https://img.shields.io/badge/%E2%9A%99%EF%B8%8F%20Architecture-050505?style=for-the-badge" alt="Architecture" /></a>
    <a href="#-data-structures--algorithms--20-sections"><img src="https://img.shields.io/badge/%F0%9F%93%9A%20The%20Library-050505?style=for-the-badge" alt="The Library" /></a>
    <a href="#requires-nodejs-1817"><img src="https://img.shields.io/badge/%F0%9F%9A%80%20Quick%20Start-050505?style=for-the-badge" alt="Quick Start" /></a>
    <a href="#contributions-are-what-make-the-open-source-community-such-an-incredible-place-to-learn-and-build-any-contribution-is-greatly-appreciated"><img src="https://img.shields.io/badge/%F0%9F%A4%9D%20Contributing-050505?style=for-the-badge" alt="Contributing" /></a>
  </p>
</div>

<br/>
<br/>

<div align="center">
  <img src="public/headers/the_philosophy.svg" alt="The Philosophy" />
  
  <h3><i>"Most developers write code. The top one percent understand exactly how it executes."</i></h3>
  
  <br/>

  <p>
    CodeTrace exists to close that gap. Instead of relying on scattered <code>console.log()</code> calls or a static debugger,<br/>
    CodeTrace parses your source into an Abstract Syntax Tree, hooks into a deterministic sandbox runtime,<br/>
    and streams the live state of the Call Stack, the Heap, and the Execution Pointer into a cinematic, glassmorphic canvas.
  </p>

  <br/>

  <h4><b>We don't just run your code. We render its mechanics.</b></h4>

  <p>
    Every mutation — a variable reassignment, a pushed stack frame, a newly allocated object on the heap — <br/>
    becomes a visible, scrubbable event on a timeline you fully control.
  </p>
</div>

<br/>
<br/>

<div align="center">
  <img src="public/headers/features.svg" alt="Features" />
</div>

<br/>

### 🕰️ Time Travel Debugging
> Scrub through execution like a video. Pause, rewind, fast-forward, or step frame-by-frame through a pure, immutable history of every memory mutation your program makes.

### 🧠 Deep Memory Inspection
> Watch the Call Stack manage lexical environments in real time while the Heap allocates objects, draws reference pointers, and maps circular dependencies as force-directed graphs.

### 🌐 Multi-Language Core
> Trace **JavaScript**, **TypeScript**, **Python** (Pyodide WASM), **SQL (SQLite)**, and **MongoDB** step-by-step right in the browser, plus compile & run **Java**, **C++**, and **C** on hosted deployments via **Wandbox** (and run full local tracing when self-hosted).

### 🏁 Algorithm Race Mode
> Pit two algorithms head-to-head — QuickSort vs. BubbleSort — and watch array mutations, comparisons, and operation counts race side-by-side in real time.

### ✨ AI Cognition Layer
> The active execution pointer streams to the Gemini API, which returns contextual, human-readable explanations of exactly why your code is behaving the way it is.

### 🖥️ Responsive Workspace
> Toggle instantly between Laptop Mode (horizontal split) and Tablet Mode (vertical split) — the workspace reflows without losing execution state.

<br/>
<br/>

<div align="center">
  <img src="public/headers/architecture.svg" alt="Architecture" />
</div>

CodeTrace runs on a decoupled, high-performance pipeline so that heavy trace compilation never blocks the UI thread.

1. **Deterministic Execution Engine** — every mutation, assignment, and pointer shift compiles down to a strict, ordered JSON delta payload. This is what makes the execution timeline scrubbable in any direction, forwards or backwards, with zero drift.
2. **High-Fidelity Render Pipeline** — AST nodes map spatially onto Canvas and React Flow surfaces. As the call stack pushes and pops, state transitions animate seamlessly via Framer Motion.
3. **Integrated AI Cognition (Gemini)** — the engine doesn't only show what happened. It sends the active trace context to Gemini and streams back why it happened, in plain language.

**Directory Structure**

```text
CodeTrace/
├── .github/                # CI workflow & issue/PR templates
├── app/                    # Next.js 14 App Router — pages, layouts, API routes
│   ├── algorithms/         # /algorithms route — the 52-section library UI
│   ├── api/                # Route handlers (trace, AI, auth, snippets, share)
│   ├── embed/              # Embeddable visualizer views (live & VS Code)
│   └── s/[id]/             # Short-URL shared snippet page
├── src/
│   ├── __tests__/          # Vitest unit tests
│   ├── backend/            # Auth, Prisma client, sandbox helpers, AI service
│   ├── database/           # SQL (sql.js), NoSQL parser & Web Workers
│   ├── frontend/           # Components, engines (JS/TS, Pyodide, C++, Java), views
│   └── content/            # Markdown content & 52-section library
├── prisma/                 # Database schema (PostgreSQL / Supabase)
├── public/                 # Static assets & PWA files
├── DEPLOY.md               # Free-tier deployment guide (Vercel + Supabase/Neon)
├── CONTRIBUTING.md         # Contribution guidelines
├── vitest.config.ts        # Unit test config
├── .env.example            # Environment variable template
└── README.md
```

<br/>
<br/>

<div align="center">
  <img src="public/headers/the_52-section_premium_library.svg" alt="The 52-Section Premium Library" />
</div>

CodeTrace ships with a massive, interactive computer-science encyclopedia built directly into the platform — every entry paired with live, traceable code, not static text.

<details>
<summary><strong>🟢 Data Structures & Algorithms — 20 Sections</strong></summary>
<br/>
<ul>
  <li><b>Linear structures:</b> Arrays, Linked Lists (Singly, Doubly, Circular), Stacks, Queues, Hash Tables</li>
  <li><b>Trees & Graphs:</b> Binary Trees, BSTs, AVL Trees, Tries, MSTs (Kruskal / Prim), Shortest Path (Dijkstra)</li>
  <li><b>Paradigms:</b> Two Pointers, Sliding Window, Greedy, Dynamic Programming, Backtracking</li>
</ul>
</details>

<details>
<summary><strong>🔵 Database Engineering — 15 Sections</strong></summary>
<br/>
<ul>
  <li><b>PostgreSQL:</b> ACID, Joins, Window Functions, CTEs, Indexing (B-Tree, GIN), EXPLAIN plans</li>
  <li><b>MongoDB:</b> Aggregation Pipelines, BSON, Replica Sets, Sharding</li>
  <li><b>Redis:</b> In-memory caching, Pub/Sub, Eviction Policies (LRU / LFU)</li>
</ul>
</details>

<details>
<summary><strong>🟡 Language Internals — 17 Sections</strong></summary>
<br/>
<ul>
  <li><b>JavaScript / TypeScript:</b> Event Loop, Microtasks, Closures, V8 fundamentals, Generics</li>
  <li><b>Python:</b> Global Interpreter Lock (GIL), Generators, Decorators, Dunder methods</li>
  <li><b>C++ / Java:</b> Pointers, Memory Leaks, RAII, JVM Architecture, Garbage Collection</li>
</ul>
</details>

<br/>
<br/>

<div align="center">
  <img src="public/headers/quick_start.svg" alt="Quick Start" />
</div>

Requires Node.js 18.17+.

```bash
# 1. Clone the repository
git clone https://github.com/Satya522/CodeTrace.git
cd CodeTrace

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env

# 4. Push database schema (PostgreSQL / Supabase)
npx prisma db push

# 5. Launch the dev server
npm run dev
```

Once running, open `http://localhost:3000` to enter the workspace. Run unit tests anytime with `npm test`.

For production deployment (Vercel + free Postgres), see [DEPLOY.md](DEPLOY.md).

<br/>
<br/>

<div align="center">
  <img src="public/headers/environment_variables.svg" alt="Environment Variables" />
</div>

Populate `.env` with the following to unlock full functionality:

| Variable | Required For |
|----------|--------------|
| `DATABASE_URL` | Prisma pooled PostgreSQL connection string (Supabase / Neon) |
| `DIRECT_URL` | Prisma direct PostgreSQL connection string (for `db push` / migrations) |
| `NEXTAUTH_URL` | Base URL for NextAuth callbacks (e.g. `https://trycodetrace.vercel.app`) |
| `NEXTAUTH_SECRET` | Secures JWT/session tokens (required in production) |
| `GEMINI_API_KEY` | Google Gemini API key for AI Mode (`/api/ai-trace`) and Explain (`/api/ai-explain`) |
| `GEMINI_MODEL` | Optional Gemini model override (defaults to `gemini-flash-lite-latest` / `gemini-2.5-flash`) |
| `GROQ_API_KEY` | Optional — legacy Python hybrid trace enhancement when self-hosted |

<br/>
<br/>

<div align="center">
  <img src="public/headers/tech_stack.svg" alt="Tech Stack" />
</div>

| Layer | Technology |
|-------|------------|
| **Framework** | Next.js 14 (App Router), React 18, TypeScript 5.4 |
| **UI & Animation** | Tailwind CSS 3.4, Framer Motion 13, Glassmorphism design system |
| **Code Editor** | Monaco Editor — the VS Code engine, in-browser |
| **AI Engine** | Google Gemini API |
| **Database** | Prisma ORM + PostgreSQL (Supabase) |
| **Visualization** | Custom Canvas API, React Flow (force-directed memory maps) |
| **Execution Core** | In-browser JS/TS Web Worker (`acorn` + `sucrase`), Pyodide WASM (Python), `sql.js` (SQLite), NoSQL parser, Wandbox API (Java/C++/C & Tests) |

<br/>
<br/>

<div align="center">
  <img src="public/headers/accessibility_and_ux.svg" alt="Accessibility & UX" />
</div>

CodeTrace is built to be beautiful and usable by everyone.

- **Screen-reader support** — visually impaired developers can "hear" code execution step-by-step, not just see it.
- **Reduced-motion toggle** — complex algorithm animations respect `prefers-reduced-motion` and can be fully disabled.
- **Contrast-checked palette** — every glassmorphic surface in the dark UI is tuned to meet accessible contrast ratios.

<br/>
<br/>

<div align="center">
  <img src="public/headers/roadmap.svg" alt="Roadmap" />
</div>

- [x] Phase 1 — Multi-language AST parsing & heap memory visualizer
- [x] Phase 2 — Gemini AI integration & the 52-section curriculum
- [ ] Phase 3 — Multiplayer Race Mode (real-time collaborative visualization)
- [ ] Phase 4 — Native VS Code extension
- [ ] Phase 5 — 3D WebGL visualizations for graphs and matrices

<br/>
<br/>

<div align="center">
  <img src="public/headers/contributing.svg" alt="Contributing" />
</div>

Contributions are what make the open-source community such an incredible place to learn and build. Any contribution is greatly appreciated.

1. Fork the project
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes using [conventional commits](https://www.conventionalcommits.org/) (`git commit -m "feat: add some AmazingFeature"`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

> **Tip:** press <kbd>.</kbd> on this repository's GitHub page to open a full in-browser VS Code editor for quick exploration.

<br/>
<br/>

<div align="center">
  <img src="public/headers/license.svg" alt="License" />
</div>

Distributed under the MIT License. See [LICENSE](LICENSE) for details.

<br/>
<br/>

<div align="center">
  <a href="https://github.com/Satya522">
    <img src="https://img.shields.io/badge/CONTACT%20ME-CODETRACE%20CREATOR-00E676?style=for-the-badge&logo=github&logoColor=050505&labelColor=1a1a1a" alt="Contact Creator" />
  </a>
  <br/><br/>
  <p><i>CodeTrace is open-source software. If it helped you understand your code a little better, consider leaving a ⭐.</i></p>
</div>

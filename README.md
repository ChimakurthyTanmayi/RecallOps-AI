# RecallOps AI — Intelligent Incident Response & Memory System

> **Every Incident Teaches. Every Response Gets Smarter.**

RecallOps AI is an AI-powered incident response platform that combines **Google Gemini** (`@google/genai`) for deep error-log investigation with **Hindsight by Vectorize** (`@vectorize-io/hindsight-client`) for persistent long-term engineering memory.

Unlike stateless chatbots or simple vector RAG lookups, RecallOps AI uses Hindsight's **Retain**, **Recall**, and **Reflect** operations so only **engineer-verified resolutions** are stored and reused to improve future incident responses.

---

## Core Architecture

- **Frontend:** React 19 + TypeScript + Tailwind CSS v4 + Recharts
- **Backend:** Node.js + Express (`server.ts`) with Vite middleware in development
- **AI Engine:** Google Gemini API (`@google/genai`, `ai.interactions.create`, model `gemini-4-hydrogen`) — strictly server-side
- **Long-Term Memory:** Hindsight by Vectorize (`@vectorize-io/hindsight-client`) — `retain`, `recall`, `reflect`, `listMemories`
- **Persistence:** Atomic server-side JSON store (`data/recallops-db.json`) seeded with 3 clearly labeled demonstration incidents (`INC-001`, `INC-002`, `INC-003`)

---

## Project Structure

```text
├── server.ts                  # Express + Vite server & REST API routes
├── server/
│   ├── db.ts                  # Incident store, demo seed data, memory audit log & pattern clustering
│   ├── gemini.ts              # Server-side @google/genai structured incident analyzer
│   └── hindsight.ts           # @vectorize-io/hindsight-client integration (retain, recall, reflect)
├── src/
│   ├── App.tsx                # Workspace shell, sidebar & top bar routing
│   ├── types.ts               # Shared TypeScript domain interfaces
│   ├── index.css              # Dark navy/charcoal theme & typography tokens
│   └── components/
│       ├── DashboardView.tsx
│       ├── NewIncidentView.tsx
│       ├── InvestigationView.tsx
│       ├── HistoryView.tsx
│       ├── MemoryExplorerView.tsx
│       ├── HackathonDemoView.tsx
│       ├── SettingsView.tsx
│       ├── Sidebar.tsx
│       └── StatusIndicators.tsx
├── .env.example
├── package.json
└── README.md
```

---

## Setup & Environment Variables

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables** (copy `.env.example` to `.env` or set in Secrets):
   ```env
   GEMINI_API_KEY="your-gemini-api-key"
   HINDSIGHT_API_URL="https://api.hindsight.vectorize.io"
   HINDSIGHT_API_KEY="your-hindsight-api-key"
   HINDSIGHT_BANK_ID="recallops-incidents"
   ```

   **Running Hindsight locally via Docker (optional):**
   ```bash
   docker run --rm -it -p 8888:8888 \
     -e HINDSIGHT_API_LLM_API_KEY="$GEMINI_API_KEY" \
     ghcr.io/vectorize-io/hindsight:latest
   ```
   When `HINDSIGHT_API_KEY` is omitted, the backend automatically probes `http://localhost:8888`. If Hindsight is unreachable, RecallOps AI honestly reports the disconnected status in the Dashboard, Memory Explorer, and Settings without fabricating memory retrieval.

3. **Run the development server:**
   ```bash
   npm run dev
   ```

4. **Build and start for production:**
   ```bash
   npm run build
   npm start
   ```

---

## Incident Response & Memory Workflow

1. **Submit Incident:** Engineer enters title, description, error logs, affected service, severity, and timestamp in **New Incident**.
2. **Hindsight Recall:** Backend queries Hindsight (`client.recall`) for semantically and structurally related historical incidents.
3. **Gemini Investigation:** Server calls `ai.interactions.create` with both current error logs and recalled Hindsight memories. Unverified root causes are explicitly labeled as **Unverified Hypotheses**.
4. **Engineer Verification:** Engineer selects `Solution worked`, `Solution partially worked`, or `Solution failed` and enters the confirmed root cause and verified fix.
5. **Verified Retention Only:** Only solutions verified as working are retained in Hindsight (`client.retain`). Partial or failed attempts are logged locally without polluting future recommendations.
6. **Pattern Intelligence (`Reflect`):** Memory Explorer runs `client.reflect` to synthesize recurring failure clusters across retained incidents.

---

## Interactive Hackathon Demonstration Instructions

Navigate to **Interactive Memory Demo** (or click **Memory Demo** in the top bar):

- **Scenario 1 — Without Previous Memory:**
  Runs Gemini against an empty isolated Hindsight bank (`0` memories retrieved) for an Order Service `pg-pool` timeout incident and displays the baseline ungrounded recommendation.
- **Scenario 2 — With Previous Memory:**
  Retains a verified Checkout Service `pg-pool` leak resolution into Hindsight, submits the Order Service timeout incident, retrieves the retained fix via `recall` + `reflect`, and demonstrates side-by-side what the AI knew before, what it remembered, what it learned, and how Gemini's recommendation improved.

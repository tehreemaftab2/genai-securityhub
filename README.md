# Sentinel AI — Upgraded Real-World Cybersecurity Platform

Sentinel AI preserves all existing Sentinel AI modules, UI design tokens, 1,000-alert dataset (`ALT-1001`–`ALT-2000`), 92 entities, 2,000 connections, action logs, and Part 6A AI analysis snapshot while upgrading the platform into a unified full-stack Node.js + React cybersecurity platform running on port **3000**.

## Architecture

- **Frontend:** React 19, Vite 8, Tailwind CSS v4, `@xyflow/react`, `recharts`, `lucide-react`, `react-router-dom`
- **Backend:** Express 5 + TypeScript (`server.ts`) with Vite dev middleware in development and static `dist/` serving in production
- **Data Store:** Pre-seeded from the original Sentinel AI SQLite snapshot (`server/data/seed.json`) with JSON runtime persistence (`server/data/runtime_state.json`)
- **AI Engine:** Server-side `@google/genai` Interactions API (`gemini-helium`) for RAG chat, alert explanations, scan narratives, unified threat summaries, and multimodal screenshot OCR, with honest deterministic fallback when `GEMINI_API_KEY` is not set
- **Security:** AES-256-GCM encryption for stored OAuth tokens, bcryptjs password hashing, signed HMAC session tokens, safe in-memory file uploads (`.eml` and images are never executed), prompt-injection filtering, and audit logging

## Windows Laptop Installation & Run Guide

1. Install **Node.js 20+** (Node.js 22 recommended) from <https://nodejs.org>.
2. Extract the project ZIP and open PowerShell in the project folder.
3. Copy `.env.example` to `.env` and fill in only the integrations you want to activate:
   ```powershell
   Copy-Item .env.example .env
   ```
4. Install dependencies and start the platform:
   ```powershell
   npm install
   npm run dev
   ```
5. Open <http://localhost:3000>.
6. For a production build:
   ```powershell
   npm run build
   npm start
   ```

Default local analyst login (created on first run; change or register a new account in **Settings**):
- Email: `analyst@sentinel.local`
- Password: `Sentinel@2026`

## 15 Platform Modules

1. **Overview Dashboard** (`/`) — KPIs, status distribution chart, AI summary, recent activity, unified cross-platform threats, and paginated alert table
2. **Email Security** (`/email-security`) — manual email analysis, safe `.eml` MIME/header forensics (SPF, DKIM, DMARC, Reply-To spoofing, SHA-256 attachment hashing), screenshot OCR, Gmail & Outlook OAuth status
3. **WhatsApp Security** (`/whatsapp-security`) — copied message & screenshot analysis for OTP scams, fake prizes, payment fraud, suspicious links (never claims unsupported personal chat access)
4. **Instagram Security** (`/instagram-security`) — authorized Meta Graph API status plus manual DM, scam comment, bio link, profile URL, and screenshot scanning
5. **Facebook Security** (`/facebook-security`) — authorized Business Page/Messenger status plus manual Page, post, comment, message, and screenshot scanning
6. **Unified Manual Scanner** (`/scanner`) — text, URL, domain, IP, SHA-256/SHA-1/MD5 hash, profile link, `.eml`, and screenshot OCR scanner with automatic correlation
7. **Connected Accounts** (`/connected-accounts`) — official integration status, OAuth authorize/disconnect flows, permissions, and setup guides
8. **Threat Intelligence** (`/threat-intelligence`) — real VirusTotal API v3 URL/domain/IP/hash lookup cross-checked against local scans and unified threats
9. **Device Security** (`/device-security`) — Wazuh Manager API endpoint monitoring with honest disconnected state and Windows agent installation guide
10. **Security Alerts** (`/alerts`, `/alerts/:alertId`) — full 1,000+ alert queue, entity investigation, Part 6A AI score/anomaly panel, and on-demand RAG **Explain with AI**
11. **Threat Graph** (`/threat-graph`) — interactive attacker → alert → victim graph plus cross-platform unified threat banner
12. **Incident Investigation** (`/investigations`) — unified cross-platform correlated incidents with shared evidence, timeline, status updates, and Part 6A clustered incidents
13. **AI Assistant** (`/ai-assistant`) — grounded RAG chat with `[S1]`/`[S2]` citations, confidence scoring, and honest Gemini/fallback indicator
14. **Reports** (`/reports`) — live CSV & JSON exports for summaries, unified threats, scans, alerts, and audit logs plus print support
15. **Settings** (`/settings`) — analyst auth (register/login/logout), retention policy & scan pruning, correlation confidence threshold, and audit log viewer

## Official Integration Setup (5 Practical Integrations)

| Integration | Env Vars | Notes |
|---|---|---|
| Gmail API (Google OAuth 2.0) | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | Uses read-only scope `gmail.readonly` |
| Microsoft Graph (Outlook) | `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_TENANT_ID`, `MICROSOFT_REDIRECT_URI` | Delegated `Mail.Read`, `offline_access`, `User.Read` |
| Meta Graph API (Instagram, Facebook, WhatsApp Business) | `META_APP_ID`, `META_APP_SECRET`, `META_REDIRECT_URI`, optional `WHATSAPP_CLOUD_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | Requires Business/Creator accounts and Meta App Review for non-role users |
| VirusTotal API v3 | `VIRUSTOTAL_API_KEY` | Live URL, domain, IP, and hash reputation checks (free tier rate limits apply) |
| Wazuh Manager API | `WAZUH_API_URL`, `WAZUH_API_USER`, `WAZUH_API_PASSWORD` | Install Wazuh Windows Agent on your laptop before expecting live endpoint telemetry |

## Implemented Features vs. Requiring External Credentials

- **Works out of the box (no keys required):** Full 1,000-alert SOC dashboard, Threat Graph, Part 6A AI incident clustering & anomaly scores, manual Email/WhatsApp/Instagram/Facebook/Unified Scanner, safe `.eml` MIME/SPF/DKIM/DMARC forensics, attachment SHA-256 hashing, deterministic threat heuristics, cross-platform unified threat correlation & de-duplication, RAG AI Assistant (deterministic extractive fallback), CSV/JSON exports, auth/RBAC, retention pruning, and audit logs.
- **Requires external credentials / approval:** Live Gemini AI synthesis & screenshot OCR (`GEMINI_API_KEY`), Gmail live mailbox OAuth, Outlook live mailbox OAuth, Instagram/Facebook/WhatsApp Business live API access (Meta App Review), live VirusTotal reputation lookups (`VIRUSTOTAL_API_KEY`), and live Wazuh laptop telemetry (Wazuh Manager + Windows Agent).

## Known Limitations

- Personal private WhatsApp chats cannot be accessed via unsupported APIs by design.
- In ephemeral cloud preview containers, runtime state persists in `server/data/runtime_state.json` until the container resets; on a Windows laptop it persists on disk across restarts.
- OAuth callback URLs default to `http://localhost:3000/...` and must match the redirect URI registered in Google Cloud, Microsoft Entra ID, and Meta Developer portals.

# BriefReady

**Turn one pasted client request into an editable, quote-verified project brief.**  
*Team ubams · Akash N (Solo Participant)*

> **Core Principle:** *AI proposes · Code verifies · You decide.*  
> Every **Confirmed** point must be backed by a verbatim quote verified in the client's original words. Anything vague or omitted is explicitly marked **Unclear** or **Missing** (`To be confirmed`)—never invented.

---

## 15-Second Judge Test Guide

Click any preset in the **Quick Test Presets** bar at the top of the app to test all three named improvements immediately:

1. **Proof Check (`1. Vague Request`):**
   - Loads `"Build a modern website quickly"`.
   - Click any point or quote pill on the right → the exact matching phrase highlights and scrolls in the left **Original Request** panel.
   - Code-level Proof Check blocks any `Confirmed` label that lacks a verbatim substring match.
2. **Client Reply Loop (`Fill sample reply` → `Merge Reply & Show Changes`):**
   - Click **Fill sample reply** in the *Client Reply Loop* card, then click **Merge Reply & Show Changes**.
   - Inspect the **Change List** (`Missing → Confirmed`, `Unclear → Confirmed`) and watch the **Weighted Brief Readiness** score update live.
3. **Conflict Detector (`2. Contradictory Request`):**
   - Loads a request with clashing deadlines, conflicting budgets, and a static-vs-dashboard scope mismatch.
   - Inspect the **Conflict Detector** banner and click either conflicting quote pill to highlight it in the source text.

---

## Key Features & Tech Stack

- **Stack:** Next.js (App Router), TypeScript, Tailwind CSS, Zod, Vitest
- **AI & Reliability:**
  - **OpenRouter API** (`OPENROUTER_API_KEY`, default `google/gemini-2.0-flash-lite-001:free`)
  - **Direct Google Gemini API** (`GEMINI_API_KEY`, optional fallback)
  - **Deterministic Rule-Based Fallback:** Automatically activates if no key is set or an API quota/network error occurs, so the app never fails during a demo.
- **Weighted Readiness & Question Prioritization:**
  - Categories are weighted by project risk (*Pages & Features* 22%, *Core Deliverable* 20%, *Deadline* 18%, *Definition of Done* 14%, *Content* 10%, *Budget & Constraints* 8%, *Responsibilities* 4%, *Visual Style* 4%).
  - Active conflicts deduct readiness points until resolved and rank first in **Client Questions**.
- **Exports:** One-click copy for **Markdown Brief** and **Prioritised Client Questions**.

---

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Add your OpenRouter API key to `.env.local`:
   ```env
   OPENROUTER_API_KEY=sk-or-v1-...
   OPENROUTER_MODEL=google/gemini-2.0-flash-lite-001:free
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Run the Vitest evaluation suite (10-sample benchmark + Proof Check + Conflict Detector + Reply Loop):
   ```bash
   npm test
   ```

---

## Responsible Design & AI Disclosure

- **Privacy:** No server database or request-text logging. Saved drafts stay in browser `localStorage`.
- **Prompt Injection Defense:** Client text is wrapped inside `<client_request>` / `<client_reply>` data tags and rendered as plain text.
- **Human Oversight:** Every label and summary is editable in the UI, and nothing is ever sent automatically.
- **AI Disclosure:** Built by Akash N with coding and planning assistance from Antigravity / Claude.

# Prompt Mentor

A classroom tutor for learning prompt engineering. No login and no database — progress stays in the browser for the current session.

## Run Locally

**Prerequisites:** Node.js 20+

1. Install dependencies:
   `npm install`
2. Create `.env.local` with:
   - `MISTRAL_API_KEY` from [Mistral AI Studio](https://console.mistral.ai/) (free Experiment plan, phone verification, no credit card)
3. In Mistral's admin console, turn **off** using API data for model training (Privacy / opt-out).
4. Run the app:
   `npm run dev:full`

`npm run dev` starts the Vite frontend only. Use `npm run dev:full` so `/api/grade-learning` is available.

## Classroom shortcuts

Open a specific module directly:

- `/zero` — Zero-shot
- `/few` — Few-shot
- `/cot` — Chain-of-Thought
- `/selection` — Technique Selection

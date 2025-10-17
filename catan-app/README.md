# Catan Starter Coach
## Problem Statement
- Practise the Catan opening without playing a full match by simulating the first two settlement rounds against an AI opponent.
- Explain why certain placements dominate by surfacing production, diversity, port, and road scores for each decision.
- Enable mates to review identical boards through shareable deterministic seeds for collaborative feedback.

## Feature Tour
- **Seeded board generator**: `src/core/board/builder.ts` assembles reproducible 19-hex layouts, shuffles resources, assigns legal chit pairings and positions harbours with even spacing.
- **Interactive placement round**: `src/ui/components/BoardPreviewLive.tsx` enforces the snake-order opener, applies the distance rule and animates AI turns across Easy, Medium and Hard difficulties.
- **Insights panel**: `src/ui/components/PlacementInsightsPanel.tsx` narrates score breakdowns, resource coverage, missing gaps, and AI best response deltas once the human locks settlements.
- **Shareable links**: `src/ui/components/BoardPreview.tsx` keeps the active seed in the URL and exposes a “Copy link” action so reviewers can reload identical boards instantly.
- **Scoring + simulation**: Helpers in `src/core/scoring/` evaluate settlements, run Monte Carlo rollouts, and quantify long term production edges.

## How To Run Locally
```bash
# 0. Move into catan-app directory
cd catan-app

# 1. Install dependencies
npm install

# 2. Start the development server
npm run dev
# Visit http://localhost:3000
```

## Testing & Quality Gates
- `npm test` — Jest suite covering board generation, geometry maths, placement state, scoring engine, simulator and insight hooks.
- `npm run lint` — ESLint with Next.js and Prettier rules to enforce TypeScript and React consistency.
- `npm run build` — Next.js Turbopack build doubles as a type check and verifies production assets compile.

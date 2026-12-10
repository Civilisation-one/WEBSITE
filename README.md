# Civilisation.One — WEBSITE

Civilisation.One is a developing public-benefit platform for distributed knowledge, research, engineering, collaboration and evidence-based coordination.

## Core mission

- Improve collective intelligence.
- Support scientific research and engineering.
- Promote evidence-based decisions.
- Build transparent digital governance.
- Enable collaboration across education, technology and humanitarian projects.

## Platform modules

- Global Hub and CivScore Globe
- VIREÁX multi-model orchestration
- MirrorME local intelligence and member sovereignty
- Thin Line Engine research
- GTIMS threat intelligence and measurement
- Kowalski–Kardashev Framework (KKF-002)

## Kowalski–Kardashev Framework

KKF-002 maintains independent measurement systems:

- **Kowalski Scale (M):** living human cognition, reasoning, wisdom, judgement, learning and collective human development.
- **Kardashev Technological Profile (K):** non-living technological systems, including energy, AI, computing, robotics, infrastructure, automation and resilience.
- **Interaction records:** measure how living and non-living systems affect one another without merging entity identity or scores.
- **Asymmetry (A):** a normalized comparison, unavailable until the technological composite is calibrated and a complete human M measurement exists.

The classical Kardashev energy index is reported separately from AI and other technological capability dimensions. No composite technological K or combined CV score is published until its component scales are calibrated. M above 2 remains speculative and is excluded from empirical scoring.

The implementation contract is documented in [KKF-002](docs/KKF-002-INDEPENDENT-LIVING-TECHNOLOGY.md). The framework endpoint is `/api/kkf`; the explanatory page is `/dashboard/civscore/framework`.

**Measurement integrity:** the API reports measurements as unavailable until verified datasets are connected. Simulated, asserted, unavailable and verified values must never be presented as interchangeable.

## Stack

- Next.js 16
- React 19
- TypeScript
- Supabase / PostgreSQL
- react-globe.gl and Three.js

## Install and run

Requirements: Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open `http://localhost:3000/hub`.

## Quality checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Deploy to Cloudflare Workers

The site runs on Cloudflare Workers through the [OpenNext adapter](https://opennext.js.org/cloudflare). Configuration lives in `wrangler.jsonc` and `open-next.config.ts`.

```bash
npm run cf:preview   # build and serve locally in the Workers runtime (http://localhost:8787)
npm run cf:deploy    # build and deploy (requires `npx wrangler login` or CLOUDFLARE_API_TOKEN)
```

For automatic deploys, connect this repository in the Cloudflare dashboard (**Workers & Pages → Create → Import a repository**) with:

- Build command: `npx opennextjs-cloudflare build`
- Deploy command: `npx wrangler deploy`

Server-side secrets (`MKONE_ROUTER_URL`, `MKONE_ROUTER_TOKEN`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `APP_ORIGIN`, …) must be set as Worker variables/secrets. For local Workers previews, put them in `.dev.vars`.

`next` is pinned to a stable 16.4 release because `@opennextjs/cloudflare` 1.20.x does not yet support Next 16.5.

## Linux desktop application

A standalone Linux AppImage is produced by GitHub Actions. Open **Actions → Linux AppImage**, run the workflow, and download the generated artifact.

For the source-based installer, review the script before execution:

```bash
curl -fsSL https://raw.githubusercontent.com/Civilisation-one/WEBSITE/main/scripts/install-linux.sh -o install-civilisation-one.sh
less install-civilisation-one.sh
bash install-civilisation-one.sh
```

## Privacy and evidence

Exact personal member locations are not displayed. MirrorME users appear only as anonymized clusters unless explicit opt-in exists. Every public measurement should have a declared source, method, time interval, uncertainty, evidence status and revision history.

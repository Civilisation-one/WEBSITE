# WEBSITE
<img width="3840" height="1080" alt="image" src="https://github.com/user-attachments/assets/5a6ec8ad-a90b-40a7-a9a0-69b52b542bdd" />

[![Python](https://img.shields.io/badge/Python-3.12+-blue.svg)]()
[![License](https://img.shields.io/badge/License-MIT-green.svg)]()
[![Status](https://img.shields.io/badge/Status-Active%20Development-orange.svg)]()
[![Version](https://img.shields.io/badge/Version-0.1.0-blue.svg)]()


# Civilisation.One is Quantum AI Hybrid, distributed knowledge and coordination platform designed to improve how individuals, communities, institutions, and nations organize knowledge, collaborate, and solve complex problems.
  Rather than functioning as a traditional social network, its objective is to provide a structured ecosystem where information becomes verified knowledge and knowledge can be transformed into practical action.

Core Mission
Improve collective intelligence.
Promote evidence-based decision making.
Support scientific research and engineering.
Build transparent digital governance.
Enable global collaboration across education, technology, science, and humanitarian projects.
Platform Architecture

The platform is organized around several interconnected components:
```text
Earth as interface.
Nodes as civilization organs.
Flows as verified action.
Trust as measurable health.
Achievements as visible progress.
```

## Core Features

- CIVILISATION.ONE Global Hub
- Multi-model AI orchestration
- Quantum Reasoning Experiments
- CV Score engine
- Distributed computing (DePIN)
- Score-based node display
- The Thin Line 3D
- MirrorME
- Alerts and achievements
- Privacy-safe member clustering model

## Stack

```text
Next.js
React
TypeScript
Tailwind CSS
react-globe.gl
Three.js
Qiskit
PennyLane
D-Wave
```

## Linux AppImage (Desktop Application)

A standalone Linux desktop build is produced by GitHub Actions. It bundles the Global Hub website with an Electron desktop shell, so users do not need to install Node.js or clone the source repository.

- Open the repository's **Actions → Linux AppImage** workflow and select **Run workflow**, or push a version tag such as `v0.1.0`.
- Download the `civilisation-one-linux-x64` workflow artifact when the build completes.
- Make the downloaded file executable and launch it:

```bash
chmod +x Civilisation.One-0.1.0-x86_64.AppImage
./Civilisation.One-0.1.0-x86_64.AppImage
```

AppImage desktop integration depends on the Linux desktop environment; users can also pin the running application or create a launcher manually. The existing source-based installer remains available below.

## Linux Desktop Installation

Install the production Global Hub locally and create an application-menu entry plus a Desktop shortcut (where the Desktop folder is available). The shortcut starts the local web server and opens the Hub in your browser.

**Requirements:** Git, curl, npm, and Node.js 20.9 or newer.

Review the installer before running it:

```bash
curl -fsSL https://raw.githubusercontent.com/Civilisation-one/WEBSITE/main/scripts/install-linux.sh -o install-civilisation-one.sh
less install-civilisation-one.sh
bash install-civilisation-one.sh
```

Or, if you have reviewed and trust the installer, run it directly:

```bash
curl -fsSL https://raw.githubusercontent.com/Civilisation-one/WEBSITE/main/scripts/install-linux.sh | bash
```

The installer clones or updates the repository, installs npm dependencies, builds the production website, adds a launcher and menu entry, and copies a desktop shortcut if your Desktop folder exists. It uses your home directory and does not require root privileges.

Click **Civilisation.One** in your application menu or Desktop to open the Hub at `http://127.0.0.1:3000/hub`.

## Install

```bash
npm install
```

## Run

```bash
npm run dev
```

Open:

```text
http://localhost:3000/hub
```

API test:

```text
http://localhost:3000/api/hub/sphere
```
Civilisation Score:

```text
Purpose Statement
The Kardashev Scale measures how much energy a civilization can harness.
The Kowalski Score measures how effectively a civilization can understand,
integrate, and apply information. Together they provide a dual assessment
of power and wisdom, helping identify developmental strengths, systemic risks,
and pathways toward sustainable civilizational advancement. This framing positions
the Kowalski Score not as a replacement for the Kardashev Scale, but as its essential
complement: shifting focus from raw capability to informational maturity, collective intelligence, and wisdom.

The Two-Axis Civilisation Score Framework
Axis	         Scale	Measures	   Regime Split	                      Primary              Concern
Kardashev (K)	  0.0 – 6.66	     Energy harnessing & control	      Infrastructure	    Technological power
Kowalski (M)	  0.0 – 6.66	      Information integration & wisdom	Scientific	        Collective understanding
CV_Score	      0.0 – 6.66	      Civilisation Score Summary      	Mathematical	      Collective Summary

Why Two Dimensions Matter
A single-axis scale (energy only) fails to capture the Asymmetry Gap —
when power grows faster than wisdom. The Civilisation Score addresses this by plotting civilizations in a 2D space.

Current Framework Summary
-Current humanity ≈ K0.63

###Kardashev Index (K) — Energy Mastery
0.0 – 0.7: Pre-industrial / Early industrial
0.7 – 1.0: Planetary transition
1.0 – 1.5: Mature planetary
1.5 – 2.0: Stellar

###Marek Score (M) — Informational Maturity 
0.00–0.50 → Fragmented
0.50–1.00 → Structured
1.00–1.50 → Integrated
1.50–2.00 → Wisdom

###Theoretical Regime (KR) (M 2.01 – 6.66)

-2.00–3.00 → Extraterrestrial
-3.00–4.00 → Post-biological
-4.00–5.00 → Higher-dimensional
-5.00–6.00 → God-like
-6.00–6.66 → Creator / Ultimate Intelligence

###Civilisation Score Quadrants
SCORE (M 0.00 – 2.00)

0.50–2.00 → cv_score
0.50–6.00 → education_score
0.50–6.00 → science_score
0.50–6.00 → health_score
0.50–6.00 → safety_score
0.50–6.00 → environment_score
0.50–6.00 → technology_score
0.50–6.00 → governance_score
0.50–6.00 → happiness_score
0.50–6.00 → trust_score

```
## Project Structure

```text
/app
  /hub
    page.tsx
  /api
    /hub
      /sphere
        route.ts
/components
  /sphere
    AlertsPanel.tsx
    GlobalScorePanel.tsx
    HubSphere.tsx
    NodePopup.tsx
    ScoreBadge.tsx
    SphereControls.tsx
    SphereLegend.tsx
/lib
  civScore.ts
  hubSphereData.ts
  nodeDisplay.ts
  sphereMetrics.ts
/types
  hub.ts
```

## Privacy Rule

No exact personal member locations are displayed. MirrorME users must appear only as anonymized clusters unless explicit opt-in exists.

## Strong Platform Rule

Every visible point must eventually connect to a real platform object:

```text
node account
country profile
member cluster
proposal
funding channel
education program
research project
audit log
blockchain transaction
MirrorME identity state
```

## Status

```text
Current status: test platform ready
Primary interface: Global Hub Sphere
Primary metric: Civilisation.One Score
Primary rule: every visual node must map to a real platform object
```

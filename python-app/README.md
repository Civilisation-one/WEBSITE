# Civilisation.One Python Website

A server-rendered Python edition of the Civilisation.One dashboard. It keeps the
same public identity and four navigation modules while removing the React/Next.js
editing layer.

## What is included

- FastAPI application with Jinja templates and responsive HTML/CSS.
- Banner and Civilisation.One logo.
- Routes: `/`, `/api-keys`, `/depin`, `/thin-line-engine`, `/login`, `/mirrorme`.
- MirrorME session → consented onboarding → stored goal memory → router request →
  auditable response.
- SQLite goal-memory and audit ledger with export.
- Deterministic local router fallback; optional server-side OpenAI Responses API.
- CSRF validation, HttpOnly cookies, security headers, input limits, and no browser-side secrets.
- Automated end-to-end tests and Docker deployment files.

This is a working prototype, not production account authentication. It grants no
execution authority and does not claim that multiple external agents ran.

## Start on Windows

Open Git Bash, PowerShell, or Command Prompt inside this folder—not in your user
home directory.

```powershell
py -m venv .venv
.venv\Scripts\activate
python -m pip install -r requirements-dev.txt
python -m uvicorn app:app --reload
```

Open <http://127.0.0.1:8000>.

## Start on Linux or macOS

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-dev.txt
python -m uvicorn app:app --reload
```

## Edit the website

Most routine changes require only these files:

| Change | File |
| --- | --- |
| Headlines, statements, navigation and module text | `content.json` |
| Colours, spacing, layout and responsive design | `static/css/site.css` |
| Banner | `static/img/civilisation-one-banner.png` |
| Logo | `static/img/civilisation-one-logo.jpg` |
| Page structure | `templates/*.html` |
| Python routes, storage and router behaviour | `app.py` |

`content.json` is loaded for every page request, so saved text changes appear on
the next browser refresh while the server is running.

## Test

```bash
python -m pytest -q
```

Then test the user flow manually:

1. Visit `/login` and start a prototype session.
2. Complete all five onboarding fields and grant consent.
3. Submit a Router request.
4. Open the response audit details.
5. Export the SQLite audit ledger.
6. End the session and verify that memory remains.
7. Start again, choose **Forget memory and audits**, and verify erasure.

## Optional model connection

Model calls go only through the MKONE router in civ-intelligence-layer (ADR-001);
this app holds no provider keys. Copy `.env.example` to `.env` and point it at a router:

```dotenv
MKONE_ROUTER_URL=http://127.0.0.1:8787
MKONE_ROUTER_TOKEN=replace-locally
MIRRORME_FALLBACK_MODE=enabled
```

Never commit `.env`. If no router is configured, the deterministic rules engine keeps
the entire flow testable without any model.

## Docker

```bash
cp .env.example .env
docker compose up --build
```

The application is available on port `8000`. The `data` directory is mounted so
the SQLite ledger survives container replacement. Keep one application worker
while using SQLite.

## Deployment reality

Uploading these source files to ordinary FTP storage will not run Python. Use a
Python-capable service or a one.com VPS with Python, an ASGI process manager and
an Nginx reverse proxy. The exact `app.civilisation.one` DNS and VPS procedure is
in [`deploy/DEPLOYMENT.md`](deploy/DEPLOYMENT.md). In production:

- set `C1_COOKIE_SECURE=true` behind HTTPS;
- store secrets in the host's environment-variable manager;
- replace prototype sessions with real authentication and account-level access control;
- move from SQLite to PostgreSQL before using multiple workers or instances;
- configure backups, logging, monitoring and rate limits;
- complete security and privacy review before storing real user data.

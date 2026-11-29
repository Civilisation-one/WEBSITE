# Civilisation.One Website — Node Registration & Pitch Sections

**Repository:** `Civilisation-one/WEBSITE`  
**Status:** Product specification / implementation brief  
**Purpose:** Extend the existing website into the public-facing entry point for Civilisation.One: explain the platform, communicate distinct pitches, and onboard member nodes safely.

## 1. Goals

1. Explain Civilisation.One clearly to the public.
2. Offer three audience-specific pitch experiences: **Investors**, **Users / Members**, and **Developers** — each with video and written content.
3. Allow a visitor to register a node / member account and begin onboarding.
4. Preserve node sovereignty, privacy, security, evidence transparency, and honest status reporting.
5. Connect registration to existing QID/passwordless authentication and platform services; do not create a parallel identity system.

## 2. Site map

- `/` — landing page and platform overview
- `/platform` — architecture, principles, capabilities, current status
- `/pitch/investors` — investor pitch (video + text)
- `/pitch/members` — user/member pitch (video + text)
- `/pitch/developers` — developer pitch (video + text)
- `/register` — node registration / account onboarding
- `/login` — existing authentication
- `/hub` — authenticated Global Hub
- `/node/onboarding` — post-registration node setup
- `/privacy`, `/terms`, `/security` — legal, privacy and security information

## 3. Landing page

Hero:
- **Headline:** “Collective intelligence. Verified knowledge. Coordinated action.”
- Explain in plain language that Civilisation.One is a distributed knowledge, AI and coordination platform—not simply another social network.
- Primary CTA: **Register a Node**
- Secondary CTAs: **Explore the Platform**, **Watch the Pitches**

Recommended sections:
1. Hero + concise mission
2. The problem: fragmented information, low trust, disconnected expertise and coordination
3. The response: member nodes, collective knowledge, evidence verification, AI orchestration and collaboration
4. Architecture diagram / interactive overview
5. What members can do (learn, research, collaborate, contribute, build)
6. Transparency and safeguards: evidence labels, privacy, member sovereignty, human-authorised actions
7. Audience pitch cards linking to the three pitch pages
8. Current development status—clearly distinguish live, prototype, planned and research features
9. Node-registration CTA
10. Footer: documentation, security, privacy, governance, contact and repositories

## 4. Three pitch pages — video and text

Each pitch page must contain:
- A video player with poster image, captions/subtitles, transcript, accessible controls and a clear fallback if no video is published.
- Written pitch directly below or alongside the video; do not make the message video-only.
- A short summary, key points, CTA and FAQ.
- Video assets must be configurable via environment/CMS or a content manifest; do not hard-code a third-party video URL into components.
- Do not use autoplay with sound.

### Investors
**Purpose:** communicate opportunity, problem, solution, differentiation, roadmap, business model hypotheses, traction and funding / partnership request.

Written outline:
1. Problem and market context
2. Civilisation.One platform and product layers
3. Why the architecture is differentiated (distributed nodes, evidence-first knowledge, hybrid AI, coordination)
4. Target users / adoption pathways
5. Current state and verified milestones
6. Roadmap and key risks
7. Business model options, explicitly labelled as proposed unless approved and validated
8. Investment / strategic partnership CTA

No guaranteed returns, unsupported market-size figures, or claims of established traction. Any metrics must have definitions, dates and sources.

### Users / Members
**Purpose:** show what a person can gain, contribute and control.

Written outline:
1. Why join: knowledge, learning, collaboration and projects
2. Member node concept: a participant's sovereign point in the network
3. Features available now vs planned
4. Privacy and control: profile visibility, permissions, data access and export/deletion policy
5. How registration and onboarding work
6. Community expectations and responsible contribution
7. CTA: **Register Your Node**

Avoid implying that registration grants financial, political or governance authority unless the relevant policy explicitly provides it.

### Developers
**Purpose:** attract engineers, researchers, maintainers and technical collaborators.

Written outline:
1. Technical vision and system boundaries
2. Architecture overview: web interface, identity/QID, APIs, node services, knowledge layer, VIREÁX orchestration and verification
3. Repository map and contribution entry points
4. API / contract / documentation links
5. Development setup, test and contribution standards
6. Security reporting and review process
7. Current engineering priorities and clearly marked issues
8. CTA: **Explore Repositories** / **Join Development**

Do not claim APIs or interfaces are stable unless versioned and documented.

## 5. Node registration flow

### Step 1 — Account
- Email-based passwordless QID registration / login, using the existing auth system.
- Validate email and rate-limit requests.
- No password collection unless the identity architecture explicitly adds it.

### Step 2 — Node profile
Collect only necessary fields:
- Display name (required)
- Node type: **Individual / Community / Institution / Research / Developer / Other**
- Optional short description
- Optional interests / areas of contribution
- Country or broad region only if volunteered; do not request precise location by default
- Optional website / public links

### Step 3 — Consent and boundaries
- Required acceptance of Terms and Privacy Notice
- Separate optional consent for public profile display
- Separate optional consent for public node visibility on the Global Hub
- Explain data use and withdrawal / deletion pathways
- Never bundle optional visibility consent with required registration

### Step 4 — Create node
- Create a node record linked to the authenticated QID/member identity.
- Assign a unique node ID server-side.
- Initial status: **Registered / Pending onboarding** (not “verified”).
- Record a durable audit event.
- Prevent duplicate or unauthorised identity-node linking.

### Step 5 — Onboarding
Show a checklist:
- Complete profile
- Choose privacy / visibility settings
- Read platform orientation
- Connect or create a project (optional)
- Explore Global Hub
- Review contribution and evidence standards

Allow the user to skip optional steps and return later.

## 6. Node states and visibility

Suggested lifecycle (subject to existing contracts):
`REGISTERED → ONBOARDING → ACTIVE`
Additional states: `SUSPENDED`, `DEACTIVATED`, `PENDING_REVIEW`.

State transitions must be server-authorised and audited. Registration alone must not imply verification, trust score, contribution reputation, or governance authority.

Global Hub display:
- Show only nodes with explicit public visibility consent.
- Never expose exact personal member locations.
- Private / hidden nodes must not leak through API responses, search, map clustering or analytics.
- A public node card should show display name, node type, approved description and opted-in links only.

## 7. Technical implementation direction

Use the existing website stack and authentication:
- Next.js / React / TypeScript
- Existing QID passwordless authentication
- Supabase for profile/node persistence, with Row-Level Security
- API/server-side validation and audit event
- Existing Global Hub integration; avoid a second sphere or duplicate profile store

Proposed data model (adapt to existing migrations before creating):
- `nodes`: id, qid/member_id, display_name, node_type, description, status, visibility, created_at, updated_at
- `node_consents`: node_id, consent_type, version, granted_at, revoked_at
- `node_links`: node_id, link_type, url, visibility
- `node_audit_events`: event_id, node_id, actor_id, action, metadata, created_at

Use database constraints, RLS, server-side authorization, input validation, CSRF protection where applicable, anti-abuse/rate limits, secure cookies, and audit logging. Never trust client-supplied node IDs, status, permissions or consent state.

## 8. Component outline

- `Hero`
- `PlatformOverview`
- `ArchitectureOverview`
- `AudiencePitchCard`
- `PitchVideo` (caption/transcript support)
- `PitchTranscript`
- `NodeRegistrationForm`
- `NodeTypeSelector`
- `ConsentControls`
- `RegistrationSuccess`
- `NodeOnboardingChecklist`
- `NodeVisibilitySettings`
- `StatusBadge`

## 9. Acceptance criteria

- All three pitch pages have functioning video configuration, accessible captions/transcripts and complete written pitch sections.
- Visitors can reach registration from the homepage and every pitch page.
- Registration uses the existing identity/auth flow; no duplicate login system is introduced.
- A node is created only after successful authenticated registration and required consent.
- Unique node ID and status are assigned server-side.
- Visibility is private by default; public visibility requires separate explicit consent.
- Public APIs return only approved public fields.
- Member node location is not exposed.
- Users can review and change visibility settings and find the account/data-control path.
- Registration, consent and lifecycle changes are auditable.
- Tests cover success, invalid input, duplicate linking, unauthorised access, consent revocation, private-node leakage and rate limiting.
- UI states are responsive, keyboard accessible and usable with screen readers.
- Live, prototype, planned and research features are labelled honestly.

## 10. Delivery phases

**Phase A — Public communication:** landing page, platform overview, three pitch pages, video/transcript content structure.

**Phase B — Registration:** QID integration, profile/node creation, consent records, RLS and audit events.

**Phase C — Onboarding:** node checklist, visibility settings, profile editing and Global Hub integration.

**Phase D — Verification:** security review, accessibility review, integration tests, deployment and monitoring.

## 11. Content ownership

Pitch copy and videos should be version-controlled or managed through a reviewed content system. Each published claim about capabilities, metrics, partners, funding, milestones or traction must have an owner and evidence/source. Research hypotheses and roadmap items must be labelled as such.

---

**Implementation instruction:** Inspect the current WEBSITE routes, auth flow, Supabase schema, migrations and tests before implementing. Reuse existing components and contracts. Do not overwrite or duplicate working registration/authentication code. Deliver changes as a reviewable branch/PR with test results and a list of remaining blockers.

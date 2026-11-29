# WEBSITE Homepage Implementation Plan

**Repository:** Civilisation-one/WEBSITE  
**Scope:** Public homepage refresh with node-registration CTA, investor/member/developer pitch sections, and direct Global Hub/CivScore integration.  
**Delivery state:** Homepage changes committed; video production and deeper node-registration implementation remain follow-on work.

## Phase 0 — Existing system review (complete)
- Confirmed Next.js/React/TypeScript site and current homepage component `components/Hub.tsx`.
- Preserved the existing platform index, architecture list, public charter, and CivScore route.
- Reused current QID registration/login destination (`/login`) rather than inventing a parallel authentication flow.
- Confirmed existing Global Hub entry point `/dashboard/civscore`.

## Phase 1 — Homepage public entry points (implemented)
- Hero has two clear CTAs: Register Your Node and Explore the Global Hub.
- Header navigation includes Pitches, Global Hub and Register Node.
- Three audience sections/cards:
  - Investors & partners: opportunity, architecture, milestones, roadmap, risk and partnership.
  - Users / members: participation, learning, privacy, node identity.
  - Developers / researchers: APIs, contracts, testing, security, engineering participation.
- Video placeholders are explicitly labelled as not yet published. No fake video embeds or autoplay.
- Audience cards contain written overview and functional section anchors.
- Developer link leads to the Civilisation-one GitHub organisation.
- Responsive CSS added for cards and hub panel; existing visual design tokens reused.

## Phase 2 — Global Hub integration (implemented)
- Added a dedicated homepage Global Hub section with link to the existing interactive CivScore globe.
- Kept globe itself in the existing route to avoid duplicating the interactive map and its dependencies.
- Copy states that displayed map data should be interpreted according to its actual data/status; it does not imply every point is live or verified.

## Phase 3 — Pitch video production (pending)
- Produce and review three audience-specific videos.
- Add configurable video source, poster, captions/subtitles and transcript.
- Replace placeholders only after assets and source URLs are approved.
- Do not autoplay audio; support keyboard and mobile playback.

## Phase 4 — Node registration UX (pending; uses existing QID auth)
- Audit current `/login` QID registration/authentication and existing profile/node contracts.
- Add authenticated node setup if not already supported:
  - node display name and type
  - optional description and contribution interests
  - private-by-default visibility
  - separate explicit opt-in for public profile and Hub visibility
  - consent version and audit event
- Create node IDs and status server-side. Registration must not imply verification, reputation, or governance authority.
- Enforce backend authorization and database row-level security; avoid trusting client-side identity, status, or consent values.
- Add onboarding checklist and account/data-control path.

## Phase 5 — Verification / release gate (pending)
- Run ESLint, TypeScript, existing test suite, and production build.
- Check desktop/mobile, keyboard navigation, reduced motion, accessible headings and link targets.
- Verify no dead CTA destinations and no private member/node information exposed in Hub APIs.
- Record results and known limitations in the PR/release notes.

## Current implementation notes
- The video cards are placeholders, not published video content.
- The Member CTA points to the current QID login/register flow.
- The Global Hub link points to the existing CivScore route.
- This commit does not implement backend node-registration schema or change authentication.

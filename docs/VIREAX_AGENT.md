# VIREÁX · Crystalline Collective Intelligence pilot

VIREÁX is an advisory workflow in the Civilisation.One WEBSITE. It is not a conscious entity or an automated authority. It gives authenticated members a way to contribute sector measurements, inspect shared measurements, produce a deterministic cross-sector brief and record one human decision per brief. It does not control equipment or claim scientific validation.

## Setup

1. Configure the existing Supabase passwordless sign-in with `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
2. Apply `supabase/migrations/202609270001_vireax_collective_agent.sql` to the same Supabase project.
3. Run `npm ci`, `npm run typecheck`, `npm test`, `npm run build`, and open `/vireax` after signing in.

## Workflow and boundary

- Observations contain sector, metric, numeric value, unit, timestamp, optional HTTPS evidence link and visibility. Visibility defaults to private. Collective sharing requires an explicit checkbox in the interface. Do not enter personal or precise household data.
- Row-level security gives signed-in users their own observations and collective observations. The API strips contributor IDs from responses for other people's observations. The UUID remains accessible to authenticated clients at the Supabase REST layer; treat it as pseudonymous, not anonymous.
- Members can delete their own observations, including shared ones. Already created briefs retain a snapshot summary and evidence hash, so deletion does not undo prior incorporation into other members' briefs. The interface discloses this before sharing.
- Briefs are deterministic and cite source IDs and a SHA-256 digest of the selected field values. The digest detects changes to that input snapshot; it is not an independent verification, signature or proof that the data is true.
- A decision may mark a brief approved for further **human review** or rejected. It never executes an action. The database denies update/delete permissions for briefs and decisions to authenticated users, but database administrators retain control. These are audit records, not a tamper-proof ledger.
- This pilot does not call a model provider, perform scientific inference, infer wellbeing, or combine personal MirrorME records. Additional AI synthesis must add a separately consented provider route and provenance.

## Data contract

GET `/api/vireax` returns observations, own briefs and own decisions. POST JSON with `action` equal to `observe`, `brief`, `decide` or `withdraw` performs the respective change. Each request uses the existing secure cookie and Supabase row-level security. POST requires a same-origin JSON request; responses are not cached. A missing session gives HTTP 401 and missing storage configuration gives HTTP 503.

## Next gate

Before a broad rollout: deploy and verify the SQL migration, exercise sign-in and storage in an isolated Supabase project, add rate limiting and an anti-abuse policy, review retention and data-subject rights, and test the experience with people from at least two real sectors. No operational claims follow from the example data.

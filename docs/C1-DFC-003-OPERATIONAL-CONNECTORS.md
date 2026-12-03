# C1-DFC-003 — Operational Data Connector Engine (Phase 1)

## Scope
A bounded server-side retrieval path for the first five Kowalski M statistical-source priorities. It does not calculate or publish a CivScore value.

## Connector status
| Source | Adapter | Phase |
|---|---|---|
| World Bank Open Data | Indicators API v2, SP.POP.TOTL | Implemented |
| UNESCO Institute for Statistics | UIS Data API | Blocked pending a pinned endpoint/response contract |
| WHO Global Health Observatory | OData, WHOSIS_000001 | Implemented |
| UNDP Human Development Data | HDRO data source | Blocked pending a pinned endpoint/response contract |
| OpenAlex | Works API publication-year count | Implemented |

## API
GET /api/civscore/connectors returns the connector register.
GET /api/civscore/connectors?connector=M-WB&country=GB&year=2024 retrieves one source observation. Live adapters: M-WB, M-WHO, M-OPENALEX.

The route uses fixed provider URLs; callers cannot supply an arbitrary upstream URL. It validates country/year, applies a 12-second upstream timeout, and rejects malformed/non-finite values.

## Evidence and scoring boundaries
- A successful HTTP response is only a retrieval event.
- All returned observations are UNVERIFIED, evidence grade E2.
- No connector can write K, M, Interaction, or a composite score.
- OpenAlex publication volume measures research activity, not research quality.
- WHO country/year selection does not combine sex, age, or other subgroups.
- UIS and UNDP return NOT_CONFIGURED (HTTP 501) until current API contracts are documented and tested. No guessed endpoints are used.
- No secret/API key is embedded in source code.

## Verification
Unit tests use deterministic mocked HTTP responses for the three implemented adapters and assert fail-closed behaviour for the two not-yet-configured sources. Real upstream smoke tests and repository CI remain required before production rollout.

## Upstream contracts
- World Bank Indicators API v2: https://datahelpdesk.worldbank.org/knowledgebase/articles/889392
- WHO GHO OData API: https://www.who.int/data/gho/info/gho-odata-api
- UNESCO UIS Data API resources: https://databrowser.uis.unesco.org/resources
- OpenAlex API: https://docs.openalex.org/

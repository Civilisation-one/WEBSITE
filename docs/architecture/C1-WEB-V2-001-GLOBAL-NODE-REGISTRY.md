# C1-WEB-V2-001 — Global Node Registry Architecture

**Author:** Bojan Petar Milanović (`@bis3946`)  
**Organisation:** Civilisation-one (`Civilisation.One`)  
**Specification:** `C1-WEB-V2-001` (v1.0)  
**Repository:** `Civilisation-one/WEBSITE`

## System, Security & Integration Architecture

```mermaid
flowchart TD
    B["Bojan Petar Milanovic (@bis3946) - Founder and Root Authority"] --> GOV["Governance and Verifiers (Human / Institutional)"]
    USER["Members, Institutions and DePIN Operators"] --> WEB["Civilisation.One Website v2 (Next.js + OpenNext + Cloudflare Workers)"]
    GOV --> WEB

    subgraph API["Registry API v1 (/api/v1)"]
        PUB["Public Read Endpoints (/countries, /nodes, /history)"]
        AUTH["Authenticated Write Endpoints (POST/PATCH /nodes, /attestations, /telemetry, /verification, /suspend)"]
        PERM["Permission and Privacy Guard (No Self-Approval, No Model Approval, No Member Coordinates)"]
        AUTH --> PERM
    end

    WEB --> PUB
    WEB --> AUTH

    subgraph DB["Supabase PostgreSQL (RLS + Append-Only Triggers)"]
        SRC["registry_sources (Provenance and SHA-256)"]
        CTY["registry_countries (ISO 3166 Canonical Records)"]
        NOD["registry_nodes (UUID + C1 Node Code + Independent Statuses)"]
        CAP["registry_node_capabilities"]
        ATT["registry_node_attestations (Public Key Fingerprints Only)"]
        TEL["registry_node_telemetry (Append-Only Observations)"]
        AUD["registry_audit_events (Hash-Chained Audit Log)"]

        SRC --> CTY
        CTY --> NOD
        NOD --> CAP
        NOD --> ATT
        NOD --> TEL
        CTY --> AUD
        NOD --> AUD
    end

    PUB --> CTY
    PUB --> NOD
    PERM --> NOD
    PERM --> ATT
    PERM --> TEL

    subgraph PLAT["Civilisation.One Platform Consumers (Phase 6)"]
        CIV["CivScore and Global Hub"]
        MIR["MirrorME (Consent-Controlled Identity)"]
        DEP["DePIN (Signed Infrastructure Telemetry)"]
        VIR["VIREAX and Thin Line Engine (Proposals and Assessment Only)"]
    end

    NOD --> CIV
    NOD --> MIR
    TEL --> DEP
    VIR -. "Read + Propose Only (Never Grants Verification)" .-> AUTH
```

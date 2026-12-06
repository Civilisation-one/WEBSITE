# MirrorME Core Schema — Entity Relationship Diagram

Source of truth: `mirrorme/database/migrations/0001_mirrorme_core_v1.sql`.

```mermaid

erDiagram
    USERS ||--o{ WORKSPACES : owns
    USERS ||--o{ WORKSPACE_MEMBERS : joins
    WORKSPACES ||--o{ WORKSPACE_MEMBERS : contains

    WORKSPACES ||--o{ FEEDS : contains
    FEEDS ||--o{ SOURCES : collects
    WORKSPACES ||--o{ SOURCES : owns

    WORKSPACES ||--o{ KNOWLEDGE_RECORDS : stores
    KNOWLEDGE_RECORDS ||--o{ KNOWLEDGE_SOURCES : cites
    SOURCES ||--o{ KNOWLEDGE_SOURCES : supports

    KNOWLEDGE_RECORDS ||--o{ KNOWLEDGE_RELATIONSHIPS : connects

    WORKSPACES ||--o{ MEMORY_PROPOSALS : receives
    MEMORY_PROPOSALS ||--o{ MEMORY_APPROVALS : requires
    MEMORY_PROPOSALS ||--o| MEMORIES : commits
    MEMORY_APPROVALS ||--o| MEMORIES : authorises

    WORKSPACES ||--o{ AUDIT_EVENTS : records
    USERS ||--o{ AUDIT_EVENTS : performs
```

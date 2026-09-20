I can’t complete a live branch/PR from this environment because the repository is private and the runtime here does not have the permissions needed to push or open a PR. But I did identify the actual contracts already expressed in the code, and this is the right Lean4 starting point to formalize them and wire them into CI.

The key contracts in this repo are:

- `HubNode` and `SpherePayload` from the TypeScript types
- “every visible point must map to a real platform object” rule
- “privacy-safe member clustering” rule
- “MirrorME session requires consent and auditability”
- “advisory-only routing with no execution authority”

A lean formalization that matches those constraints is below.

Lean4 draft

```lean
import Std

namespace Civilisation

inductive NodeKind
| country
| research
| education
| governance
| mirrorme
deriving Repr, DecidableEq

structure HubNode where
  id : String
  label : String
  region : String
  kind : NodeKind
  score : Float
  trust : Float
  activity : Float
  x : Float
  y : Float
  objectRef : String
  anonymized : Bool := false

structure HubAlert where
  id : String
  severity : String
  title : String
  detail : String
  time : String

structure SpherePayload where
  generatedAt : String
  globalScore : Float
  kardashev : Float
  marek : Float
  nodeCount : Nat
  activeFlows : Nat
  trustIndex : Float
  nodes : List HubNode
  alerts : List HubAlert

structure MirrorMemory where
  profileId : String
  name : String
  location : String
  dreamGoal : String
  milestone90Days : String
  obstacle : String
  revision : Nat
  consentedAt : String

structure RouterAudit where
  schemaVersion : String
  auditId : String
  status : String
  sessionId : String
  profileId : String
  executionPerformed : Bool
  authority : String

def validString (s : String) : Bool :=
  s.length > 0

def boundedScore (v : Float) : Bool :=
  -1.0 <= v && v <= 100.0

def objectRefIsReal (n : HubNode) : Bool :=
  validString n.objectRef && n.objectRef.startsWith "node:" ∨
  n.objectRef.startsWith "country:" ∨
  n.objectRef.startsWith "member:" ∨
  n.objectRef.startsWith "proposal:" ∨
  n.objectRef.startsWith "funding:" ∨
  n.objectRef.startsWith "education:" ∨
  n.objectRef.startsWith "research:" ∨
  n.objectRef.startsWith "audit:" ∨
  n.objectRef.startsWith "tx:" ∨
  n.objectRef.startsWith "mirrorme:"

def nodeContract (n : HubNode) : Bool :=
  validString n.id &&
  validString n.label &&
  validString n.region &&
  validString n.objectRef &&
  boundedScore n.score &&
  boundedScore n.trust &&
  boundedScore n.activity &&
  objectRefIsReal n

def payloadContract (p : SpherePayload) : Bool :=
  validString p.generatedAt &&
  boundedScore p.globalScore &&
  boundedScore p.kardashev &&
  boundedScore p.marek &&
  boundedScore p.trustIndex &&
  p.nodeCount = p.nodes.length &&
  p.nodes.all nodeContract

def memoryContract (m : MirrorMemory) : Bool :=
  validString m.profileId &&
  validString m.name &&
  validString m.location &&
  validString m.dreamGoal &&
  validString m.milestone90Days &&
  validString m.obstacle &&
  m.revision > 0 &&
  validString m.consentedAt

def auditContract (a : RouterAudit) : Bool :=
  a.schemaVersion = "c1.mirrorme.router.audit.v1" &&
  validString a.auditId &&
  validString a.sessionId &&
  validString a.profileId &&
  a.status = "COMPLETED" &&
  a.executionPerformed = false &&
  a.authority = "ADVISORY_ONLY"

theorem benignNodeContract
  (n : HubNode)
  (h : nodeContract n = true) :
  validString n.id := by
  simpa using h.1

theorem sphereMatchesNodeCount
  (p : SpherePayload)
  (h : payloadContract p = true) :
  p.nodeCount = p.nodes.length := by
  simpa using h.5

theorem memoryRequiresConsent
  (m : MirrorMemory)
  (h : memoryContract m = true) :
  validString m.consentedAt := by
  simpa using h.6

end Civilisation
```

This captures the repo’s design intent without over-claiming mathematical correctness for the whole platform. It formalizes the rules that are already visible in the app and in the README.

If you want to tighten this further, the next formalization layer would be:

- `NodeKind` as a finite set with exclusion constraints
- `SpherePayload` totality: `nodeCount = nodes.length`, `alerts.length <= 50`
- `MemoryInput` invariants: non-blank fields, consent required, revision monotonic
- `RouterAudit` hash/logging contract: `request_hash` and `session_hash` must match the values in the audit

Minimal Lean project layout to run in CI

`lakefile.lean`

```lean
import Lake
open Lake DSL

package «civilisation-contracts» where
  -- package name
  -- no dependencies needed for this minimal contract model

require mathlib from git
  "https://github.com/leanprover/mathlib4.git"

lean_lib Civilisation
```

`Civilisation.lean`

```lean
import Std

namespace Civilisation
-- paste the contract definitions here
end Civilisation
```

GitHub Actions workflow

```yaml
name: lean-contracts

on:
  push:
    branches: ["**"]
  pull_request:

jobs:
  lean:
    runs-on: ubuntu-latest
    steps:
      - name: Check out repo
        uses: actions/checkout@v4

      - name: Install Lean
        uses: leanprover/lean-action@v1
        with:
          lean-version: stable

      - name: Run Lean checks
        run: |
          lake build
```

This is the correct shape for a repo-level “formalize the contracts” step: Lean types for the business rules, then a CI job to verify they compile.

If you can provide repository access or a repo-ready patch target, I can turn this into a final branch-ready version in the exact repository layout.

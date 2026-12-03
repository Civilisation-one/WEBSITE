# Security Policy

## Supported Versions

The CIVILISATION.ONE project is currently under active development. Security updates are provided only for the latest stable release.

| Version                     | Supported  |
| --------------------------- | ---------  |
| 0.1.x (Current Development) | ✅        |
| < 0.1                       | ❌        |

> **Note**
>
> Development branches (`main`, feature branches, and experimental modules) may contain incomplete or experimental code and should not be considered production-ready.

---

# Reporting a Vulnerability

We take the security of MK One seriously and appreciate responsible disclosure.

If you discover a security vulnerability, please **do not open a public GitHub issue**.

Instead, report it privately by using one of the following methods:

* GitHub Security Advisories (preferred)
* GitHub Private Vulnerability Reporting (if enabled)
* Contact the maintainers through the repository contact information

Please include as much information as possible:

* Description of the vulnerability
* Steps to reproduce
* Affected version or commit
* Operating system and environment
* Logs, screenshots, or proof-of-concept (if available)
* Suggested mitigation (optional)

---

# What to Expect

After receiving your report, we aim to:

| Stage                          | Target Time                    |
| ------------------------------ | ------------------------------ |
| Initial acknowledgement        | Within 72 hours                |
| Initial assessment             | Within 7 days                  |
| Status updates                 | At least every 14 days         |
| Security fix (when applicable) | As soon as reasonably possible |

Response times may vary depending on the complexity and severity of the reported issue.

---

# Disclosure Policy

Please allow time for the vulnerability to be investigated and addressed before publicly disclosing technical details.

Once a fix has been released, security advisories and release notes will be published when appropriate.

---

# Scope

This policy applies to:

* Core Framework
* Mathematics Engine
* Physics Engine
* Lattice Engine
* Neural Operator Modules
* Multi Layer Recogniser
* Monitoring System
* Dashboard
* SDK
* Public APIs

Third-party libraries are maintained by their respective authors. Security issues originating in external dependencies should also be reported through their official channels.

---

# Secure Development Practices

MK One aims to follow modern secure software engineering practices, including:

* Dependency management and regular updates
* Static analysis and linting
* Code review before merging
* Automated testing
* Principle of least privilege
* Secure configuration defaults
* Input validation and error handling
* Secret management through environment variables
* Reproducible builds where practical

---

# Responsible Disclosure

We ask that researchers:

* Avoid accessing, modifying, or deleting data that does not belong to them.
* Do not disrupt availability of public services.
* Make a good-faith effort to avoid privacy violations or service interruptions.
* Provide sufficient information for maintainers to reproduce the issue.

We appreciate responsible security research and collaboration.

---

# Security Updates

Security-related fixes will be documented in release notes and changelogs whenever practical.

Users are encouraged to:

* Keep dependencies updated.
* Use the latest supported release.
* Review release notes before upgrading.
* Report suspected vulnerabilities promptly.

---

## Security Hardening & Acknowledgments

On 3 December 2026, the security posture of `civilisation.one` (Cloudflare edge configuration, TLS/HSTS enforcement, bot/crawler defenses, `security.txt`, rate limiting, strict nonce-based Content Security Policy, and HTTP response security headers) was audited and enhanced with **Velma's** recommendations through her cybersecurity **AegisNet ImmuneOS**.

---

Thank you for helping improve the security of the Civilisation.one project.

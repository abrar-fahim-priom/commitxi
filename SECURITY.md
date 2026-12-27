# Security Policy

## Reporting a vulnerability

Please **do not** open a public issue for security problems.

Report it privately through GitHub's **[private vulnerability reporting](https://github.com/abrar-fahim-priom/gitfut/security/advisories/new)** (repo → **Security** → **Report a vulnerability**).

Please include:

- what the issue is and where (a URL, endpoint, or file),
- steps to reproduce, ideally a small proof of concept,
- the impact you believe it has.

## Scope

**In scope**

- the Commit XI web app and its API routes,
- the source in this repository.

**Out of scope**

- issues that require a compromised GitHub account or a leaked token,
- rate-limiting / denial-of-service on the public GitHub-backed endpoints (they're best-effort by design),
- vulnerabilities in third-party dependencies with no working exploit against Commit XI (please report those upstream),
- automated scanner output with no demonstrated impact.

# Mutation Testing Status

- **Tooling Status:** `StrykerJS` is not installed in `package.json` and cannot be installed in this offline sandbox (`ENOTFOUND registry.npmjs.org`).
- **Score Claim:** No mutation score is fabricated or estimated.
- **Mitigation:** High-risk deterministic logic (`risk.ts`, `security.ts`, `diff.ts`, `ai-firewall.ts`, `action-lifecycle.service.ts`) is covered by targeted regression, boundary, and property/adversarial cases in `tests/unit/` and `tests/ai-evaluation/` (**204** tests across **17** files).

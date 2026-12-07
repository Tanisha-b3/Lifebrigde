# Accessibility Audit (WCAG 2.2 AA Target)

**Score:** 8.0 / 10

## Verified Implemented Accessibility Controls
- **Skip Link & Landmarks**: `.skip-link` to `#main-content` (`AppShell.tsx`), semantic `<header>`, `<nav>`, `<main>`, `<aside>`, `<section>` landmarks.
- **Visible Focus Indicators**: `*:focus-visible { outline: 2px solid #0D9488; outline-offset: 2px; }` and `3px solid #F59E0B` in high-contrast mode (`styles.css`).
- **Display & Motion Preferences**: Light/Dark/High-Contrast modes (`html.hc`), adjustable font scaling (`--lb-font-scale`), and `prefers-reduced-motion` / `.reduce-motion` support (`styles.css`, `SettingsAndHealthView.tsx`).
- **Multilingual & Simple Mode**: Full English (`en`) and Hindi (`hi`) UI dictionaries (`i18n.ts`), plus `SimplifiedEmergencyMode.tsx` accessible directly from the Landing Page and top bar without authentication.
- **Non-Color Status Indicators**: `PriorityBadge`, `VerificationBadge`, and `VerificationDonut` combine icons, shapes, and text labels rather than relying on color alone.
- **Map & Traceability Alternatives**: `SituationMap` provides a `Map / List` toggle; `IncidentResultsPage.tsx` provides a keyboard-accessible `Fact ↔ Evidence Traceability Matrix` table alongside visual highlighting, and `useDialog.ts` traps focus and handles `Escape`.

## Automated Tools & Gaps
- **Not Executed in Sandbox**: Live browser `axe-core` and Lighthouse accessibility audits were not run in this headless offline environment.
- **Recommended Next Step (P2)**: Add `@axe-core/playwright` E2E checks in CI covering Landing Page, Overview Dashboard, New Incident, Incident Results, and Simple Emergency Mode.

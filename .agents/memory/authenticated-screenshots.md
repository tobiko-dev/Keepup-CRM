---
name: Authenticated screenshots / runTest limits
description: Why automated logged-in screenshots fail in this Keepup project and what to do instead
---

Capturing logged-in (authenticated) app screenshots via the testing subagent does NOT work in this project.

- Clerk runs on a **development instance**; the automated test browser is blocked by Cloudflare bot/CAPTCHA on sign-up/sign-in. Programmatic `testClerkAuth: true` silently fell back to the Clerk UI and was blocked; the documented `<name>+clerk_test@example.com` + code `424242` UI flow also failed to establish a session (users table stayed empty).
- Separately, `runTest` for a full flow takes longer than the **600s `code_execution` wrapper limit**, so the call times out and you never receive `screenshotPaths` even if it would eventually succeed. Screenshots only land in `/tmp/testing-screenshots/` once the subagent actually reaches a screenshot step.

**Why:** Two genuinely different auth attempts both failed (CAPTCHA, then 600s timeout), and `SELECT ... FROM users` returned 0 rows afterward, confirming no session was ever created.

**How to apply:** For README/marketing screenshots, capture **public** pages with the `screenshot` app_preview tool (`save_to` a `.jpg` in a subdir). For logged-in views, ask the user to provide them or capture manually — don't spend time on automated Clerk auth here.

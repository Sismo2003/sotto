## What does this change?

<!-- Short description. Link the issue: "Closes #123". -->

## How was it tested?

- [ ] Lint, types and tests for the workspaces I touched
- [ ] `npm run check:secrets`
- [ ] Ran it end to end (for gateway/agent/plugin changes: which chat type, which playbook)

## Screenshots

<!-- Required for admin UI changes: light and dark, phone and desktop. -->

## Checklist

- [ ] No real phone numbers, group ids, chat content, photos or keys (including in tests and screenshots)
- [ ] Nothing reads or writes across Spaces without an explicit link and a test
- [ ] Observers don't speak; new tools declare `permission` and `sideEffects`
- [ ] Architecture change? I added or updated an ADR

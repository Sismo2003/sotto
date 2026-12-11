# Playbooks

A playbook is a behaviour, written as YAML and validated by `packages/contracts/src/playbook.ts`.
Assign one to a Space from the admin; per-Space overrides live in the database.

| File | Use case |
|---|---|
| `social-studio.yaml` | Group with a client: photos/events in, ready-to-post content out to a separate chat |
| `trip-planner.yaml` | Family group: collect ideas, build an itinerary, guide during the trip |

Write a new one by copying the closest example. Do not put secrets or personal data in playbooks.

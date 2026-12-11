# plugin: core

Always enabled. Tools: `reply`, `deliver`, `remember` (write a note), `recall` (search notes/assets),
`schedule` (reminder), `search_history` (search this Space's messages and reopen the surrounding window),
`forget` (owner only; dry-run first, then delete + tombstone). Observers: `notes` (stage unverified episodic
notes), `media` (describe and tag images/videos). Jobs: `consolidate` (dedupe, promote trusted notes, refresh the
summary; ADR 0009), `compact` (fold old turns into the summary after a memory flush; ADR 0011).
Commands: `/ayuda`, `/estado`, `/activacion mencion|siempre`, `/pausa`, `/olvida`.

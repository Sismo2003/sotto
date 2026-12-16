# worker

BullMQ consumers. Stateless; run as many replicas as needed. **Built so far: the `turns` queue, with a fixed reply.**

| Queue | Job | Does |
|---|---|---|
| `turns` | `turn` | Lock Space → collect messages → router → observers → maybe enqueue `agent` |
| `agent` | `run` | Agent loop (`@sotto/agent`) with the Space's playbook and allowed tools |
| `media` | plugin jobs | `sharp` image edits, `ffmpeg` reels, media descriptions |
| `schedule` | plugin jobs | Reminders, daily brief, follow-ups |

Image includes `ffmpeg` and fonts for overlays. Concurrency per queue via env.

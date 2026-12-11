# plugin: social-studio

For groups with a client who sends material for social media.

| Kind | Name | Does |
|---|---|---|
| tool | `edit_image` | Crop/resize to `feed_4x5`, `story_9x16`, square; light/colour; text or logo overlay (`sharp`) |
| tool | `caption` | Copy in the brand voice kept in Space notes |
| tool | `hashtags` | Mix of niche/local/trending tags; web search when enabled (best effort, no official trends API) |
| job | `render_reel` | Photos/clips → 9:16 reel with `ffmpeg` templates (durations, transitions, safe areas, optional music) |
| tool | `package_post` | Bundle edited media + caption + hashtags and `deliver` to the output chat |
| observer | `brief` | Notices event dates, venues, "para el post de…" and stores them as notes / draft content items |

Typed state: `ContentItem { status: idea | drafting | ready | posted, scheduledFor, assets, caption }`.
Later: Canva Connect API (brand templates), Remotion templates.

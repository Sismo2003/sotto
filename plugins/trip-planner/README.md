# plugin: trip-planner

For a group planning and then taking a trip.

| Kind | Name | Does |
|---|---|---|
| observer | `collect` | Saves places/ideas from messages and links (TikTok/Instagram/Maps via oEmbed/metadata) as notes |
| tool | `itinerary_*` | Add/move/remove items, build a day plan by area and opening hours, show the plan |
| tool | `nearby` | From a shared location: what's close from the saved ideas (maps API optional) |
| tool | `translate`, `currency`, `weather` | Travel helpers |
| job | `daily_brief` | Morning message with the day's plan, weather and reminders (only during trip dates) |
| admin | `ItineraryPanel` | Edit the itinerary; read-only share link for the family |

Typed state: `Trip { dates, travellers } → Day → Item { time, place, notes, bookingRef }`.

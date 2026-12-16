# gateway-sim

A gateway with no channel behind it: you play several people in several chats from the terminal and see what the bot
answers. It speaks the same contract as a real one (ADR 0002), so `api` and `worker` cannot tell the difference, and the
end-to-end tests use it. Development only; text messages only.

`npm run sim` (see [`CONTRIBUTING.md`](../../CONTRIBUTING.md)).

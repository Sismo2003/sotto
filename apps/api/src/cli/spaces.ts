// Stands in for the admin until it exists: list chats, admit them with a playbook, pause them.
import { readFile } from "node:fs/promises";
import { createDb, forSpace, listSpaces, savePlaybook } from "@sotto/db";

const USAGE = `npm run spaces -- list
npm run spaces -- approve <id | title | --all> [playbook]   (default playbook: trip-planner; --all = every pending chat)
npm run spaces -- pause <id | title>`;

const db = createDb(process.env.DATABASE_URL ?? "");
const [action = "list", target, playbook = "trip-planner"] = process.argv.slice(2);

async function pick() {
  const spaces = await listSpaces(db);
  if (target === "--all" && action === "approve") return spaces.filter((s) => s.status === "PENDING");
  const found = spaces.filter((s) => s.id === target || s.title.toLowerCase() === target?.toLowerCase());
  if (found.length !== 1) throw new Error(found.length ? `Several chats are called "${target}": use the id` : `No chat "${target}"`);
  return found;
}

try {
  if (action === "approve" && target) {
    if (!/^[a-z0-9-]+$/.test(playbook)) throw new Error(`Invalid playbook name "${playbook}"`);
    const yaml = await readFile(new URL(`../../../../playbooks/${playbook}.yaml`, import.meta.url), "utf8");
    const { id, slug } = await savePlaybook(db, yaml);
    const spaces = await pick();
    for (const s of spaces) {
      await forSpace(db, s.id).activate(id);
      console.log(`${s.title}: active with ${slug}`);
    }
    if (!spaces.length) console.log("No pending chats");
  } else if (action === "pause" && target) {
    for (const s of await pick()) {
      await forSpace(db, s.id).pause();
      console.log(`${s.title}: paused`);
    }
  } else if (action === "list") {
    console.table((await listSpaces(db)).map((s) => ({ id: s.id, title: s.title, kind: s.kind, status: s.status, playbook: s.playbook?.slug ?? "" })));
  } else {
    console.log(USAGE);
  }
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}

// Pretend to be several people in several chats: npm run sim
import { createInterface } from "node:readline";
import { BRAND } from "@sotto/contracts";
import { startSimGateway } from "./gateway.js";

const HELP = `Escribe y pulsa Enter para hablar en el chat actual. Menciona a @${BRAND.slug} para que conteste.
  :grupo <nombre>    cambiar de grupo          :soy <nombre>     cambiar de persona
  :privado           hablar a solas con el bot :responder <txt>  responder a lo último que dijo el bot
  :ayuda             ver esto                  :salir            terminar
Un chat nuevo queda pendiente hasta aprobarlo en otra terminal: npm run spaces -- approve --all`;

const { CORE_URL, GATEWAY_HMAC_SECRET, SIM_PORT } = process.env;
if (!CORE_URL || !GATEWAY_HMAC_SECRET) throw new Error("CORE_URL and GATEWAY_HMAC_SECRET are required: run npm run setup:dev");

let chat = "Familia";
let from = "Ana";
let direct = false;

const rl = createInterface({ input: process.stdin, output: process.stdout });
const prompt = () => {
  rl.setPrompt(`[${direct ? "privado" : chat}] ${from}: `);
  rl.prompt();
};
const print = (text: string) => {
  process.stdout.write(`\r\x1b[K${text}\n`);
  prompt();
};

const sim = await startSimGateway({
  coreUrl: CORE_URL, secret: GATEWAY_HMAC_SECRET, port: Number(SIM_PORT ?? 0),
  onSend: (c) => print(`  ${BRAND.name} → ${c.spaceRef}: ${c.text}`),
});
try {
  await sim.connect();
} catch {
  console.error(`No hay api en ${CORE_URL}. Arráncala con: npm run dev`);
  process.exit(1);
}
console.log(HELP);
prompt();

for await (const line of rl) {
  const input = line.trim();
  const [, command, rest = ""] = /^:(\S+)\s*(.*)$/.exec(input) ?? [];
  try {
    if (command === "salir") break;
    else if (command === "grupo" && rest) { chat = rest; direct = false; }
    else if (command === "soy" && rest) from = rest;
    else if (command === "privado") direct = true;
    else if (command === "responder" && rest) await sim.say({ chat, from, direct, text: rest, quotedRef: sim.lastReplyRef({ chat, from, direct }) });
    else if (command) console.log(HELP);
    else if (input && (await sim.say({ chat, from, direct, text: input })) === "stored") console.log("  (guardado; este chat aún no está aprobado)");
  } catch (err) {
    console.error(`  No se pudo enviar: ${err instanceof Error ? err.message : err}`);
  }
  prompt();
}
rl.close();
await sim.close();

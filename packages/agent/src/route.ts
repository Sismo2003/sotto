// Rules-only router (ADR 0010): decides whether a turn calls the bot. It never calls a model.
import type { Playbook } from "@sotto/contracts";

export interface RoutableMessage {
  id: string;
  senderRef: string;
  senderPhone: string | null;
  senderIsBot: boolean;
  text: string | null;
  mentionsBot: boolean;
  quotedFromBot: boolean;
}

export interface Route {
  trigger: "explicit" | "ambient";
  /** The messages that called the bot. The last one is the request to answer. */
  explicitIds: string[];
  /** Set when that last message is a command: "/ayuda ahora" → "ayuda". */
  command?: string;
}

/** Commands every Space understands. An unknown "/word" is just text. */
export const CORE_COMMANDS = ["ayuda", "estado", "activacion", "pausa", "olvida"];

const MAX_SCANNED_CHARS = 2_000;

/**
 * Compiles a playbook regex, or returns null if it is invalid or could be slow on hostile text: no quantified groups,
 * backreferences or lookarounds, and at most one unbounded quantifier.
 */
export function safePattern(source: string): RegExp | null {
  if (source.length > 100 || /\)[*+?{]|\\[1-9k]|\(\?[=!<]/.test(source)) return null;
  if ((source.replace(/\\./g, "").match(/[*+]|\{\d+,\}/g) ?? []).length > 1) return null;
  try {
    return new RegExp(source, "iu");
  } catch {
    return null;
  }
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Whole word, aware of accents: "sotto" matches "¡Sotto!" but not "sottovoce". */
const wordPattern = (word: string) => new RegExp(`(?<![\\p{L}\\p{N}_])${escapeRegex(word)}(?![\\p{L}\\p{N}_])`, "iu");

const commandOf = (text: string) => {
  const name = /^\/([a-z]+)(?=\s|$)/i.exec(text.trim())?.[1]?.toLowerCase();
  return name && CORE_COMMANDS.includes(name) ? name : undefined;
};

export function route(playbook: Playbook, spaceKind: "GROUP" | "DIRECT", messages: RoutableMessage[]): Route {
  const { triggers, access } = playbook;
  const patterns = [
    ...triggers.wakeWords.filter((w) => w.trim()).map(wordPattern),
    ...triggers.mentionPatterns.map(safePattern).filter((p) => p !== null),
  ];

  const mayCall = (m: RoutableMessage) =>
    !m.senderIsBot && // never let another bot start a conversation
    (access.senders === "anyone" || access.allowFrom.some((ref) => ref === m.senderRef || ref === m.senderPhone));

  const calls = (m: RoutableMessage) => {
    const text = (m.text ?? "").slice(0, MAX_SCANNED_CHARS);
    return (
      spaceKind === "DIRECT" ||
      triggers.activation === "always" ||
      (triggers.mention && (m.mentionsBot || m.quotedFromBot)) ||
      (triggers.commands && commandOf(text) !== undefined) ||
      patterns.some((p) => p.test(text))
    );
  };

  const explicit = messages.filter((m) => mayCall(m) && calls(m));
  const last = explicit.at(-1);
  if (!last) return { trigger: "ambient", explicitIds: [] };
  const command = triggers.commands ? commandOf(last.text ?? "") : undefined;
  return { trigger: "explicit", explicitIds: explicit.map((m) => m.id), ...(command && { command }) };
}

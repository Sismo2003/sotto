// Deployment-level data: accounts, playbooks and the list of Spaces. Nothing here returns what a chat contains;
// for that, use forSpace() (ADR 0006).
import type { AccountStatusEvent, MessageEvent } from "@sotto/contracts";
import { Playbook } from "@sotto/contracts";
import { parse } from "yaml";
import type { AccountStatus, SpaceKind } from "../generated/enums.js";
import type { Db } from "./client.js";

export async function recordAccountStatus(db: Db, e: AccountStatusEvent) {
  const reported = {
    status: e.accountStatus.toUpperCase() as AccountStatus,
    statusReason: e.statusReason ?? null,
    lastSeenAt: new Date(),
    ...(e.capabilities && { capabilities: e.capabilities }),
    ...(e.gatewayUrl && { gatewayUrl: e.gatewayUrl }),
    ...(e.selfRef && { selfRef: e.selfRef }),
  };
  const before = await db.account.findUnique({ where: { id: e.accountId }, select: { status: true } });
  const statusSince = before?.status === reported.status ? {} : { statusSince: new Date() };
  await db.account.upsert({
    where: { id: e.accountId },
    create: { id: e.accountId, channel: e.channel, label: e.accountId, ...reported, ...statusSince },
    update: { ...reported, ...statusSince },
  });
}

/** Finds or creates the Space an event belongs to. New ones start PENDING: stored, never acted on (ADR 0010). */
export async function resolveSpace(db: Db, e: MessageEvent) {
  await db.account.upsert({
    where: { id: e.accountId },
    create: { id: e.accountId, channel: e.channel, label: e.accountId },
    update: {},
  });
  return db.space.upsert({
    where: { accountId_externalRef: { accountId: e.accountId, externalRef: e.spaceRef } },
    create: {
      accountId: e.accountId,
      externalRef: e.spaceRef,
      kind: e.spaceKind.toUpperCase() as SpaceKind,
      title: e.spaceTitle ?? e.sender.name,
    },
    update: e.spaceTitle ? { title: e.spaceTitle } : {},
    select: { id: true, status: true },
  });
}

export const listSpaces = (db: Db) =>
  db.space.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, title: true, kind: true, status: true, accountId: true, playbook: { select: { slug: true } } },
  });

/** Validates and stores a playbook. Throws if the YAML does not match the schema. */
export async function savePlaybook(db: Db, yaml: string) {
  const { slug, name } = Playbook.parse(parse(yaml));
  return db.playbook.upsert({
    where: { slug },
    create: { slug, name, yaml },
    update: { name, yaml },
    select: { id: true, slug: true },
  });
}

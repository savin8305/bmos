import { prisma } from "../prisma";

/**
 * Phase 10 — map an inbound call to a Client/Person, or resolve by name.
 * Used by platform webhooks (phone-based) and the manual capture path (name-based).
 */

export function normalizePhone(phone: string | null | undefined): string {
  return (phone ?? "").replace(/\D/g, "").slice(-10);
}

export interface MatchResult {
  clientId: string | null;
  clientName: string | null;
  personId: string | null;
  isNew: boolean;
}

/** Match a phone number to a Client (then Person); optionally create an Unknown Contact. */
export async function matchPhoneToClient(
  phoneNumber: string,
  opts: { createIfMissing?: boolean } = {},
): Promise<MatchResult> {
  const norm = normalizePhone(phoneNumber);
  if (!norm) return { clientId: null, clientName: null, personId: null, isNew: false };

  const clients = await prisma.client.findMany({ where: { phone: { not: null } }, select: { id: true, name: true, phone: true } });
  const client = clients.find((c) => normalizePhone(c.phone) === norm);
  if (client) return { clientId: client.id, clientName: client.name, personId: null, isNew: false };

  const people = await prisma.person.findMany({ where: { phone: { not: null } }, select: { id: true, phone: true } });
  const person = people.find((p) => normalizePhone(p.phone) === norm);
  if (person) return { clientId: null, clientName: null, personId: person.id, isNew: false };

  if (opts.createIfMissing) {
    const created = await prisma.client.create({
      data: { name: `Unknown (${phoneNumber})`, phone: phoneNumber },
    });
    return { clientId: created.id, clientName: created.name, personId: null, isNew: true };
  }
  return { clientId: null, clientName: null, personId: null, isNew: false };
}

/** Resolve a client by name (find-or-create) for the manual/upload capture path. */
export async function resolveClientByName(name: string | null | undefined): Promise<{ clientId: string | null; clientName: string | null }> {
  const trimmed = (name ?? "").trim();
  if (!trimmed) return { clientId: null, clientName: null };
  const existing = await prisma.client.findFirst({
    where: { name: { equals: trimmed, mode: "insensitive" } },
    select: { id: true, name: true },
  });
  if (existing) return { clientId: existing.id, clientName: existing.name };
  const created = await prisma.client.create({ data: { name: trimmed } });
  return { clientId: created.id, clientName: created.name };
}

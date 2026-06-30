import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const norm = (s: string) => s.trim().toLowerCase();

/**
 * GET /api/people — people detected from commitment owners, merged with any
 * saved Person records (for email / role). Works even before the graph build.
 */
export async function GET() {
  const [commitments, persons] = await Promise.all([
    prisma.commitment.findMany({ select: { owner: true } }),
    prisma.person.findMany(),
  ]);

  const counts = new Map<string, { name: string; count: number }>();
  for (const c of commitments) {
    const key = norm(c.owner);
    const entry = counts.get(key) ?? { name: c.owner, count: 0 };
    entry.count++;
    counts.set(key, entry);
  }
  const personByName = new Map(persons.map((p) => [norm(p.name), p]));

  const people = Array.from(counts.values())
    .map(({ name, count }) => {
      const p = personByName.get(norm(name));
      return {
        id: p?.id ?? null,
        name: p?.name ?? name,
        email: p?.email ?? null,
        role: p?.role ?? null,
        commitmentCount: count,
      };
    })
    .sort((a, b) => b.commitmentCount - a.commitmentCount);

  return NextResponse.json({ people });
}

/** PATCH /api/people — set email / role for a person (upsert by name). */
export async function PATCH(req: NextRequest) {
  let body: { name?: string; email?: string | null; role?: string | null };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const name = body.name?.trim();
  if (!name) return NextResponse.json({ error: "name is required." }, { status: 400 });

  const existing = await prisma.person.findFirst({ where: { name: { equals: name, mode: "insensitive" } } });
  const data = {
    email: body.email?.trim() || null,
    role: body.role?.trim() || null,
  };
  const person = existing
    ? await prisma.person.update({ where: { id: existing.id }, data })
    : await prisma.person.create({ data: { name, isEmployee: true, ...data } });

  return NextResponse.json({ person });
}

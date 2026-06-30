import { PrismaClient } from "@prisma/client";

/**
 * Post-migration sanity check: connects to the database and confirms every
 * expected table exists and is queryable. Run with `npm run db:verify`.
 */
const prisma = new PrismaClient();

const CHECKS: { name: string; run: () => Promise<number> }[] = [
  { name: "Commitment", run: () => prisma.commitment.count() },
  { name: "Person", run: () => prisma.person.count() },
  { name: "Client", run: () => prisma.client.count() },
  { name: "Project", run: () => prisma.project.count() },
  { name: "KnowledgeNode", run: () => prisma.knowledgeNode.count() },
  { name: "KnowledgeEdge", run: () => prisma.knowledgeEdge.count() },
  { name: "EmailThread", run: () => prisma.emailThread.count() },
  { name: "SlackMessage", run: () => prisma.slackMessage.count() },
  { name: "Integration", run: () => prisma.integration.count() },
  { name: "IngestLog", run: () => prisma.ingestLog.count() },
];

async function main() {
  console.log("Verifying database schema…\n");
  let ok = true;
  for (const check of CHECKS) {
    try {
      const n = await check.run();
      console.log(`  ✔ ${check.name.padEnd(16)} ${n} rows`);
    } catch (err) {
      ok = false;
      console.error(`  ✘ ${check.name.padEnd(16)} FAILED: ${(err as Error).message}`);
    }
  }
  console.log(ok ? "\nAll tables present. ✅" : "\nSome tables are missing. ❌");
  if (!ok) process.exit(1);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

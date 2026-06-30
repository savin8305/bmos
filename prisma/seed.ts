import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Seed 5 realistic sample commitments so the dashboard, briefing, and Founder
 * Ask all have data on first run. Deadlines are computed relative to "now" so
 * the sample always contains a mix of overdue / due-soon / upcoming items.
 */
function daysFromNow(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(17, 0, 0, 0); // 5pm, a sensible default "EOD"
  return d;
}

async function main() {
  console.log("Seeding database…");

  // Start from a clean slate so re-running the seed is idempotent.
  await prisma.commitment.deleteMany();
  await prisma.ingestLog.deleteMany();

  await prisma.commitment.createMany({
    data: [
      {
        owner: "Rahul",
        task: "Send the revised proposal to Acme Corp",
        client: "Acme Corp",
        project: "Q3 Deliverables",
        deadline: daysFromNow(-2), // overdue
        deadlineRaw: "by Thursday",
        status: "open",
        priority: "high",
        confidence: "high",
        sourceType: "meeting",
        sourceText:
          "Discussed Q3 deliverables. Rahul will send the revised proposal to Acme Corp by Thursday.",
      },
      {
        owner: "Priya",
        task: "Complete the API integration for Project Phoenix",
        client: null,
        project: "Project Phoenix",
        deadline: daysFromNow(0), // due today
        deadlineRaw: "Friday EOD",
        status: "open",
        priority: "high",
        confidence: "high",
        sourceType: "meeting",
        sourceText:
          "Priya needs to complete the API integration for Project Phoenix before Friday EOD.",
      },
      {
        owner: "Sales Team",
        task: "Follow up with all pending leads",
        client: null,
        project: null,
        deadline: daysFromNow(3),
        deadlineRaw: "next Monday",
        status: "open",
        priority: "medium",
        confidence: "medium",
        sourceType: "meeting",
        sourceText:
          "We agreed that sales team will follow up with all pending leads by next Monday.",
      },
      {
        owner: "Deepak",
        task: "Have the client demo ready",
        client: "Acme Corp",
        project: null,
        deadline: daysFromNow(6),
        deadlineRaw: "by 25th June",
        status: "open",
        priority: "high",
        confidence: "high",
        sourceType: "meeting",
        sourceText:
          "Deepak promised the client demo will be ready by 25th June.",
      },
      {
        owner: "Anita",
        task: "Share the finalized Q2 financial report with the leadership team",
        client: null,
        project: "Finance",
        deadline: daysFromNow(-5),
        deadlineRaw: "last week",
        status: "done",
        priority: "low",
        confidence: "high",
        sourceType: "email",
        sourceText:
          "Anita confirmed she shared the finalized Q2 financial report with the leadership team last week.",
      },
    ],
  });

  const total = await prisma.commitment.count();
  console.log(`Seeded ${total} commitments.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

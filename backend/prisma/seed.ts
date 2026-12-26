import { existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { PasswordHasher } from "@nestjs/authentication";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { createDemoData } from "./demo-data.js";

// Adds the demo rows that are missing. Changes and deletes nothing.
export async function seed(db: PrismaClient, today = new Date()) {
  const data = createDemoData(today);
  const skipDuplicates = true;
  await db.$transaction(async (tx) => {
    await tx.storedFile.createMany({ data: data.files, skipDuplicates });
    await tx.legalSource.createMany({ data: data.sources, skipDuplicates });
    await tx.sourceVersion.createMany({ data: data.versions, skipDuplicates });
    await tx.provision.createMany({ data: data.provisions, skipDuplicates });
    await tx.legalRequirement.createMany({
      data: data.requirements,
      skipDuplicates,
    });
    await tx.requirementRevision.createMany({
      data: data.revisions,
      skipDuplicates,
    });
    await tx.requirementCitation.createMany({
      data: data.citations,
      skipDuplicates,
    });
    await tx.evidenceRule.createMany({
      data: data.evidenceRules,
      skipDuplicates,
    });
    await tx.checklistItem.createMany({ data: data.items, skipDuplicates });
    await tx.evidence.createMany({ data: data.evidence, skipDuplicates });
    await tx.evidenceVersion.createMany({
      data: data.evidenceVersions,
      skipDuplicates,
    });
    await tx.legalAction.createMany({ data: data.actions, skipDuplicates });
    await tx.deadline.createMany({ data: data.deadlines, skipDuplicates });
    await tx.reminder.createMany({ data: data.reminders, skipDuplicates });
    await tx.documentTemplate.createMany({
      data: data.templates,
      skipDuplicates,
    });
    // One at a time: createMany cannot link requirements.
    for (const version of data.templateVersions) {
      await tx.templateVersion.upsert({
        where: { id: version.id },
        create: version,
        update: {},
      });
    }
    await tx.conversation.createMany({
      data: data.conversations,
      skipDuplicates,
    });
    await tx.message.createMany({ data: data.messages, skipDuplicates });
    await tx.messageCitation.createMany({
      data: data.messageCitations,
      skipDuplicates,
    });
    await tx.historyEntry.createMany({ data: data.history, skipDuplicates });
  });
}

// The account the login page advertises (frontend/src/lib/onboarding/account.ts):
// kasun@gmail.com / asara1234. Local databases only, like the rest of the seed.
export async function seedAccount(db: PrismaClient) {
  const email = "kasun@gmail.com";
  if (await db.user.findUnique({ where: { email } })) return;
  await db.user.create({
    data: {
      email,
      passwordHash: await new PasswordHasher().hash("asara1234"),
      fullName: "Kasun Perera",
      region: "Sri Lanka",
      business: { create: { name: "Willow & Co." } },
      preferences: { create: {} },
    },
  });
}

async function run() {
  if (existsSync(".env")) process.loadEnvFile(".env");
  const url = process.env.DATABASE_URL ?? "";
  // Demo rows must never reach a real database.
  if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
    throw new Error("The demo seed only runs against a database on this PC.");
  }
  const db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: url }),
  });
  try {
    await seed(db);
    await seedAccount(db);
    console.log("Demo data is in place.");
  } finally {
    await db.$disconnect();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await run();

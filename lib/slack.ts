import { slackClient, getMetadata, mergeMetadata, type IntegrationMetadata } from "./integrations";
import { prisma } from "./prisma";
import { extractCommitments, saveExtractedCommitments } from "./extract";
import { extractAndSaveIndustryRecords } from "./industry-extraction";
import { slackSystem } from "./prompts";

export interface SlackChannelInfo {
  id: string;
  name: string;
  monitored: boolean;
}

/** List public channels, merged with stored monitoring flags. */
export async function listSlackChannels(): Promise<SlackChannelInfo[]> {
  const client = await slackClient();
  const res = await client.conversations.list({ types: "public_channel", limit: 200, exclude_archived: true });
  const meta = await getMetadata("slack");
  const monitored = new Map((meta.channels ?? []).map((c) => [c.id, c.monitored]));
  return (res.channels ?? [])
    .filter((c) => c.id && c.name)
    .map((c) => ({ id: c.id!, name: c.name!, monitored: monitored.get(c.id!) ?? false }));
}

export async function setChannelMonitored(channelId: string, channelName: string, monitored: boolean) {
  const meta = await getMetadata("slack");
  const channels = [...(meta.channels ?? [])];
  const idx = channels.findIndex((c) => c.id === channelId);
  if (idx >= 0) channels[idx] = { ...channels[idx], monitored };
  else channels.push({ id: channelId, name: channelName, monitored });
  await mergeMetadata("slack", { channels });
}

function isMeaningful(msg: any): boolean {
  if (!msg?.text) return false;
  if (msg.subtype === "bot_message" || msg.bot_id) return false;
  if (msg.subtype && msg.subtype !== "thread_broadcast") return false;
  return String(msg.text).trim().split(/\s+/).length >= 3;
}

/** Fetch recent messages from monitored channels into SlackMessage. */
export async function syncSlack(): Promise<{ channels: number; newMessages: number }> {
  const client = await slackClient();
  const meta = await getMetadata("slack");
  const monitored = (meta.channels ?? []).filter((c) => c.monitored);

  let newMessages = 0;
  for (const channel of monitored) {
    const history = await client.conversations.history({ channel: channel.id, limit: 200 });
    const messages = (history.messages ?? []).filter(isMeaningful);
    for (const m of messages) {
      const ts = m.ts!;
      const slackId = `${channel.id}:${ts}`;
      const existing = await prisma.slackMessage.findUnique({ where: { slackId } });
      if (existing) continue;
      await prisma.slackMessage.create({
        data: {
          slackId,
          channel: channel.name,
          user: m.user ?? "unknown",
          text: String(m.text),
          timestamp: new Date(parseFloat(ts) * 1000),
        },
      });
      newMessages++;
    }
  }

  await mergeMetadata("slack", { lastSyncedAt: new Date().toISOString() });
  return { channels: monitored.length, newMessages };
}

/** Resolve Slack user IDs → display names, with a per-run cache. */
async function makeUserResolver() {
  const client = await slackClient();
  const cache = new Map<string, string>();
  return async (userId: string): Promise<string> => {
    if (!userId || userId === "unknown") return "Unknown";
    if (cache.has(userId)) return cache.get(userId)!;
    try {
      const res = await client.users.info({ user: userId });
      const name = res.user?.real_name || res.user?.name || userId;
      cache.set(userId, name);
      return name;
    } catch {
      cache.set(userId, userId);
      return userId;
    }
  };
}

/** Process unprocessed Slack messages into commitments (grouped by channel + time). */
export async function processSlack(limit = 20): Promise<{ processed: number; found: number; saved: number }> {
  const messages = await prisma.slackMessage.findMany({
    where: { processed: false },
    orderBy: [{ channel: "asc" }, { timestamp: "asc" }],
    take: limit,
  });
  if (messages.length === 0) return { processed: 0, found: 0, saved: 0 };

  const resolveUser = await makeUserResolver();

  // Group by channel + 10-minute window.
  type Group = { channel: string; date: Date; rows: typeof messages };
  const groups: Group[] = [];
  for (const msg of messages) {
    const last = groups[groups.length - 1];
    if (
      last &&
      last.channel === msg.channel &&
      msg.timestamp.getTime() - last.date.getTime() <= 10 * 60_000
    ) {
      last.rows.push(msg);
    } else {
      groups.push({ channel: msg.channel, date: msg.timestamp, rows: [msg] });
    }
  }

  let found = 0;
  let saved = 0;
  for (const group of groups) {
    const names = new Set<string>();
    const lines: string[] = [];
    for (const row of group.rows) {
      const name = await resolveUser(row.user);
      names.add(name);
      lines.push(`${name}: ${row.text}`);
    }
    try {
      const items = await extractCommitments({
        system: slackSystem({
          channel: group.channel,
          date: group.date.toISOString().slice(0, 10),
          participants: Array.from(names),
        }),
        text: lines.join("\n"),
      });
      found += items.length;
      const res = await saveExtractedCommitments(items, { sourceType: "slack" });
      saved += res.saved;
      await extractAndSaveIndustryRecords({ text: lines.join("\n"), sourceType: "slack" }).catch(() => undefined);
    } catch (err) {
      console.error("[slack] process group failed:", err);
    }
  }

  await prisma.slackMessage.updateMany({
    where: { id: { in: messages.map((m) => m.id) } },
    data: { processed: true },
  });

  const meta: IntegrationMetadata = await getMetadata("slack");
  await mergeMetadata("slack", {
    itemsProcessed: (meta.itemsProcessed ?? 0) + messages.length,
    commitmentsFound: (meta.commitmentsFound ?? 0) + saved,
  });

  return { processed: messages.length, found, saved };
}

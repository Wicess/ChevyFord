import "server-only";
import { plainMessageText } from "@/lib/chat-text";
import { createHmac } from "node:crypto";
import { cookies, headers } from "next/headers";
import { after } from "next/server";
import { db } from "@/lib/db";
import { auth } from "@/auth";
import { alertOwner } from "@/lib/alerts";
import { ensureCustomerUser } from "@/lib/customer";
import { publishNtfySignal } from "@/lib/ntfy-signal";

/**
 * Customer ↔ owner chat. One thread per person.
 *
 * The hard part is identity, not messaging. A visitor usually writes in as an
 * anonymous `amp_sid` session and may later give an email, log in, or return on
 * another device. If each of those forked a new thread the owner would answer
 * the same person in several places and the customer's history would vanish.
 * So resolution prefers the DURABLE key (user id, then email) over the session
 * cookie, upgrades the thread row in place as identity is learned, and merges a
 * session thread into the email/user thread when an email becomes known.
 */

const SESSION_COOKIE = "amp_sid";

// Crockford-ish alphabet (no I/L/O/U/0/1) so a public id survives being read
// aloud or retyped: "AMP-7K3M9".
const ID_ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";

function newPublicId(): string {
  let out = "";
  for (let i = 0; i < 5; i++) out += ID_ALPHABET[Math.floor(Math.random() * ID_ALPHABET.length)];
  return `AMP-${out}`;
}

async function reservePublicId(): Promise<string> {
  for (let i = 0; i < 6; i++) {
    const candidate = newPublicId();
    const taken = await db.chatThread.findUnique({
      where: { publicId: candidate },
      select: { id: true },
    });
    if (!taken) return candidate;
  }
  return `AMP-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

export type ChatIdentity = {
  sessionId: string | null;
  userId: string | null;
  email: string | null;
  name: string | null;
};

/** Who is calling, from the session cookie + the auth session. */
export async function resolveIdentity(): Promise<ChatIdentity> {
  const c = await cookies();
  const sessionId = c.get(SESSION_COOKIE)?.value ?? null;
  const session = await auth().catch(() => null);
  const u = session?.user;
  return {
    sessionId,
    userId: u?.id ?? null,
    email: u?.email ?? null,
    name: u?.name ?? null,
  };
}

/** Title-case an email local-part into a display name ("james.okafor" → "James Okafor"). */
function deriveName(input: { name?: string | null; email?: string | null; publicId?: string }): string {
  const given = (input.name ?? "").trim();
  if (given) return given.slice(0, 80);
  const email = (input.email ?? "").trim().toLowerCase();
  if (email.includes("@")) {
    const words = (email.split("@")[0] ?? "")
      .replace(/[._\-+]+/g, " ")
      .replace(/\d+/g, " ")
      .trim()
      .split(/\s+/)
      .filter((w) => w.length > 1);
    if (words.length) return words.map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ").slice(0, 80);
  }
  return input.publicId ?? "Visitor";
}

type ThreadRow = {
  id: string;
  publicId: string;
  email: string | null;
  sessionId: string | null;
  userId: string | null;
  name: string | null;
};

const THREAD_SELECT = {
  id: true,
  publicId: true,
  email: true,
  sessionId: true,
  userId: true,
  name: true,
} as const;

/**
 * Resolve (or create) the one thread for this person, applying the durable-key
 * preference and merging a session thread into an email/user thread once an
 * email is known. `extra` carries a name/email supplied with the message.
 */
export async function getOrCreateThread(
  identity: ChatIdentity,
  extra?: { email?: string | null; name?: string | null },
): Promise<ThreadRow> {
  const email = (extra?.email ?? identity.email ?? "").trim().toLowerCase() || null;
  const name = extra?.name?.trim() || identity.name || null;
  const { userId, sessionId } = identity;

  // 1. Durable lookups first.
  let thread: ThreadRow | null = null;
  if (userId) {
    thread = await db.chatThread.findFirst({ where: { userId }, select: THREAD_SELECT });
  }
  if (!thread && email) {
    thread = await db.chatThread.findFirst({ where: { email }, select: THREAD_SELECT });
  }

  // 2. The anonymous session thread (if any).
  const sessionThread = sessionId
    ? await db.chatThread.findFirst({ where: { sessionId }, select: THREAD_SELECT })
    : null;

  // 3. Merge: a durable thread exists AND a different session thread exists →
  //    move the session thread's messages onto the durable one and hide it.
  if (thread && sessionThread && sessionThread.id !== thread.id) {
    await db.$transaction(async (tx) => {
      await tx.chatMessage.updateMany({ where: { threadId: sessionThread.id }, data: { threadId: thread!.id } });
      await tx.chatThread.update({
        where: { id: sessionThread.id },
        data: { hidden: true, sessionId: null },
      });
      // Attach this session to the canonical thread so later polls find it directly.
      await tx.chatThread.update({
        where: { id: thread!.id },
        data: { sessionId: sessionId ?? thread!.sessionId, lastMessageAt: new Date() },
      });
    });
    thread = { ...thread, sessionId };
  }

  // 4. No durable thread yet → promote the session thread, or create fresh.
  if (!thread) thread = sessionThread;

  if (!thread) {
    const publicId = await reservePublicId();
    const created = await db.chatThread.create({
      data: {
        publicId,
        sessionId,
        userId,
        email,
        name: name ?? deriveName({ email, publicId }),
      },
      select: THREAD_SELECT,
    });
    return created;
  }

  // 5. Upgrade the row in place as identity is learned.
  const patch: Record<string, unknown> = {};
  if (userId && !thread.userId) patch.userId = userId;
  if (email && !thread.email) patch.email = email;
  if (name && (!thread.name || thread.name === "Visitor" || thread.name.startsWith("AMP-")))
    patch.name = name;
  if (sessionId && !thread.sessionId) patch.sessionId = sessionId;
  if (Object.keys(patch).length) {
    thread = await db.chatThread.update({ where: { id: thread.id }, data: patch, select: THREAD_SELECT });
  }
  return thread;
}

/** The public id of this identity's existing thread, if any (no creation). Used
 *  to scope an attachment upload to a conversation before the message is sent. */
export async function findThreadPublicId(identity: ChatIdentity): Promise<string | null> {
  const { userId, email, sessionId } = identity;
  const t =
    (userId ? await db.chatThread.findFirst({ where: { userId }, select: { publicId: true } }) : null) ??
    (email ? await db.chatThread.findFirst({ where: { email }, select: { publicId: true } }) : null) ??
    (sessionId ? await db.chatThread.findFirst({ where: { sessionId }, select: { publicId: true } }) : null);
  return t?.publicId ?? null;
}

/**
 * The customer copied something out of a shop message (Cash App handle, BTC
 * address, amount, order number) or opened a link in it. Stamps copiedAt /
 * linkOpenedAt ONCE so the owner's inbox recolors that bubble — "they actually
 * picked up the payment details", which a read tick can't tell you.
 *
 * Scoped to the caller's own thread and to shop messages (ADMIN + automatic
 * SYSTEM ones like payment details), so nobody can mark someone else's
 * messages. First stamp wins, so repeat taps are a no-op write.
 */
export async function recordCustomerEngage(messageId: string, kind: "copy" | "link"): Promise<void> {
  const publicId = await findThreadPublicId(await resolveIdentity());
  if (!publicId) return;
  const field = kind === "copy" ? "copiedAt" : "linkOpenedAt";
  const res = await db.chatMessage.updateMany({
    where: {
      id: messageId,
      thread: { publicId },
      sender: { in: ["ADMIN", "SYSTEM"] },
      deletedAt: null,
      [field]: null,
    },
    data: { [field]: new Date() },
  });
  // Wake the admin inbox so the bubble turns green live, not on the next poll.
  if (res.count > 0) signalAdmin();
}

/** A customer sends a message. Resolves/creates their thread, appends it, bumps
 *  the owner's unread counter and fires an owner alert. */
export async function sendCustomerMessage(input: {
  body: string;
  email?: string | null;
  name?: string | null;
  attachmentUrl?: string | null;
  attachmentType?: string | null;
  attachmentName?: string | null;
}): Promise<{ publicId: string }> {
  const body = input.body.trim().slice(0, 4000);
  const hasAttachment = !!input.attachmentUrl;
  if (!body && !hasAttachment) throw new Error("Empty message");

  const identity = await resolveIdentity();

  // Block enforcement: a blocked IP's sends are rejected before any write.
  const ip = await clientIp();
  if (ip && (await isIpBlocked(ip))) throw new Error("BLOCKED");

  const thread = await getOrCreateThread(identity, { email: input.email, name: input.name });

  // Once we know the customer's email, auto-create their account (best-effort,
  // non-blocking) so they can sign in and find this conversation in their
  // profile. Prefer the thread's resolved email (covers logged-in users too).
  const knownEmail = thread.email ?? input.email ?? null;
  if (knownEmail) void ensureCustomerUser(knownEmail, input.name ?? thread.name);

  const muted = await db.chatThread
    .findUnique({ where: { id: thread.id }, select: { mutedAt: true } })
    .then((t) => !!t?.mutedAt)
    .catch(() => false);

  const preview = body ? body.slice(0, 200) : "📎 Attachment";

  await db.$transaction(async (tx) => {
    await tx.chatMessage.create({
      data: {
        threadId: thread.id,
        sender: "CUSTOMER",
        body: body || " ",
        attachmentUrl: input.attachmentUrl ?? null,
        attachmentType: input.attachmentType ?? null,
        attachmentName: input.attachmentName ?? null,
      },
    });
    await tx.chatThread.update({
      where: { id: thread.id },
      data: {
        lastMessageAt: new Date(),
        lastMessageText: preview,
        lastSender: "CUSTOMER",
        ...(ip ? { lastIp: ip } : {}),
        // A muted thread still works on the customer's side, but never bumps
        // the owner's unread counter or surfaces in the inbox.
        ...(muted ? {} : { unreadForAdmin: { increment: 1 } }),
      },
    });
  });

  // Muted → nothing reaches the owner: no alert, no admin refresh ping.
  if (!muted) {
    await alertOwner({
      title: `New chat · ${thread.name ?? thread.publicId}`,
      message: preview.slice(0, 160),
      tags: ["speech_balloon"],
      channel: "chat",
      path: `/admin/chat/${thread.publicId}`,
    });
  }

  return { publicId: thread.publicId };
}

/**
 * Deliver an OUTBOUND message from the shop into a customer's thread, addressed
 * by order email (+ optional cart session). Used to drop the order confirmation
 * and the invoice image into chat right after checkout, so the customer keeps a
 * durable copy in the same thread as any live conversation (unified by email).
 * Bumps THEIR unread counter and fires no owner alert — this is shop → customer.
 * Takes identity explicitly, so it works from a background task with no request
 * cookies. Never throws into the caller (wrap in allSettled). */
export async function postShopMessage(input: {
  email?: string | null;
  sessionId?: string | null;
  name?: string | null;
  body: string;
  attachmentUrl?: string | null;
  attachmentType?: string | null;
  attachmentName?: string | null;
  sender?: "ADMIN" | "SYSTEM";
}): Promise<{ publicId: string }> {
  const identity: ChatIdentity = {
    sessionId: input.sessionId ?? null,
    userId: null,
    email: (input.email ?? "").trim().toLowerCase() || null,
    name: input.name ?? null,
  };
  const thread = await getOrCreateThread(identity, { email: input.email, name: input.name });

  const sender = input.sender ?? "ADMIN";
  const body = input.body.trim().slice(0, 4000) || " ";
  await db.$transaction(async (tx) => {
    await tx.chatMessage.create({
      data: {
        threadId: thread.id,
        sender,
        body,
        attachmentUrl: input.attachmentUrl ?? null,
        attachmentType: input.attachmentType ?? null,
        attachmentName: input.attachmentName ?? null,
      },
    });
    await tx.chatThread.update({
      where: { id: thread.id },
      data: {
        lastMessageAt: new Date(),
        lastMessageText: input.attachmentUrl && body.trim() === "" ? "📎 Attachment" : plainMessageText(body).slice(0, 200),
        lastSender: sender,
        unreadForCustomer: { increment: 1 },
      },
    });
  });

  // Wake the customer's widget instantly (they're the recipient here).
  signalCustomer(thread.id);

  return { publicId: thread.publicId };
}

/**
 * Cheap, NON-mutating unread probe for the customer's own thread — does NOT
 * mark anything read (unlike pollCustomerThread). Used on page load to decide
 * whether to auto-pop the chat panel for a returning visitor whose owner reply
 * is waiting. Returns 0 when the visitor has no thread yet. One indexed lookup;
 * callers gate it to visitors already known to have a thread (cost discipline).
 */
export async function getCustomerUnread(): Promise<{ publicId: string; unread: number; signalTopic: string | null }> {
  const { userId, email, sessionId } = await resolveIdentity();
  const select = { id: true, publicId: true, unreadForCustomer: true } as const;
  const thread =
    (userId ? await db.chatThread.findFirst({ where: { userId }, select }) : null) ??
    (email ? await db.chatThread.findFirst({ where: { email }, select }) : null) ??
    (sessionId ? await db.chatThread.findFirst({ where: { sessionId }, select }) : null);
  if (!thread) return { publicId: "", unread: 0, signalTopic: null };
  // The topic lets the closed widget listen for the owner's next message on ntfy
  // (no DB, no function invocations while idle) and pop open the moment it lands.
  return { publicId: thread.publicId, unread: thread.unreadForCustomer, signalTopic: customerSignalTopic(thread.id) };
}

export type PollMessage = {
  id: string;
  sender: string;
  body: string;
  createdAt: string;
  attachmentUrl: string | null;
  attachmentType: string | null;
  attachmentName: string | null;
  deliveredAt: string | null;
  readAt: string | null;
  editedAt: string | null;
  deleted: boolean;
};

export type PollResult = {
  publicId: string;
  messages: PollMessage[];
  /** The ntfy topic the widget subscribes to for instant updates (null without
   *  AUTH_SECRET). Handed out only to the owner of this thread. */
  signalTopic: string | null;
  /** Whether the shop is online (admin seen recently). */
  shopOnline: boolean;
};

/** The customer's view of their own thread. Marks the admin's messages as read
 *  by the customer and clears the customer's unread counter. Never creates a
 *  thread — a visitor who has never written gets an empty transcript. */
export async function pollCustomerThread(): Promise<PollResult> {
  const identity = await resolveIdentity();
  const { userId, email, sessionId } = identity;

  let thread =
    (userId ? await db.chatThread.findFirst({ where: { userId }, select: THREAD_SELECT }) : null) ??
    (email ? await db.chatThread.findFirst({ where: { email }, select: THREAD_SELECT }) : null) ??
    (sessionId ? await db.chatThread.findFirst({ where: { sessionId }, select: THREAD_SELECT }) : null);

  if (!thread) return { publicId: "", messages: [], signalTopic: null, shopOnline: false };

  const messages = await db.chatMessage.findMany({
    where: { threadId: thread.id },
    orderBy: { createdAt: "asc" },
    take: 200,
    select: {
      id: true,
      sender: true,
      body: true,
      createdAt: true,
      attachmentUrl: true,
      attachmentType: true,
      attachmentName: true,
      deliveredAt: true,
      readAt: true,
      editedAt: true,
      deletedAt: true,
    },
  });

  // Opening the thread marks the ADMIN's messages delivered + read, and clears
  // the customer's unread. This is what turns the owner's ticks red.
  const hadUnread = await markRead(thread.id, "CUSTOMER");
  await db.chatThread.update({
    where: { id: thread.id },
    data: { customerLastSeenAt: new Date(), customerChatOpenAt: new Date() },
  });
  // Tell the admin inbox the customer just read (ticks go red) — only if there
  // was something to mark, so an idle poll never pings.
  if (hadUnread) signalAdmin();

  const shopOnline = isOnline(
    (await db.chatThread.findUnique({ where: { id: thread.id }, select: { adminLastSeenAt: true } }))
      ?.adminLastSeenAt ?? null,
  );

  return {
    publicId: thread.publicId,
    signalTopic: customerSignalTopic(thread.id),
    shopOnline,
    messages: messages.map((m) => ({
      id: m.id,
      sender: m.sender,
      // A soft-deleted message becomes a tombstone for the customer, never vanishes.
      body: m.deletedAt ? "" : m.body,
      createdAt: m.createdAt.toISOString(),
      attachmentUrl: m.deletedAt ? null : m.attachmentUrl,
      attachmentType: m.deletedAt ? null : m.attachmentType,
      attachmentName: m.deletedAt ? null : m.attachmentName,
      deliveredAt: m.deliveredAt?.toISOString() ?? null,
      readAt: m.readAt?.toISOString() ?? null,
      editedAt: m.deletedAt ? null : m.editedAt?.toISOString() ?? null,
      deleted: !!m.deletedAt,
    })),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Realtime backbone (ntfy pings) + presence
//
// A change in a thread fires a content-free ntfy ping; each side holds one
// EventSource and only then asks the server for messages — so an idle tab costs
// neither Vercel nor Neon. The customer topic is an HMAC of the thread id (can't
// be guessed, needs no column); the admin inbox rides the shared NTFY_TOPIC_CHAT.
// ─────────────────────────────────────────────────────────────────────────────

const SIGNAL_PREFIX = "ampc-";

/** The ntfy topic that wakes this thread's customer widget, or null w/o secret. */
export function customerSignalTopic(threadId: string): string | null {
  const secret = process.env.AUTH_SECRET;
  if (!secret) return null;
  const mac = createHmac("sha256", secret).update(`chat-customer-signal:v1:${threadId}`).digest("hex");
  return SIGNAL_PREFIX + mac.slice(0, 48);
}

/** The admin inbox SSE topic (the shared chat topic), or null if unusable. */
export function adminChatTopic(): string | null {
  return process.env.NTFY_TOPIC_CHAT?.trim() || null;
}

function firePing(topic: string | null): void {
  if (!topic) return;
  const ping = () => publishNtfySignal(topic);
  try {
    after(ping);
  } catch {
    // Outside a request (scripts) `after` throws → send directly.
    void ping();
  }
}

/** Wake the customer's widget (owner replied, edited, deleted, or read). */
export function signalCustomer(threadId: string): void {
  firePing(customerSignalTopic(threadId));
}

/** Wake the admin inbox (customer read, or another admin acted). */
export function signalAdmin(): void {
  firePing(adminChatTopic());
}

/** Whether a timestamp is recent enough to count as "online now". */
export const ONLINE_WINDOW_MS = 45_000;
export function isOnline(at: Date | string | null | undefined): boolean {
  if (!at) return false;
  const t = typeof at === "string" ? Date.parse(at) : at.getTime();
  return Number.isFinite(t) && Date.now() - t < ONLINE_WINDOW_MS;
}

/** The sending client's IP (first x-forwarded-for hop), or null. */
async function clientIp(): Promise<string | null> {
  try {
    const h = await headers();
    const xff = h.get("x-forwarded-for");
    if (xff) return xff.split(",")[0]!.trim() || null;
    return h.get("x-real-ip");
  } catch {
    return null;
  }
}

// ── Block / mute ─────────────────────────────────────────────────────────────

export async function isIpBlocked(ip: string): Promise<boolean> {
  if (!ip) return false;
  const row = await db.blockedIp.findUnique({ where: { ip }, select: { id: true } }).catch(() => null);
  return !!row;
}

// ── Delivery / read receipts ─────────────────────────────────────────────────

/** Stamp the OTHER side's messages as delivered (they reached the recipient). */
export async function markDelivered(threadId: string, recipient: "CUSTOMER" | "ADMIN"): Promise<void> {
  const from = recipient === "ADMIN" ? "CUSTOMER" : "ADMIN";
  await db.chatMessage.updateMany({
    where: { threadId, sender: from, deliveredAt: null },
    data: { deliveredAt: new Date() },
  });
}

/** Mark the OTHER side's messages read (and, implicitly, delivered) and clear
 *  the reader's unread counter. Returns true if anything changed. */
export async function markRead(threadId: string, reader: "CUSTOMER" | "ADMIN"): Promise<boolean> {
  const other = reader === "ADMIN" ? "CUSTOMER" : "ADMIN";
  return db.$transaction(async (tx) => {
    const now = new Date();
    const { count } = await tx.chatMessage.updateMany({
      where: { threadId, sender: other, readAt: null },
      data: { readAt: now },
    });
    await tx.chatMessage.updateMany({
      where: { threadId, sender: other, deliveredAt: null },
      data: { deliveredAt: now },
    });
    await tx.chatThread.update({
      where: { id: threadId },
      data: reader === "ADMIN" ? { unreadForAdmin: 0 } : { unreadForCustomer: 0 },
    });
    return count > 0;
  });
}

// ── Client profile (admin-side) ──────────────────────────────────────────────

export type ChatCustomerDetails = {
  name: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  appInstalled: boolean | null;
  appUninstalledAt: string | null;
  device: string | null;
  firstSeenAt: string | null;
  publicId: string;
};

function deviceLabel(p: { device: string | null; os: string | null; browser: string | null }): string | null {
  const parts = [p.device, p.os, p.browser].map((x) => x?.trim()).filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

/** Everything the owner can learn about the person behind a thread: name, email,
 *  contact, location (from visitor geo / order), and whether they installed the
 *  app (from PwaInstall). Adapted to AMP's schema (no Customer model). */
export async function getChatCustomerDetails(thread: {
  publicId: string;
  email: string | null;
  sessionId: string | null;
  name: string | null;
}): Promise<ChatCustomerDetails> {
  const email = thread.email?.trim().toLowerCase() || null;

  const [order, visitor, pwa] = await Promise.all([
    email || thread.sessionId
      ? db.order
          .findFirst({
            where: email ? { email: { equals: email, mode: "insensitive" } } : { sessionId: thread.sessionId! },
            orderBy: { createdAt: "desc" },
            select: { phone: true, shipFullName: true, shipCity: true, shipState: true, shipCountry: true },
          })
          .catch(() => null)
      : null,
    thread.sessionId || email
      ? db.visitor
          .findFirst({
            where: thread.sessionId ? { sessionId: thread.sessionId } : { email: { equals: email!, mode: "insensitive" } },
            orderBy: { lastSeenAt: "desc" },
            select: { ipCity: true, ipRegion: true, ipCountry: true, firstSeenAt: true },
          })
          .catch(() => null)
      : null,
    thread.sessionId
      ? db.pwaInstall
          .findUnique({
            where: { sessionId: thread.sessionId },
            select: { device: true, os: true, browser: true, country: true, uninstalledAt: true, createdAt: true },
          })
          .catch(() => null)
      : null,
  ]);

  const appInstalled = pwa ? !pwa.uninstalledAt : null;

  return {
    publicId: thread.publicId,
    name: thread.name?.trim() || order?.shipFullName?.trim() || null,
    email,
    phone: order?.phone?.trim() || null,
    city: visitor?.ipCity?.trim() || order?.shipCity?.trim() || null,
    state: visitor?.ipRegion?.trim() || order?.shipState?.trim() || null,
    country: visitor?.ipCountry?.trim() || order?.shipCountry?.trim() || null,
    appInstalled,
    appUninstalledAt: pwa?.uninstalledAt ? pwa.uninstalledAt.toISOString() : null,
    device: pwa ? deviceLabel(pwa) : null,
    firstSeenAt: visitor?.firstSeenAt ? visitor.firstSeenAt.toISOString() : null,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Admin inbox data (all callers must be requireAdmin-gated at the route layer)
// ─────────────────────────────────────────────────────────────────────────────

export type AdminThreadRow = {
  publicId: string;
  name: string;
  email: string | null;
  lastMessageText: string | null;
  lastSender: string | null;
  lastMessageAt: string;
  unread: number;
  muted: boolean;
  customerOnline: boolean;
  pinned: boolean;
  /** Newest activity anywhere on the site (chat presence or any visitor
   *  session tied to their email) — "last seen", not last message. */
  lastOnSiteAt: string | null;
};

function inboxName(t: { name: string | null; email: string | null; publicId: string }): string {
  return t.name?.trim() || t.email?.trim() || t.publicId;
}

/** Threads for the admin inbox list. Muted and hidden threads are excluded from
 *  the default view; pass `includeMuted` to see them. */
export async function listAdminThreads(opts?: {
  query?: string;
  includeMuted?: boolean;
  /** Paging: the lastMessageAt of the oldest thread already on screen. */
  before?: Date | null;
}): Promise<{ threads: AdminThreadRow[]; hasMore: boolean }> {
  const q = opts?.query?.trim();
  const paging = !!opts?.before && !Number.isNaN(opts.before.getTime());
  const PAGE = 100;
  const threads = await db.chatThread.findMany({
    where: {
      hidden: false,
      ...(opts?.includeMuted ? {} : { mutedAt: null }),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
              { publicId: { contains: q, mode: "insensitive" } },
              { lastMessageText: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
      // Pinned threads all arrive on the first page, so later pages skip them.
      ...(paging ? { pinnedAt: null, lastMessageAt: { lt: opts!.before! } } : {}),
    },
    // Pinned conversations stay on top (newest pin first), then by activity.
    orderBy: [{ pinnedAt: { sort: "desc", nulls: "last" } }, { lastMessageAt: "desc" }],
    take: PAGE,
    select: {
      publicId: true,
      name: true,
      email: true,
      sessionId: true,
      lastMessageText: true,
      lastSender: true,
      lastMessageAt: true,
      unreadForAdmin: true,
      mutedAt: true,
      pinnedAt: true,
      customerChatOpenAt: true,
      customerLastSeenAt: true,
    },
  });

  // "Last seen" comes from Visitor rows: chat presence only ticks while the
  // panel is open, and a person spreads across many sessions/devices. One
  // batched, indexed lookup keyed by the emails/sessions already loaded.
  const emails = [...new Set(threads.map((t) => t.email?.trim().toLowerCase()).filter((e): e is string => !!e))];
  const sessions = threads.map((t) => t.sessionId).filter((s): s is string => !!s);
  const visitors =
    emails.length || sessions.length
      ? await db.visitor
          .findMany({
            where: {
              OR: [
                ...(emails.length ? [{ email: { in: emails } }] : []),
                ...(sessions.length ? [{ sessionId: { in: sessions } }] : []),
              ],
            },
            select: { email: true, sessionId: true, lastSeenAt: true },
          })
          .catch(() => [])
      : [];
  const byEmail = new Map<string, number>();
  const bySession = new Map<string, number>();
  for (const v of visitors) {
    const ms = v.lastSeenAt.getTime();
    bySession.set(v.sessionId, ms);
    const em = v.email?.trim().toLowerCase();
    if (em && ms > (byEmail.get(em) ?? 0)) byEmail.set(em, ms);
  }

  return {
    hasMore: threads.length === PAGE,
    threads: threads.map((t) => {
      const c: number[] = [];
      if (t.customerLastSeenAt) c.push(t.customerLastSeenAt.getTime());
      const em = t.email?.trim().toLowerCase();
      if (em && byEmail.has(em)) c.push(byEmail.get(em)!);
      else if (t.sessionId && bySession.has(t.sessionId)) c.push(bySession.get(t.sessionId)!);
      const lastOnSiteAt = c.length ? new Date(Math.max(...c)).toISOString() : null;
      return {
        publicId: t.publicId,
        name: inboxName(t),
        email: t.email,
        lastMessageText: t.lastMessageText,
        lastSender: t.lastSender,
        lastMessageAt: t.lastMessageAt.toISOString(),
        unread: t.unreadForAdmin,
        muted: !!t.mutedAt,
        customerOnline: isOnline(t.customerChatOpenAt),
        pinned: !!t.pinnedAt,
        lastOnSiteAt,
      };
    }),
  };
}

export type AdminMessage = PollMessage & { deletedAt: string | null };

export type AdminThreadView = {
  publicId: string;
  name: string;
  email: string | null;
  muted: boolean;
  customerOnline: boolean;
  details: ChatCustomerDetails;
  messages: AdminMessage[];
};

/** Full admin view of one thread. Opening it stamps admin presence, marks the
 *  customer's messages read (the customer's single tick), clears admin unread,
 *  and pings the customer so their widget reflects the read. */
export async function getAdminThreadView(publicId: string): Promise<AdminThreadView | null> {
  const thread = await db.chatThread.findUnique({
    where: { publicId },
    select: { id: true, publicId: true, name: true, email: true, sessionId: true, mutedAt: true, customerChatOpenAt: true },
  });
  if (!thread) return null;

  const rows = await db.chatMessage.findMany({
    where: { threadId: thread.id },
    orderBy: { createdAt: "asc" },
    take: 300,
    select: {
      id: true, sender: true, body: true, createdAt: true,
      attachmentUrl: true, attachmentType: true, attachmentName: true,
      deliveredAt: true, readAt: true, editedAt: true, deletedAt: true,
      copiedAt: true, linkOpenedAt: true,
    },
  });

  const hadUnread = await markRead(thread.id, "ADMIN");
  await db.chatThread.update({ where: { id: thread.id }, data: { adminLastSeenAt: new Date() } });
  // The customer's messages are now read by the shop; the customer never sees a
  // read state, but pinging keeps their transcript/ticks fresh.
  if (hadUnread) signalCustomer(thread.id);

  const details = await getChatCustomerDetails(thread);

  return {
    publicId: thread.publicId,
    name: inboxName(thread),
    email: thread.email,
    muted: !!thread.mutedAt,
    customerOnline: isOnline(thread.customerChatOpenAt),
    details,
    messages: rows.map((m) => ({
      id: m.id,
      sender: m.sender,
      body: m.deletedAt ? "" : m.body,
      createdAt: m.createdAt.toISOString(),
      attachmentUrl: m.deletedAt ? null : m.attachmentUrl,
      attachmentType: m.deletedAt ? null : m.attachmentType,
      attachmentName: m.deletedAt ? null : m.attachmentName,
      deliveredAt: m.deliveredAt?.toISOString() ?? null,
      readAt: m.readAt?.toISOString() ?? null,
      editedAt: m.deletedAt ? null : m.editedAt?.toISOString() ?? null,
      copiedAt: m.copiedAt?.toISOString() ?? null,
      linkOpenedAt: m.linkOpenedAt?.toISOString() ?? null,
      deleted: !!m.deletedAt,
      deletedAt: m.deletedAt?.toISOString() ?? null,
    })),
  };
}

/** Owner posts a reply into a specific thread (by publicId). */
export async function adminPostToThread(
  publicId: string,
  input: { body?: string | null; attachmentUrl?: string | null; attachmentType?: string | null; attachmentName?: string | null },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const thread = await db.chatThread.findUnique({ where: { publicId }, select: { id: true } });
  if (!thread) return { ok: false, error: "Thread not found" };
  const body = (input.body ?? "").trim().slice(0, 4000);
  if (!body && !input.attachmentUrl) return { ok: false, error: "Empty message" };

  await db.$transaction(async (tx) => {
    await tx.chatMessage.create({
      data: {
        threadId: thread.id,
        sender: "ADMIN",
        body: body || " ",
        attachmentUrl: input.attachmentUrl ?? null,
        attachmentType: input.attachmentType ?? null,
        attachmentName: input.attachmentName ?? null,
      },
    });
    await tx.chatThread.update({
      where: { id: thread.id },
      data: {
        lastMessageAt: new Date(),
        lastMessageText: body ? plainMessageText(body).slice(0, 200) : "📎 Attachment",
        lastSender: "ADMIN",
        adminLastSeenAt: new Date(),
        unreadForCustomer: { increment: 1 },
      },
    });
  });
  signalCustomer(thread.id);
  return { ok: true };
}

/** Edit an ADMIN message (owner correction). Flags it edited, never silent. */
export async function editChatMessage(messageId: string, body: string): Promise<{ ok: boolean; error?: string }> {
  const clean = body.trim().slice(0, 4000);
  if (!clean) return { ok: false, error: "Empty message" };
  const msg = await db.chatMessage.findUnique({
    where: { id: messageId },
    select: { id: true, sender: true, threadId: true, deletedAt: true },
  });
  if (!msg || msg.sender !== "ADMIN" || msg.deletedAt) return { ok: false, error: "Can't edit that message" };
  await db.chatMessage.update({ where: { id: messageId }, data: { body: clean, editedAt: new Date() } });
  // Keep the thread preview in sync if this was the latest message.
  await db.chatThread.updateMany({
    where: { id: msg.threadId, lastSender: "ADMIN" },
    data: { lastMessageText: clean.slice(0, 200) },
  });
  signalCustomer(msg.threadId);
  signalAdmin();
  return { ok: true };
}

/** Soft-delete a message → "message removed" tombstone on both sides. */
export async function deleteChatMessage(messageId: string): Promise<{ ok: boolean; error?: string }> {
  const msg = await db.chatMessage.findUnique({
    where: { id: messageId },
    select: { id: true, threadId: true, deletedAt: true },
  });
  if (!msg || msg.deletedAt) return { ok: false, error: "Already removed" };
  await db.chatMessage.update({ where: { id: messageId }, data: { deletedAt: new Date() } });
  // If the deleted message was the latest, re-point the inbox preview at the
  // one before it so the removed text doesn't linger in the list.
  const latest = await db.chatMessage.findFirst({
    where: { threadId: msg.threadId, deletedAt: null },
    orderBy: { createdAt: "desc" },
    select: { body: true, attachmentUrl: true, sender: true },
  });
  await db.chatThread
    .update({
      where: { id: msg.threadId },
      data: {
        lastMessageText: latest ? (plainMessageText(latest.body).trim() || (latest.attachmentUrl ? "📎 Attachment" : "")).slice(0, 200) : null,
        lastSender: latest?.sender ?? null,
      },
    })
    .catch(() => {});
  signalCustomer(msg.threadId);
  signalAdmin();
  return { ok: true };
}

/** Mute or unmute a thread. */
export async function setThreadMuted(publicId: string, muted: boolean): Promise<{ ok: boolean }> {
  const res = await db.chatThread.updateMany({
    where: { publicId },
    data: { mutedAt: muted ? new Date() : null },
  });
  return { ok: res.count > 0 };
}

/** Block (or unblock) the visitor behind a thread, by their last seen IP. */
export async function setThreadBlocked(
  publicId: string,
  blocked: boolean,
  reason?: string,
): Promise<{ ok: boolean; error?: string }> {
  const thread = await db.chatThread.findUnique({ where: { publicId }, select: { lastIp: true } });
  const ip = thread?.lastIp?.trim();
  if (!ip) return { ok: false, error: "No IP on record for this visitor yet" };
  if (blocked) {
    await db.blockedIp.upsert({
      where: { ip },
      create: { ip, reason: reason?.slice(0, 200) ?? null },
      update: { reason: reason?.slice(0, 200) ?? null },
    });
  } else {
    await db.blockedIp.deleteMany({ where: { ip } });
  }
  return { ok: true };
}

/** Is the visitor behind a thread currently blocked? (for the admin UI toggle). */
export async function isThreadBlocked(publicId: string): Promise<boolean> {
  const thread = await db.chatThread.findUnique({ where: { publicId }, select: { lastIp: true } });
  const ip = thread?.lastIp?.trim();
  if (!ip) return false;
  return isIpBlocked(ip);
}

/** Open or close a thread (close hides it from the default inbox view). */
export async function setThreadStatus(publicId: string, status: "OPEN" | "CLOSED"): Promise<{ ok: boolean }> {
  const res = await db.chatThread.updateMany({ where: { publicId }, data: { status } });
  return { ok: res.count > 0 };
}

/** Permanently delete a thread and every message in it (messages cascade). The
 *  UI gates this behind an explicit confirm — it mirrors WHAM's behaviour. */
export async function deleteThread(publicId: string): Promise<{ ok: boolean }> {
  const thread = await db.chatThread.findUnique({ where: { publicId }, select: { id: true } });
  if (!thread) return { ok: false };
  await db.chatThread.delete({ where: { id: thread.id } });
  return { ok: true };
}

/** Email one of the owner's own chat messages to the customer's inbox, for when
 *  they haven't seen it on the site. Returns where it went (no-op without a key
 *  or a known email). */
export async function emailAdminMessage(
  publicId: string,
  messageId: string,
): Promise<{ ok: boolean; error?: string; emailedTo?: string }> {
  const { sendEmail } = await import("@/lib/email");
  const { SITE, SITE_URL } = await import("@/lib/constants");

  const thread = await db.chatThread.findUnique({
    where: { publicId },
    select: { id: true, publicId: true, name: true, email: true, sessionId: true },
  });
  if (!thread) return { ok: false, error: "Thread not found" };

  const details = await getChatCustomerDetails(thread);
  const to = (thread.email ?? details.email)?.trim();
  if (!to) return { ok: false, error: "No email on file for this customer yet" };

  const msg = await db.chatMessage.findFirst({
    where: { id: messageId, threadId: thread.id, sender: "ADMIN", deletedAt: null },
    select: { body: true },
  });
  const body = plainMessageText(msg?.body).trim();
  if (!body) return { ok: false, error: "Can't email that message" };

  const safe = body.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c] ?? c);
  const res = await sendEmail({
    to,
    subject: `A message from ${SITE.shortName}`,
    text: `${body}\n\n— ${SITE.name}\n${SITE_URL}`,
    html: `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:15px;line-height:1.6;color:#111">
      <p style="white-space:pre-wrap;margin:0 0 16px">${safe}</p>
      <p style="margin:0;color:#666;font-size:13px">— ${SITE.name}<br><a href="${SITE_URL}" style="color:#c2182b">${SITE.domain}</a></p>
    </div>`,
  });
  if (!res.sent) return { ok: false, error: "Email isn't configured" };
  return { ok: true, emailedTo: to };
}

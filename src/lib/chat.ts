import "server-only";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { auth } from "@/auth";
import { alertOwner } from "@/lib/alerts";
import { ensureCustomerUser } from "@/lib/customer";
import { SITE_URL } from "@/lib/constants";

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

/** A customer sends a message. Resolves/creates their thread, appends it, bumps
 *  the owner's unread counter and fires an owner alert. */
export async function sendCustomerMessage(input: {
  body: string;
  email?: string | null;
  name?: string | null;
}): Promise<{ publicId: string }> {
  const body = input.body.trim().slice(0, 4000);
  if (!body) throw new Error("Empty message");

  const identity = await resolveIdentity();
  const thread = await getOrCreateThread(identity, { email: input.email, name: input.name });

  // Once we know the customer's email, auto-create their account (best-effort,
  // non-blocking) so they can sign in and find this conversation in their
  // profile. Prefer the thread's resolved email (covers logged-in users too).
  const knownEmail = thread.email ?? input.email ?? null;
  if (knownEmail) void ensureCustomerUser(knownEmail, input.name ?? thread.name);

  await db.$transaction(async (tx) => {
    await tx.chatMessage.create({ data: { threadId: thread.id, sender: "CUSTOMER", body } });
    await tx.chatThread.update({
      where: { id: thread.id },
      data: { lastMessageAt: new Date(), unreadForAdmin: { increment: 1 } },
    });
  });

  await alertOwner({
    title: `New chat · ${thread.name ?? thread.publicId}`,
    message: `${body.slice(0, 160)}\n${SITE_URL}/admin/chat/${thread.publicId}`,
    tags: ["speech_balloon"],
    channel: "chat",
  });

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

  await db.$transaction(async (tx) => {
    await tx.chatMessage.create({
      data: {
        threadId: thread.id,
        sender: input.sender ?? "ADMIN",
        body: input.body.trim().slice(0, 4000) || " ",
        attachmentUrl: input.attachmentUrl ?? null,
        attachmentType: input.attachmentType ?? null,
        attachmentName: input.attachmentName ?? null,
      },
    });
    await tx.chatThread.update({
      where: { id: thread.id },
      data: { lastMessageAt: new Date(), unreadForCustomer: { increment: 1 } },
    });
  });

  return { publicId: thread.publicId };
}

/**
 * Cheap, NON-mutating unread probe for the customer's own thread — does NOT
 * mark anything read (unlike pollCustomerThread). Used on page load to decide
 * whether to auto-pop the chat panel for a returning visitor whose owner reply
 * is waiting. Returns 0 when the visitor has no thread yet. One indexed lookup;
 * callers gate it to visitors already known to have a thread (cost discipline).
 */
export async function getCustomerUnread(): Promise<{ publicId: string; unread: number }> {
  const { userId, email, sessionId } = await resolveIdentity();
  const thread =
    (userId ? await db.chatThread.findFirst({ where: { userId }, select: { publicId: true, unreadForCustomer: true } }) : null) ??
    (email ? await db.chatThread.findFirst({ where: { email }, select: { publicId: true, unreadForCustomer: true } }) : null) ??
    (sessionId ? await db.chatThread.findFirst({ where: { sessionId }, select: { publicId: true, unreadForCustomer: true } }) : null);
  if (!thread) return { publicId: "", unread: 0 };
  return { publicId: thread.publicId, unread: thread.unreadForCustomer };
}

export type PollMessage = {
  id: string;
  sender: string;
  body: string;
  createdAt: string;
  attachmentUrl: string | null;
  attachmentType: string | null;
  attachmentName: string | null;
};

export type PollResult = {
  publicId: string;
  messages: PollMessage[];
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

  if (!thread) return { publicId: "", messages: [] };

  const messages = await db.chatMessage.findMany({
    where: { threadId: thread.id, deletedAt: null },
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
    },
  });

  await db.chatThread.update({
    where: { id: thread.id },
    data: { unreadForCustomer: 0, customerLastSeenAt: new Date() },
  });

  return {
    publicId: thread.publicId,
    messages: messages.map((m) => ({
      id: m.id,
      sender: m.sender,
      body: m.body,
      createdAt: m.createdAt.toISOString(),
      attachmentUrl: m.attachmentUrl,
      attachmentType: m.attachmentType,
      attachmentName: m.attachmentName,
    })),
  };
}

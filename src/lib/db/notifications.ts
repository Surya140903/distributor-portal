import { getDb } from "@/lib/db";
import { newId, nowIso } from "@/lib/db/ids";
import { mapNotification } from "@/lib/db/mappers";
import type { Notification } from "@/lib/types";

export function createNotification(
  userId: string,
  type: string,
  title: string,
  body: string,
  metadata: Record<string, unknown> = {}
) {
  const db = getDb();
  const id = newId();
  db.prepare(
    `INSERT INTO notifications (id, user_id, type, title, body, metadata, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(id, userId, type, title, body, JSON.stringify(metadata), nowIso());
  return id;
}

export function notifyHeads(
  type: string,
  title: string,
  body: string,
  metadata: Record<string, unknown> = {}
) {
  const db = getDb();
  const heads = db
    .prepare(
      `SELECT id FROM users WHERE role = 'HEAD' AND is_active = 1`
    )
    .all() as { id: string }[];
  for (const h of heads) {
    createNotification(h.id, type, title, body, metadata);
  }
}

export function notifyDistributors(
  type: string,
  title: string,
  body: string,
  metadata: Record<string, unknown> = {}
) {
  const db = getDb();
  const dists = db
    .prepare(
      `SELECT id FROM users WHERE role = 'DISTRIBUTOR' AND is_active = 1`
    )
    .all() as { id: string }[];
  for (const d of dists) {
    createNotification(d.id, type, title, body, metadata);
  }
}

export function listNotifications(userId: string, limit = 100): Notification[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`
    )
    .all(userId, limit) as Record<string, unknown>[];
  return rows.map(mapNotification);
}

export function countUnread(userId: string) {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND read_at IS NULL`
    )
    .get(userId) as { c: number };
  return row.c;
}

export function markNotificationRead(id: string, userId: string) {
  getDb()
    .prepare(
      `UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ?`
    )
    .run(nowIso(), id, userId);
}

export function markAllNotificationsRead(userId: string) {
  getDb()
    .prepare(
      `UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL`
    )
    .run(nowIso(), userId);
}

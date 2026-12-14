import { execute, queryAll, queryOne } from "@/lib/db";
import { newId, nowIso } from "@/lib/db/ids";
import { mapNotification } from "@/lib/db/mappers";
import type { Notification } from "@/lib/types";

export async function createNotification(
  userId: string,
  type: string,
  title: string,
  body: string,
  metadata: Record<string, unknown> = {}
) {
  const id = newId();
  await execute(
    `INSERT INTO notifications (id, user_id, type, title, body, metadata, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, userId, type, title, body, JSON.stringify(metadata), nowIso()]
  );
  return id;
}

export async function notifyHeads(
  type: string,
  title: string,
  body: string,
  metadata: Record<string, unknown> = {}
) {
  const heads = await queryAll(
    `SELECT id FROM users
     WHERE role IN ('HEAD', 'ABOVE_HEAD') AND is_active = 1`
  );
  for (const h of heads) {
    await createNotification(String(h.id), type, title, body, metadata);
  }
}

export async function notifyDistributors(
  type: string,
  title: string,
  body: string,
  metadata: Record<string, unknown> = {}
) {
  const dists = await queryAll(
    `SELECT id FROM users WHERE role = 'DISTRIBUTOR' AND is_active = 1`
  );
  for (const d of dists) {
    await createNotification(String(d.id), type, title, body, metadata);
  }
}

export async function listNotifications(
  userId: string,
  limit = 100
): Promise<Notification[]> {
  const rows = await queryAll(
    `SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`,
    [userId, limit]
  );
  return rows.map(mapNotification);
}

export async function countUnread(userId: string) {
  const row = await queryOne(
    `SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND read_at IS NULL`,
    [userId]
  );
  return Number(row?.c ?? 0);
}

export async function markNotificationRead(id: string, userId: string) {
  await execute(
    `UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ?`,
    [nowIso(), id, userId]
  );
}

export async function markAllNotificationsRead(userId: string) {
  await execute(
    `UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL`,
    [nowIso(), userId]
  );
}

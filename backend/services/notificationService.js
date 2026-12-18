import Notification from '../models/Notification.js';

export async function createNotification(notification) {
  await Notification.updateOne(
    { dedupeKey: notification.dedupeKey },
    { $setOnInsert: notification },
    { upsert: true },
  );
}

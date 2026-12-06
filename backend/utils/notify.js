import Notification from '../model/Notification.js';

let ioInstance = null;

export function setSocketServer(io) {
  ioInstance = io;
}

export function getSocketServer() {
  return ioInstance;
}

export async function sendRealtimeNotification({
  recipientId,
  title,
  message,
  type = 'system',
  bookingId = null,
  trackingNumber = null,
}) {
  if (!recipientId) return null;

  const notification = await Notification.create({
    recipient: recipientId,
    title,
    message,
    type,
    bookingId,
    trackingNumber,
    isRead: false,
  });

  if (ioInstance) {
    ioInstance.to(`user:${String(recipientId)}`).emit('notification:new', {
      notification: notification.toObject(),
    });
  }

  return notification;
}

export function emitBookingEvent(recipientIds, eventName, payload) {
  if (!ioInstance || !Array.isArray(recipientIds)) return;
  const uniqueIds = [...new Set(recipientIds.filter(Boolean).map((id) => String(id)))];
  for (const id of uniqueIds) {
    ioInstance.to(`user:${id}`).emit(eventName, payload);
  }
}

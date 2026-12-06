import Payment from '../model/Payment.js';
import crypto from 'crypto';

export async function findIdempotentPayment(idempotencyKey, bookingId, customerId) {
  if (!idempotencyKey || typeof idempotencyKey !== 'string') {
    return null;
  }

  const existingByKey = await Payment.findOne({
    idempotencyKey: idempotencyKey.trim(),
    customer: customerId,
  }).lean();

  if (existingByKey) {
    return existingByKey;
  }

  const existingByBooking = await Payment.findOne({
    booking: bookingId,
    customer: customerId,
  }).lean();

  return existingByBooking;
}

export function generateReceiptNumber() {
  const year = new Date().getFullYear();
  const token = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `RCP-${year}-${token}`;
}

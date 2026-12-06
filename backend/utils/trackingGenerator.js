import Booking from '../model/Booking.js';

export async function generateTrackingNumber() {
  const year = new Date().getFullYear();
  const prefix = `SH-${year}-`;

  const latest = await Booking.findOne({
    trackingNumber: { $regex: `^${prefix}\\d{4,}$` },
  })
    .sort({ trackingNumber: -1 })
    .select('trackingNumber')
    .lean();

  let nextSeq = 1;
  if (latest && latest.trackingNumber) {
    const parts = latest.trackingNumber.split('-');
    const lastNum = parseInt(parts[2], 10);
    if (!Number.isNaN(lastNum)) {
      nextSeq = lastNum + 1;
    }
  }

  return `${prefix}${String(nextSeq).padStart(4, '0')}`;
}

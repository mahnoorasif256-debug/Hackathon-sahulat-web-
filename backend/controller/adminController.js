import Booking from '../model/Booking.js';
import ProviderProfile from '../model/ProviderProfile.js';
import Payment from '../model/Payment.js';
import User from '../model/User.js';

function escapeCsvCell(value) {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function getDashboardAnalytics(req, res, next) {
  try {
    const { status, category, area, search } = req.query;

    const filter = {};
    if (status && status !== 'All') filter.status = status;
    if (category && category !== 'All') filter.category = category;
    if (area && area !== 'All') filter.area = area;
    if (search && typeof search === 'string' && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { trackingNumber: { $regex: escaped, $options: 'i' } },
        { serviceTitle: { $regex: escaped, $options: 'i' } },
        { area: { $regex: escaped, $options: 'i' } },
      ];
    }

    const [
      filteredBookings,
      allBookings,
      payments,
      totalCustomers,
      providers,
    ] = await Promise.all([
      Booking.find(filter)
        .populate('customer', 'name email phone area avatarInitials')
        .populate({
          path: 'provider',
          select: 'businessName category area verificationStatus ratingAvg user',
          populate: { path: 'user', select: 'name' },
        })
        .sort({ createdAt: -1 })
        .lean(),
      Booking.find({}).lean(),
      Payment.find({}).lean(),
      User.countDocuments({ role: 'Customer' }),
      ProviderProfile.find({}).lean(),
    ]);

    const byStatus = {};
    const byCategory = {};
    const byArea = {};
    let grossBookingValue = 0;

    for (const b of allBookings) {
      byStatus[b.status] = (byStatus[b.status] || 0) + 1;
      byCategory[b.category] = (byCategory[b.category] || 0) + 1;
      byArea[b.area] = (byArea[b.area] || 0) + 1;
      if (b.status !== 'Cancelled') {
        grossBookingValue += b.amount || 0;
      }
    }

    const simulatedRevenue = payments.reduce((sum, p) => sum + (p.amount || 0), 0);
    const verifiedProviders = providers.filter((p) => p.verificationStatus === 'Verified').length;
    const pendingProviders = providers.filter((p) => p.verificationStatus === 'Pending').length;

    return res.json({
      summary: {
        totalBookings: allBookings.length,
        simulatedRevenue,
        grossBookingValue,
        totalCustomers,
        verifiedProviders,
        pendingProviders,
        completedBookings: byStatus['Completed'] || 0,
      },
      breakdowns: {
        byStatus: Object.entries(byStatus).map(([name, count]) => ({ name, count })),
        byCategory: Object.entries(byCategory).map(([name, count]) => ({ name, count })),
        byArea: Object.entries(byArea).map(([name, count]) => ({ name, count })),
      },
      bookings: filteredBookings,
    });
  } catch (err) {
    next(err);
  }
}

export async function listAllProviders(req, res, next) {
  try {
    const { status } = req.query;
    const filter = {};
    if (status && status !== 'All') {
      filter.verificationStatus = status;
    }

    const providers = await ProviderProfile.find(filter)
      .populate('user', 'name email phone city area avatarInitials createdAt')
      .sort({ verificationStatus: 1, createdAt: -1 })
      .lean();

    return res.json({ providers });
  } catch (err) {
    next(err);
  }
}

export async function exportBookingsCsv(_req, res, next) {
  try {
    const bookings = await Booking.find({})
      .populate('customer', 'name email')
      .populate('provider', 'businessName')
      .sort({ createdAt: -1 })
      .lean();

    const headers = [
      'Tracking Number',
      'Service',
      'Category',
      'Customer',
      'Provider',
      'Area',
      'Scheduled Date',
      'Slot',
      'Status',
      'Payment Status',
      'Amount (PKR)',
    ];

    const rows = bookings.map((b) => [
      b.trackingNumber,
      b.serviceTitle,
      b.category,
      b.customer?.name || 'Customer',
      b.provider?.businessName || 'Unassigned',
      b.area,
      b.scheduledDate,
      b.scheduledSlot,
      b.status,
      b.paymentStatus,
      b.amount,
    ]);

    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\r\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="sahulat-bookings-report.csv"');
    return res.send(csv);
  } catch (err) {
    next(err);
  }
}

import Booking, { BOOKING_STATUSES } from '../model/Booking.js';
import Service from '../model/Service.js';
import ProviderProfile from '../model/ProviderProfile.js';
import Payment from '../model/Payment.js';
import Review from '../model/Review.js';
import User from '../model/User.js';
import { generateTrackingNumber } from '../utils/trackingGenerator.js';
import { sendRealtimeNotification, emitBookingEvent } from '../utils/notify.js';

const PROVIDER_TRANSITIONS = {
  Requested: ['Accepted', 'Cancelled'],
  Accepted: ['On the way', 'Cancelled'],
  'On the way': ['In Progress'],
  'In Progress': ['Completed'],
  Completed: [],
  Cancelled: [],
};

const CUSTOMER_TRANSITIONS = {
  Requested: ['Cancelled'],
  Accepted: ['Cancelled'],
  'On the way': [],
  'In Progress': [],
  Completed: [],
  Cancelled: [],
};

export async function createBooking(req, res, next) {
  try {
    const {
      serviceId,
      providerId,
      city = 'Lahore',
      area,
      address,
      scheduledDate,
      scheduledSlot,
      notes = '',
    } = req.body || {};

    if (!serviceId) {
      return res.status(400).json({ error: 'Please select a Sahulat service.' });
    }
    if (!area || typeof area !== 'string' || !area.trim()) {
      return res.status(400).json({ error: 'Service area is required.' });
    }
    if (!address || typeof address !== 'string' || address.trim().length < 5) {
      return res.status(400).json({ error: 'Street address is required.' });
    }
    if (!scheduledDate || !/^\d{4}-\d{2}-\d{2}$/.test(String(scheduledDate))) {
      return res.status(400).json({ error: 'Valid scheduled date (YYYY-MM-DD) is required.' });
    }
    if (!scheduledSlot || typeof scheduledSlot !== 'string') {
      return res.status(400).json({ error: 'Scheduled time slot is required.' });
    }

    const service = await Service.findById(serviceId);
    if (!service || !service.isActive) {
      return res.status(404).json({ error: 'Selected service was not found or is inactive.' });
    }

    let assignedProvider = null;
    if (providerId) {
      assignedProvider = await ProviderProfile.findById(providerId).populate('user', 'name');
      if (!assignedProvider || assignedProvider.verificationStatus !== 'Verified') {
        return res.status(400).json({
          error: 'Selected provider is not verified for bookings.',
        });
      }

      // Check slot conflict on existing active bookings
      const conflictingBooking = await Booking.findOne({
        provider: assignedProvider._id,
        scheduledDate: String(scheduledDate),
        scheduledSlot: String(scheduledSlot).trim(),
        status: { $ne: 'Cancelled' },
      });

      if (conflictingBooking) {
        return res.status(409).json({
          error: 'Slot conflict: this provider is already booked for the selected date and time window.',
        });
      }

      // Check and reserve availability slot if present on calendar
      const matchingSlot = assignedProvider.availabilitySlots.find(
        (s) => s.date === String(scheduledDate) && s.slot === String(scheduledSlot).trim()
      );
      if (matchingSlot && matchingSlot.isBooked) {
        return res.status(409).json({
          error: 'Slot conflict: this provider calendar slot is already reserved.',
        });
      }
    }

    const trackingNumber = await generateTrackingNumber();

    const booking = await Booking.create({
      trackingNumber,
      customer: req.user._id,
      provider: assignedProvider ? assignedProvider._id : null,
      service: service._id,
      serviceTitle: service.title,
      category: service.category,
      city: String(city).trim(),
      area: area.trim(),
      address: address.trim(),
      scheduledDate: String(scheduledDate),
      scheduledSlot: String(scheduledSlot).trim(),
      notes: String(notes || '').trim().slice(0, 600),
      amount: service.basePrice,
      status: 'Requested',
      paymentStatus: 'Unpaid',
      statusHistory: [
        {
          status: 'Requested',
          note: assignedProvider
            ? `Booking created and assigned to ${assignedProvider.businessName}.`
            : 'Booking created and broadcast to verified providers.',
          updatedBy: req.user._id,
          updatedByName: req.user.name,
          updatedByRole: 'Customer',
          timestamp: new Date(),
        },
      ],
    });

    if (assignedProvider) {
      const slotDoc = assignedProvider.availabilitySlots.find(
        (s) => s.date === String(scheduledDate) && s.slot === String(scheduledSlot).trim()
      );
      if (slotDoc) {
        slotDoc.isBooked = true;
        slotDoc.bookingId = booking._id;
        await assignedProvider.save();
      }
    }

    const populated = await Booking.findById(booking._id)
      .populate('customer', 'name email phone area avatarInitials')
      .populate({
        path: 'provider',
        select: 'businessName category area verificationStatus ratingAvg ratingCount user',
        populate: { path: 'user', select: 'name phone avatarInitials' },
      })
      .populate('service', 'title category basePrice durationMinutes imageUrl');

    // Notify assigned provider or verified providers in the category + admins
    const recipientUserIds = [];
    if (assignedProvider && assignedProvider.user) {
      recipientUserIds.push(assignedProvider.user._id || assignedProvider.user);
    } else {
      const categoryProviders = await ProviderProfile.find({
        verificationStatus: 'Verified',
        category: service.category,
      })
        .select('user')
        .lean();
      for (const cp of categoryProviders) {
        recipientUserIds.push(cp.user);
      }
    }

    const admins = await User.find({ role: 'Admin' }).select('_id').lean();
    const adminIds = admins.map((a) => a._id);

    await Promise.all([
      ...recipientUserIds.map((uid) =>
        sendRealtimeNotification({
          recipientId: uid,
          title: `New Job Alert · ${trackingNumber}`,
          message: `${service.title} requested in ${area.trim()} for ${scheduledDate} (${scheduledSlot}).`,
          type: 'booking_created',
          bookingId: booking._id,
          trackingNumber,
        })
      ),
      sendRealtimeNotification({
        recipientId: req.user._id,
        title: `Booking Confirmed · ${trackingNumber}`,
        message: `Your request for ${service.title} is live. Track updates in real time.`,
        type: 'booking_created',
        bookingId: booking._id,
        trackingNumber,
      }),
    ]);

    emitBookingEvent(
      [req.user._id, ...recipientUserIds, ...adminIds],
      'booking:created',
      { booking: populated }
    );

    return res.status(201).json({
      booking: populated,
      message: `Booking ${trackingNumber} created successfully.`,
    });
  } catch (err) {
    next(err);
  }
}

export async function listBookings(req, res, next) {
  try {
    const { status, category, area, search } = req.query;
    const filter = {};

    if (req.user.role === 'Customer') {
      filter.customer = req.user._id;
    } else if (req.user.role === 'Provider') {
      const profile = await ProviderProfile.findOne({ user: req.user._id });
      if (!profile) {
        return res.json({ bookings: [] });
      }
      filter.$or = [
        { provider: profile._id },
        {
          provider: null,
          status: 'Requested',
          category: profile.category,
        },
      ];
    }

    if (status && typeof status === 'string' && status !== 'All') {
      if (BOOKING_STATUSES.includes(status)) {
        filter.status = status;
      }
    }
    if (category && typeof category === 'string' && category !== 'All') {
      filter.category = category;
    }
    if (area && typeof area === 'string' && area !== 'All') {
      filter.area = area;
    }
    if (search && typeof search === 'string' && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const searchCond = [
        { trackingNumber: { $regex: escaped, $options: 'i' } },
        { serviceTitle: { $regex: escaped, $options: 'i' } },
        { area: { $regex: escaped, $options: 'i' } },
      ];
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, { $or: searchCond }];
        delete filter.$or;
      } else {
        filter.$or = searchCond;
      }
    }

    const bookings = await Booking.find(filter)
      .populate('customer', 'name email phone area avatarInitials')
      .populate({
        path: 'provider',
        select: 'businessName category area verificationStatus ratingAvg ratingCount user',
        populate: { path: 'user', select: 'name phone avatarInitials' },
      })
      .populate('service', 'title category basePrice durationMinutes imageUrl')
      .sort({ createdAt: -1 })
      .lean();

    let queueHint = null;
    if (req.user.role === 'Provider' && bookings.length === 0) {
      const profile = await ProviderProfile.findOne({ user: req.user._id }).lean();
      if (profile) {
        const [otherOpenByCategory, assignedElsewhereInCategory] = await Promise.all([
          Booking.aggregate([
            {
              $match: {
                provider: null,
                status: 'Requested',
                category: { $ne: profile.category },
              },
            },
            { $group: { _id: '$category', count: { $sum: 1 } } },
          ]),
          Booking.countDocuments({
            category: profile.category,
            status: 'Requested',
            provider: { $nin: [null, profile._id] },
          }),
        ]);
        queueHint = {
          providerCategory: profile.category,
          providerBusinessName: profile.businessName,
          otherOpenByCategory: otherOpenByCategory.map((g) => ({
            category: g._id,
            count: g.count,
          })),
          assignedElsewhereInCategory,
        };
      }
    }

    return res.json({ bookings, queueHint });
  } catch (err) {
    next(err);
  }
}

export async function getBookingDetail(req, res, next) {
  try {
    const { id } = req.params;
    const booking = await Booking.findById(id)
      .populate('customer', 'name email phone area avatarInitials')
      .populate({
        path: 'provider',
        select: 'businessName category area verificationStatus ratingAvg ratingCount user',
        populate: { path: 'user', select: 'name phone avatarInitials' },
      })
      .populate('service', 'title category basePrice durationMinutes imageUrl');

    if (!booking) {
      return res.status(404).json({ error: 'Booking not found.' });
    }

    // Ownership & RBAC check
    if (req.user.role === 'Customer') {
      if (String(booking.customer._id) !== String(req.user._id)) {
        return res.status(403).json({ error: 'You do not have permission to view this booking.' });
      }
    } else if (req.user.role === 'Provider') {
      const profile = await ProviderProfile.findOne({ user: req.user._id });
      const isAssigned =
        profile && booking.provider && String(booking.provider._id) === String(profile._id);
      const isOpenCategoryJob =
        profile &&
        !booking.provider &&
        booking.status === 'Requested' &&
        booking.category === profile.category;

      if (!isAssigned && !isOpenCategoryJob) {
        return res.status(403).json({ error: 'You do not have permission to view this booking.' });
      }
    }

    const payment = await Payment.findOne({ booking: booking._id }).lean();
    const review = await Review.findOne({ booking: booking._id }).lean();

    return res.json({ booking, payment, review });
  } catch (err) {
    next(err);
  }
}

export async function updateBookingStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status: nextStatus, note = '' } = req.body || {};

    if (!BOOKING_STATUSES.includes(nextStatus)) {
      return res.status(400).json({ error: 'Invalid booking status value.' });
    }

    const booking = await Booking.findById(id);
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found.' });
    }

    let providerProfile = null;

    if (req.user.role === 'Customer') {
      if (String(booking.customer) !== String(req.user._id)) {
        return res.status(403).json({ error: 'Ownership check failed.' });
      }
      const allowed = CUSTOMER_TRANSITIONS[booking.status] || [];
      if (!allowed.includes(nextStatus)) {
        return res.status(400).json({
          error: `Customers cannot change a ${booking.status} booking to ${nextStatus}.`,
        });
      }
    } else if (req.user.role === 'Provider') {
      providerProfile = await ProviderProfile.findOne({ user: req.user._id });
      if (!providerProfile) {
        return res.status(403).json({ error: 'Provider profile not found.' });
      }
      if (providerProfile.verificationStatus !== 'Verified') {
        return res.status(403).json({
          error:
            'Only Verified Sahulat providers can accept or advance bookings. Upload documents for Admin verification first.',
        });
      }

      const isAssigned =
        booking.provider && String(booking.provider) === String(providerProfile._id);
      const isClaimingOpenJob =
        !booking.provider &&
        booking.status === 'Requested' &&
        nextStatus === 'Accepted' &&
        booking.category === providerProfile.category;

      if (!isAssigned && !isClaimingOpenJob) {
        return res.status(403).json({
          error: 'You are not assigned to this booking.',
        });
      }

      const allowed = PROVIDER_TRANSITIONS[booking.status] || [];
      if (!allowed.includes(nextStatus)) {
        return res.status(400).json({
          error: `Cannot transition booking from ${booking.status} to ${nextStatus}.`,
        });
      }

      if (isClaimingOpenJob) {
        // Prevent double-booking the provider's slot
        const conflict = await Booking.findOne({
          _id: { $ne: booking._id },
          provider: providerProfile._id,
          scheduledDate: booking.scheduledDate,
          scheduledSlot: booking.scheduledSlot,
          status: { $ne: 'Cancelled' },
        });
        if (conflict) {
          return res.status(409).json({
            error: `Slot conflict: you already have booking ${conflict.trackingNumber} at ${booking.scheduledDate} (${booking.scheduledSlot}).`,
          });
        }
        booking.provider = providerProfile._id;
      }
    }

    if (booking.status === nextStatus) {
      return res.status(400).json({ error: `Booking is already ${nextStatus}.` });
    }

    booking.status = nextStatus;
    // Strictly append-only immutable history log
    booking.statusHistory.push({
      status: nextStatus,
      note:
        String(note || '').trim() ||
        `Status updated to ${nextStatus} by ${req.user.role}.`,
      updatedBy: req.user._id,
      updatedByName: req.user.name,
      updatedByRole: req.user.role,
      timestamp: new Date(),
    });

    await booking.save();

    if (nextStatus === 'Completed' && booking.provider) {
      await ProviderProfile.findByIdAndUpdate(booking.provider, {
        $inc: { completedJobsCount: 1 },
      });
    }

    if (nextStatus === 'Cancelled' && booking.provider) {
      await ProviderProfile.updateOne(
        { _id: booking.provider, 'availabilitySlots.bookingId': booking._id },
        {
          $set: {
            'availabilitySlots.$.isBooked': false,
            'availabilitySlots.$.bookingId': null,
          },
        }
      );
    }

    const populated = await Booking.findById(booking._id)
      .populate('customer', 'name email phone area avatarInitials')
      .populate({
        path: 'provider',
        select: 'businessName category area verificationStatus ratingAvg ratingCount user',
        populate: { path: 'user', select: 'name phone avatarInitials' },
      })
      .populate('service', 'title category basePrice durationMinutes imageUrl');

    // Notify Customer & Provider & Admins in real time
    const targetUserIds = [booking.customer];
    if (populated.provider && populated.provider.user) {
      targetUserIds.push(populated.provider.user._id || populated.provider.user);
    }

    await sendRealtimeNotification({
      recipientId: booking.customer,
      title: `Booking ${booking.trackingNumber} · ${nextStatus}`,
      message: `${booking.serviceTitle} is now ${nextStatus}.`,
      type: 'status_changed',
      bookingId: booking._id,
      trackingNumber: booking.trackingNumber,
    });

    if (
      populated.provider &&
      populated.provider.user &&
      String(populated.provider.user._id || populated.provider.user) !== String(req.user._id)
    ) {
      await sendRealtimeNotification({
        recipientId: populated.provider.user._id || populated.provider.user,
        title: `Booking ${booking.trackingNumber} · ${nextStatus}`,
        message: `${booking.serviceTitle} status updated to ${nextStatus}.`,
        type: 'status_changed',
        bookingId: booking._id,
        trackingNumber: booking.trackingNumber,
      });
    }

    const admins = await User.find({ role: 'Admin' }).select('_id').lean();
    emitBookingEvent(
      [...targetUserIds, ...admins.map((a) => a._id)],
      'booking:updated',
      { booking: populated }
    );

    return res.json({
      booking: populated,
      message: `Booking status updated to ${nextStatus}.`,
    });
  } catch (err) {
    next(err);
  }
}

export async function trackPublicBooking(req, res, next) {
  try {
    const trackingNumber = String(req.params.trackingNumber || '')
      .trim()
      .toUpperCase();
    if (!trackingNumber) {
      return res.status(400).json({ error: 'Tracking number is required.' });
    }

    const booking = await Booking.findOne({ trackingNumber })
      .populate({
        path: 'provider',
        select: 'businessName verificationStatus ratingAvg',
      })
      .lean();

    if (!booking) {
      return res.status(404).json({ error: `No booking found for ${trackingNumber}.` });
    }

    // Limited public tracking info (protects street address, customer PII, and private notes)
    return res.json({
      tracking: {
        trackingNumber: booking.trackingNumber,
        serviceTitle: booking.serviceTitle,
        category: booking.category,
        area: booking.area,
        scheduledDate: booking.scheduledDate,
        scheduledSlot: booking.scheduledSlot,
        status: booking.status,
        paymentStatus: booking.paymentStatus,
        providerName: booking.provider ? booking.provider.businessName : 'Assigning Verified Partner',
        providerVerified: booking.provider?.verificationStatus === 'Verified',
        statusHistory: (booking.statusHistory || []).map((h) => ({
          status: h.status,
          timestamp: h.timestamp,
          updatedByRole: h.updatedByRole,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function submitReview(req, res, next) {
  try {
    const { id } = req.params;
    const { rating, comment = '' } = req.body || {};

    const numRating = Number(rating);
    if (!Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
      return res.status(400).json({ error: 'Rating must be a whole number between 1 and 5.' });
    }

    const booking = await Booking.findById(id);
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found.' });
    }
    if (String(booking.customer) !== String(req.user._id)) {
      return res.status(403).json({ error: 'Only the booking customer can submit a review.' });
    }
    if (booking.status !== 'Completed') {
      return res.status(400).json({ error: 'You can only review a completed booking.' });
    }
    if (!booking.provider) {
      return res.status(400).json({ error: 'No provider assigned to review.' });
    }
    if (booking.ratingSubmitted) {
      return res.status(409).json({ error: 'A review has already been submitted for this booking.' });
    }

    const review = await Review.create({
      booking: booking._id,
      customer: req.user._id,
      provider: booking.provider,
      rating: numRating,
      comment: String(comment || '').trim().slice(0, 500),
    });

    booking.ratingSubmitted = true;
    await booking.save();

    // Recalculate aggregated rating for provider
    const stats = await Review.aggregate([
      { $match: { provider: booking.provider } },
      {
        $group: {
          _id: '$provider',
          avg: { $avg: '$rating' },
          count: { $sum: 1 },
        },
      },
    ]);

    if (stats.length > 0) {
      await ProviderProfile.findByIdAndUpdate(booking.provider, {
        ratingAvg: Number(stats[0].avg.toFixed(1)),
        ratingCount: stats[0].count,
      });
    }

    return res.status(201).json({ review, message: 'Thank you for rating your Sahulat provider.' });
  } catch (err) {
    next(err);
  }
}
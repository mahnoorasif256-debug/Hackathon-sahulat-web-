import mongoose from 'mongoose';
import Booking from '../model/Booking.js';
import ProviderProfile from '../model/ProviderProfile.js';
import Message from '../model/Message.js';
import { emitBookingEvent } from '../utils/notify.js';

async function loadAuthorizedBooking(bookingId, user) {
  if (!mongoose.Types.ObjectId.isValid(bookingId)) {
    const err = new Error('Invalid booking identifier.');
    err.statusCode = 400;
    throw err;
  }

  const booking = await Booking.findById(bookingId)
    .populate({
      path: 'provider',
      select: 'businessName user verificationStatus',
    })
    .populate('customer', 'name');

  if (!booking) {
    const err = new Error('Booking not found.');
    err.statusCode = 404;
    throw err;
  }

  if (user.role === 'Admin') {
    return booking;
  }

  if (user.role === 'Customer') {
    const customerId = booking.customer?._id || booking.customer;
    if (String(customerId) !== String(user._id)) {
      const err = new Error('You can only access chat for your own bookings.');
      err.statusCode = 403;
      throw err;
    }
    return booking;
  }

  if (user.role === 'Provider') {
    const profile = await ProviderProfile.findOne({ user: user._id }).select('_id');
    const assignedProviderId = booking.provider?._id || booking.provider;
    if (!profile || !assignedProviderId || String(assignedProviderId) !== String(profile._id)) {
      const err = new Error('Only the assigned provider can access this booking chat.');
      err.statusCode = 403;
      throw err;
    }
    return booking;
  }

  const err = new Error('Unauthorized chat access.');
  err.statusCode = 403;
  throw err;
}

export async function listBookingMessages(req, res, next) {
  try {
    const booking = await loadAuthorizedBooking(req.params.bookingId, req.user);

    const messages = await Message.find({ booking: booking._id })
      .sort({ createdAt: 1 })
      .limit(150)
      .lean();

    const canSend = Boolean(booking.provider) && booking.status !== 'Cancelled';

    return res.json({
      messages,
      canSend,
      bookingStatus: booking.status,
      trackingNumber: booking.trackingNumber,
    });
  } catch (err) {
    next(err);
  }
}

export async function sendBookingMessage(req, res, next) {
  try {
    const booking = await loadAuthorizedBooking(req.params.bookingId, req.user);

    if (!booking.provider) {
      return res.status(400).json({
        error: 'A provider must be assigned to this booking before sending chat messages.',
      });
    }

    if (booking.status === 'Cancelled') {
      return res.status(400).json({
        error: 'Cannot send messages on a cancelled booking.',
      });
    }

    const rawText = req.body?.text;
    if (!rawText || typeof rawText !== 'string' || !rawText.trim()) {
      return res.status(400).json({ error: 'Message text cannot be empty.' });
    }

    const cleanText = rawText.trim().slice(0, 1000);

    const message = await Message.create({
      booking: booking._id,
      trackingNumber: booking.trackingNumber,
      sender: req.user._id,
      senderName: req.user.name,
      senderRole: req.user.role,
      text: cleanText,
    });

    const payload = message.toObject();
    const customerUserId = booking.customer?._id || booking.customer;
    const providerUserId = booking.provider?.user?._id || booking.provider?.user;

    emitBookingEvent([customerUserId, providerUserId], 'chat:message', {
      bookingId: String(booking._id),
      message: payload,
    });

    return res.status(201).json({ message: payload });
  } catch (err) {
    next(err);
  }
}
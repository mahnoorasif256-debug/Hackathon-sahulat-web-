import Booking from '../model/Booking.js';
import Payment from '../model/Payment.js';
import User from '../model/User.js';
import {
  findIdempotentPayment,
  generateReceiptNumber,
} from '../utils/idempotency.js';
import { sendRealtimeNotification, emitBookingEvent } from '../utils/notify.js';

export async function payBookingWithWallet(req, res, next) {
  try {
    const { bookingId } = req.params;
    const rawKey = req.headers['idempotency-key'] || req.body?.idempotencyKey;

    if (!rawKey || typeof rawKey !== 'string' || rawKey.trim().length < 6) {
      return res.status(400).json({
        error: 'Idempotency key is required to prevent duplicate wallet charges.',
      });
    }

    const idempotencyKey = rawKey.trim();

    const booking = await Booking.findById(bookingId).populate({
      path: 'provider',
      select: 'businessName user',
    });

    if (!booking) {
      return res.status(404).json({ error: 'Booking not found.' });
    }
    if (String(booking.customer) !== String(req.user._id)) {
      return res.status(403).json({
        error: 'Ownership check failed: you can only pay for your own bookings.',
      });
    }
    if (booking.status === 'Cancelled') {
      return res.status(400).json({ error: 'Cannot pay for a cancelled booking.' });
    }

    // 1. Idempotency check before touching wallet balance
    const existingPayment = await findIdempotentPayment(
      idempotencyKey,
      booking._id,
      req.user._id
    );
    if (existingPayment) {
      const freshUser = await User.findById(req.user._id);
      return res.status(200).json({
        payment: existingPayment,
        walletBalance: freshUser ? freshUser.walletBalance : req.user.walletBalance,
        idempotentReplay: true,
        message: 'Payment already confirmed (idempotent protection active — no duplicate charge).',
      });
    }

    // 2. Atomic conditional wallet balance deduction ($gte prevents race double-spend)
    const debitedUser = await User.findOneAndUpdate(
      {
        _id: req.user._id,
        walletBalance: { $gte: booking.amount },
      },
      {
        $inc: { walletBalance: -booking.amount },
      },
      { new: true }
    );

    if (!debitedUser) {
      return res.status(400).json({
        error: `Insufficient Sahulat Wallet balance. Required: PKR ${booking.amount.toLocaleString()}. Please top up your wallet.`,
      });
    }

    // 3. Persist Payment record; guard against concurrent duplicate key race
    let payment;
    try {
      payment = await Payment.create({
        booking: booking._id,
        trackingNumber: booking.trackingNumber,
        customer: req.user._id,
        amount: booking.amount,
        method: 'Sahulat Wallet',
        idempotencyKey,
        receiptNumber: generateReceiptNumber(),
        status: 'Completed',
      });
    } catch (err) {
      if (err && err.code === 11000) {
        // Concurrent request won the race — refund our second debit immediately and return existing receipt
        const refundedUser = await User.findByIdAndUpdate(
          req.user._id,
          { $inc: { walletBalance: booking.amount } },
          { new: true }
        );
        const racedPayment = await Payment.findOne({ booking: booking._id }).lean();
        return res.status(200).json({
          payment: racedPayment,
          walletBalance: refundedUser.walletBalance,
          idempotentReplay: true,
          message: 'Payment already confirmed (concurrent request safely deduplicated).',
        });
      }
      // Unexpected failure — refund debit
      await User.findByIdAndUpdate(req.user._id, {
        $inc: { walletBalance: booking.amount },
      });
      throw err;
    }

    booking.paymentStatus = 'Paid';
    await booking.save();

    await sendRealtimeNotification({
      recipientId: req.user._id,
      title: `Receipt Issued · ${payment.receiptNumber}`,
      message: `Paid PKR ${booking.amount.toLocaleString()} for ${booking.trackingNumber} via Sahulat Wallet.`,
      type: 'payment_received',
      bookingId: booking._id,
      trackingNumber: booking.trackingNumber,
    });

    if (booking.provider && booking.provider.user) {
      await sendRealtimeNotification({
        recipientId: booking.provider.user,
        title: `Payment Received · ${booking.trackingNumber}`,
        message: `Customer completed Sahulat Wallet payment of PKR ${booking.amount.toLocaleString()}.`,
        type: 'payment_received',
        bookingId: booking._id,
        trackingNumber: booking.trackingNumber,
      });
    }

    emitBookingEvent([req.user._id, booking.provider?.user], 'payment:completed', {
      bookingId: booking._id,
      trackingNumber: booking.trackingNumber,
      payment,
    });

    return res.status(201).json({
      payment,
      walletBalance: debitedUser.walletBalance,
      idempotentReplay: false,
      message: `Paid PKR ${booking.amount.toLocaleString()} via Sahulat Wallet.`,
    });
  } catch (err) {
    next(err);
  }
}

export async function getReceipt(req, res, next) {
  try {
    const { bookingId } = req.params;
    const booking = await Booking.findById(bookingId)
      .populate('customer', 'name email phone city area')
      .populate({
        path: 'provider',
        select: 'businessName category area verificationStatus user',
        populate: { path: 'user', select: 'name phone' },
      })
      .lean();

    if (!booking) {
      return res.status(404).json({ error: 'Booking not found.' });
    }

    if (req.user.role === 'Customer' && String(booking.customer._id) !== String(req.user._id)) {
      return res.status(403).json({ error: 'You cannot access another customer receipt.' });
    }

    const payment = await Payment.findOne({ booking: booking._id }).lean();
    if (!payment) {
      return res.status(404).json({ error: 'No payment receipt exists for this booking yet.' });
    }

    return res.json({ receipt: payment, booking });
  } catch (err) {
    next(err);
  }
}

export async function listMyPayments(req, res, next) {
  try {
    const filter = req.user.role === 'Admin' ? {} : { customer: req.user._id };
    const payments = await Payment.find(filter)
      .populate('booking', 'trackingNumber serviceTitle category area status scheduledDate')
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ payments });
  } catch (err) {
    next(err);
  }
}

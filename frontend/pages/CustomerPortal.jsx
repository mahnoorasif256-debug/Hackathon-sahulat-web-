import { BookingChatPanel } from '../components/BookingChatPanel.jsx';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarCheck,
  Wallet,
  Plus,
  ShieldCheck,
  Receipt,
  Star,
  Clock,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import api, { extractApiError } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  formatDateTime,
  formatPKR,
  formatShortDate,
} from '../utils/formatters.js';
import { DashboardShell } from '../components/DashboardShell.jsx';
import { BookingStatusTag } from '../components/StatusBadge.jsx';
import { BookingWizardModal } from '../components/BookingWizardModal.jsx';
import { BookingReceiptModal } from '../components/BookingReceiptModal.jsx';

export function CustomerPortal() {
  const { user, setUser, latestSocketTick, refreshProfile } = useAuth();
  const [activeTab, setActiveTab] = useState('bookings');
  const [bookings, setBookings] = useState([]);
  const [payments, setPayments] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [wizardOpen, setWizardOpen] = useState(false);

  const [actionBusy, setActionBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [receiptView, setReceiptView] = useState(null);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const idempotencyKeysRef = useRef({});

  const loadData = useCallback(async () => {
    try {
      const [bookRes, payRes] = await Promise.all([
        api.get('/bookings', { params: { status: statusFilter, search } }),
        api.get('/payments'),
      ]);
      const list = bookRes.data.bookings || [];
      setBookings(list);
      setPayments(payRes.data.payments || []);
      setSelectedId((prev) =>
        list.some((b) => b._id === prev) ? prev : list[0]?._id || ''
      );
    } catch {
      // ignore transient errors
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    loadData();
  }, [loadData, latestSocketTick]);

  const selectedBooking = useMemo(
    () => bookings.find((b) => b._id === selectedId) || null,
    [bookings, selectedId]
  );

  const selectedPayment = useMemo(() => {
    if (!selectedBooking) return null;
    return (
      payments.find((p) => {
        const bId = typeof p.booking === 'string' ? p.booking : p.booking?._id;
        return bId === selectedBooking._id;
      }) || null
    );
  }, [payments, selectedBooking]);

  const handleWalletPay = async (booking) => {
    setFeedback(null);
    setActionBusy(true);
    try {
      if (!idempotencyKeysRef.current[booking._id]) {
        idempotencyKeysRef.current[booking._id] = `sahulat-pay-${booking._id}-${Date.now()}`;
      }
      const key = idempotencyKeysRef.current[booking._id];
      const res = await api.post(
        `/payments/${booking._id}/pay`,
        { idempotencyKey: key },
        { headers: { 'Idempotency-Key': key } }
      );
      if (typeof res.data.walletBalance === 'number' && user) {
        setUser({ ...user, walletBalance: res.data.walletBalance });
      }
      setFeedback({
        type: 'ok',
        text: res.data.message || 'Payment confirmed via Sahulat Wallet.',
      });
      await loadData();
      if (res.data.payment) {
        setReceiptView({ booking, payment: res.data.payment });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: extractApiError(err, 'Wallet payment failed.'),
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancelBooking = async (booking) => {
    setFeedback(null);
    setActionBusy(true);
    try {
      await api.patch(`/bookings/${booking._id}/status`, {
        status: 'Cancelled',
        note: 'Cancelled by customer from Customer Portal.',
      });
      setFeedback({ type: 'ok', text: `Booking ${booking.trackingNumber} cancelled.` });
      await loadData();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: extractApiError(err, 'Could not cancel booking.'),
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleTopup = async (amount) => {
    setFeedback(null);
    setActionBusy(true);
    try {
      const res = await api.post('/auth/wallet/topup', { amount });
      if (res.data.user) {
        setUser(res.data.user);
      } else {
        await refreshProfile();
      }
      setFeedback({ type: 'ok', text: res.data.message });
    } catch (err) {
      setFeedback({ type: 'err', text: extractApiError(err, 'Top-up failed.') });
    } finally {
      setActionBusy(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!selectedBooking) return;
    setFeedback(null);
    setActionBusy(true);
    try {
      const res = await api.post(`/bookings/${selectedBooking._id}/review`, {
        rating: reviewRating,
        comment: reviewComment,
      });
      setReviewComment('');
      setFeedback({ type: 'ok', text: res.data.message });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'err', text: extractApiError(err, 'Could not submit review.') });
    } finally {
      setActionBusy(false);
    }
  };

  const openReceiptForBooking = async (booking) => {
    if (selectedPayment) {
      setReceiptView({ booking, payment: selectedPayment });
      return;
    }
    try {
      const res = await api.get(`/payments/${booking._id}/receipt`);
      setReceiptView({ booking, payment: res.data.receipt });
    } catch (err) {
      setFeedback({ type: 'err', text: extractApiError(err, 'Receipt unavailable.') });
    }
  };

  const navItems = [
    {
      id: 'bookings',
      label: 'My Bookings',
      icon: CalendarCheck,
      badge: bookings.length,
    },
    {
      id: 'wallet',
      label: 'Sahulat Wallet',
      icon: Wallet,
    },
  ];

  const activeBookingsCount = bookings.filter((b) =>
    ['Requested', 'Accepted', 'On the way', 'In Progress'].includes(b.status)
  ).length;
  const completedCount = bookings.filter((b) => b.status === 'Completed').length;

  return (
    <DashboardShell
      title={activeTab === 'wallet' ? 'Sahulat Wallet & Receipts' : 'My Bookings'}
      subtitle="Book verified everyday services, monitor real-time progress, and pay securely."
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search tracking ID, service, or area..."
      topAction={
        <button
          type="button"
          onClick={() => setWizardOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-sm font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Booking</span>
        </button>
      }
      sidebarFooterCard={
        <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-3.5">
          <p className="text-[11px] font-medium text-slate-500">Sahulat Wallet</p>
          <p className="font-mono text-base font-bold text-slate-900 mt-0.5 tabular-nums">
            {formatPKR(user?.walletBalance)}
          </p>
          <button
            type="button"
            onClick={() => setActiveTab('wallet')}
            className="mt-2 text-xs font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
          >
            Manage balance &rarr;
          </button>
        </div>
      }
    >
      {feedback && (
        <div
          className={`mb-5 p-3.5 rounded-xl border text-xs font-medium flex items-center justify-between ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="underline ml-4 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-6">
        {[
          {
            label: 'Total Bookings',
            value: bookings.length,
            sub: 'All household requests',
            icon: CalendarCheck,
          },
          {
            label: 'Active In-Flight',
            value: activeBookingsCount,
            sub: 'Live Socket.IO updates',
            icon: Clock,
          },
          {
            label: 'Sahulat Wallet',
            value: formatPKR(user?.walletBalance),
            sub: 'Idempotent checkout ready',
            icon: Wallet,
          },
          {
            label: 'Completed Visits',
            value: completedCount,
            sub: 'Receipts & ratings saved',
            icon: CheckCircle2,
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="bg-white rounded-xl border border-slate-200/80 p-5 flex items-start justify-between gap-3"
            >
              <div>
                <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                <p className="font-display text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                  {kpi.value}
                </p>
                <p className="text-xs text-slate-500 mt-1">{kpi.sub}</p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {activeTab === 'bookings' ? (
        <div className="space-y-4">
          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              'All',
              'Requested',
              'Accepted',
              'On the way',
              'In Progress',
              'Completed',
              'Cancelled',
            ].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#059669] text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-8 bg-white rounded-xl border border-slate-200/80 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-slate-900">
                  Booking Requests
                </h2>
                <span className="text-xs text-slate-500 tabular-nums">
                  {bookings.length} record{bookings.length === 1 ? '' : 's'}
                </span>
              </div>

              {loading ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  Loading your bookings...
                </div>
              ) : bookings.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <p className="text-sm font-semibold text-slate-900">
                    No bookings match this view
                  </p>
                  <p className="text-xs text-slate-500">
                    Create your first Sahulat service booking to get a live SH-2026 tracking ID.
                  </p>
                  <button
                    type="button"
                    onClick={() => setWizardOpen(true)}
                    className="px-4 py-2 rounded-lg bg-[#059669] text-white text-xs font-semibold cursor-pointer"
                  >
                    + New Booking
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        <th className="py-3 px-4">Service &amp; Tracking</th>
                        <th className="py-3 px-4">Provider</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Amount</th>
                        <th className="py-3 px-4">Schedule</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {bookings.map((b) => {
                        const selected = b._id === selectedBooking?._id;
                        return (
                          <tr
                            key={b._id}
                            onClick={() => setSelectedId(b._id)}
                            className={`cursor-pointer transition-colors ${
                              selected ? 'bg-emerald-50/50' : 'hover:bg-slate-50/80'
                            }`}
                          >
                            <td className="py-3.5 px-4">
                              <p className="font-semibold text-slate-900 leading-snug">
                                {b.serviceTitle}
                              </p>
                              <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                                {b.trackingNumber} · {b.area}
                              </p>
                            </td>
                            <td className="py-3.5 px-4">
                              {b.provider ? (
                                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-800">
                                  <span>{b.provider.businessName}</span>
                                  {b.provider.verificationStatus === 'Verified' && (
                                    <ShieldCheck
                                      className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                                      aria-label="Verified provider"
                                    />
                                  )}
                                </div>
                              ) : (
                                <span className="text-xs text-slate-400">
                                  Awaiting partner
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-4">
                              <BookingStatusTag status={b.status} />
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                              <div>{formatPKR(b.amount)}</div>
                              <div
                                className={`text-[11px] font-sans font-medium ${
                                  b.paymentStatus === 'Paid'
                                    ? 'text-emerald-700'
                                    : 'text-amber-700'
                                }`}
                              >
                                {b.paymentStatus}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                              <div>{b.scheduledDate}</div>
                              <div>{b.scheduledSlot}</div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="xl:col-span-4 bg-white rounded-xl border border-slate-200/80 p-6">
              {selectedBooking ? (
                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                        {selectedBooking.trackingNumber}
                      </p>
                      <h3 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                        {selectedBooking.serviceTitle}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {selectedBooking.category} · {selectedBooking.area}
                      </p>
                    </div>
                    <BookingStatusTag status={selectedBooking.status} />
                  </div>

                  <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-4 space-y-2 text-xs">
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500">Address</span>
                      <span className="text-slate-800 text-right font-medium">
                        {selectedBooking.address}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500">Scheduled</span>
                      <span className="text-slate-800 tabular-nums">
                        {selectedBooking.scheduledDate} · {selectedBooking.scheduledSlot}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500">Provider</span>
                      <span className="text-slate-800 font-medium inline-flex items-center gap-1">
                        <span>
                          {selectedBooking.provider?.businessName || 'Open to area pros'}
                        </span>
                        {selectedBooking.provider?.verificationStatus === 'Verified' && (
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3 pt-2 border-t border-slate-200">
                      <span className="font-semibold text-slate-700">Total Amount</span>
                      <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                        {formatPKR(selectedBooking.amount)} ({selectedBooking.paymentStatus})
                      </span>
                    </div>
                  </div>

                  {selectedBooking.status !== 'Cancelled' && (
                    <div className="space-y-2">
                      {selectedBooking.paymentStatus === 'Unpaid' ? (
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => handleWalletPay(selectedBooking)}
                          className="w-full py-2.5 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-sm font-semibold text-white flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Wallet className="w-4 h-4" />
                          <span>
                            {actionBusy
                              ? 'Processing Wallet...'
                              : `Pay ${formatPKR(selectedBooking.amount)} via Sahulat Wallet`}
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openReceiptForBooking(selectedBooking)}
                          className="w-full py-2.5 px-4 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-sm font-semibold text-emerald-800 flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Receipt className="w-4 h-4" />
                          <span>View Official Receipt &amp; QR</span>
                        </button>
                      )}

                      {['Requested', 'Accepted'].includes(selectedBooking.status) && (
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => handleCancelBooking(selectedBooking)}
                          className="w-full py-2 px-4 rounded-lg border border-slate-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Cancel Booking</span>
                        </button>
                      )}
                    </div>
                  )}

                  {selectedBooking.status === 'Completed' &&
                    selectedBooking.provider &&
                    !selectedBooking.ratingSubmitted && (
                      <form
                        onSubmit={handleSubmitReview}
                        className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3"
                      >
                        <p className="text-xs font-semibold text-slate-900">
                          Rate {selectedBooking.provider.businessName}
                        </p>
                        <div className="flex items-center gap-1.5">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => setReviewRating(star)}
                              className="p-1 cursor-pointer"
                              aria-label={`Rate ${star} stars`}
                            >
                              <Star
                                className={`w-5 h-5 ${
                                  star <= reviewRating
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-slate-300'
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                        <textarea
                          rows={2}
                          value={reviewComment}
                          onChange={(e) => setReviewComment(e.target.value)}
                          placeholder="Share feedback on punctuality and workmanship..."
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                        />
                        <button
                          type="submit"
                          disabled={actionBusy}
                          className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
                        >
                          Submit Review
                        </button>
                      </form>
                    )}

                  <div className="pt-2 border-t border-slate-100">
                  <BookingChatPanel booking={selectedBooking} currentUser={user} />
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                      Immutable Status History
                    </h4>
                    <ol className="space-y-3">
                      {(selectedBooking.statusHistory || []).map((entry, idx) => (
                        <li key={`${entry.status}-${idx}`} className="text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900">
                              {entry.status}
                            </span>
                            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                              {formatDateTime(entry.timestamp)}
                            </span>
                          </div>
                          <p className="text-slate-600 mt-0.5">{entry.note}</p>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              ) : (
                <div className="py-12 text-center text-xs text-slate-500">
                  Select a booking row to view tracking history, payment options, and receipts.
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200/80 p-6 space-y-5">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Available Sahulat Wallet Balance
              </p>
              <p className="font-mono text-3xl font-bold text-slate-900 mt-1 tabular-nums">
                {formatPKR(user?.walletBalance)}
              </p>
              <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                Protected by idempotent payment keys — duplicate taps or network retries never double-charge your balance.
              </p>
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <p className="text-xs font-semibold text-slate-700">
                Simulated Wallet Top-Up
              </p>
              <div className="grid grid-cols-3 gap-2">
                {[2500, 5000, 10000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    disabled={actionBusy}
                    onClick={() => handleTopup(amt)}
                    className="py-2 px-2 rounded-lg border border-slate-200 hover:border-emerald-600 hover:bg-emerald-50 text-xs font-mono font-semibold text-slate-800 cursor-pointer tabular-nums"
                  >
                    +{(amt / 1000).toFixed(1)}k
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200/80 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-slate-900">
                Wallet Payment Receipts
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {payments.length} receipt{payments.length === 1 ? '' : 's'}
              </span>
            </div>

            {payments.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No wallet payments yet. Pay an unpaid booking from the My Bookings tab to generate a QR receipt.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      <th className="py-3 px-4">Receipt</th>
                      <th className="py-3 px-4">Booking</th>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4 text-right">Amount</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {payments.map((pay) => {
                      const bookingObj =
                        typeof pay.booking === 'object' ? pay.booking : null;
                      return (
                        <tr key={pay._id} className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-4 font-mono text-xs font-semibold text-slate-900">
                            {pay.receiptNumber}
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="text-xs font-semibold text-slate-900">
                              {bookingObj?.serviceTitle || 'Sahulat Service'}
                            </p>
                            <p className="font-mono text-[11px] text-slate-500">
                              {pay.trackingNumber}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-500 tabular-nums">
                            {formatShortDate(pay.createdAt)}
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-xs font-bold text-emerald-700 tabular-nums">
                            {formatPKR(pay.amount)}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                const matched = bookings.find(
                                  (b) => b.trackingNumber === pay.trackingNumber
                                );
                                if (matched) {
                                  setReceiptView({ booking: matched, payment: pay });
                                }
                              }}
                              className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                            >
                              Receipt &amp; QR
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <BookingWizardModal
        isOpen={wizardOpen}
        onClose={() => setWizardOpen(false)}
        onCreated={() => {
          setFeedback({
            type: 'ok',
            text: 'Booking created and broadcast in real time!',
          });
          loadData();
        }}
      />

      {receiptView && (
        <BookingReceiptModal
          booking={receiptView.booking}
          payment={receiptView.payment}
          onClose={() => setReceiptView(null)}
        />
      )}
    </DashboardShell>
  );
}

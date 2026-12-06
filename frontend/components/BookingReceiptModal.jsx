import React from 'react';
import { X, Printer, ExternalLink, ShieldCheck } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link } from 'react-router-dom';
import { formatDateTime, formatPKR } from '../utils/formatters.js';
import { SahulatLogo } from './SahulatLogo.jsx';

export function BookingReceiptModal({ booking, payment, onClose }) {
  const trackUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/track/${booking.trackingNumber}`
      : `/track/${booking.trackingNumber}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full overflow-hidden shadow-xl">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <SahulatLogo />
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            aria-label="Close receipt"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-emerald-700 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                <span>Payment Confirmed · Sahulat Wallet</span>
              </p>
              <h2 className="font-display text-xl font-bold text-slate-900 mt-1">
                Official Service Receipt
              </h2>
              <p className="font-mono text-xs text-slate-500 mt-0.5 tabular-nums">
                {payment.receiptNumber}
              </p>
            </div>
            <div className="p-2 bg-white border border-slate-200 rounded-xl shrink-0">
              <QRCodeSVG value={trackUrl} size={76} level="M" />
            </div>
          </div>

          <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/70 space-y-2.5 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Tracking Number</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {booking.trackingNumber}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Service</span>
              <span className="font-medium text-slate-900 text-right">
                {booking.serviceTitle}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Customer</span>
              <span className="text-slate-800">{booking.customer?.name}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Provider</span>
              <span className="text-slate-800">
                {booking.provider?.businessName || 'Assigned Verified Partner'}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Area &amp; Schedule</span>
              <span className="text-slate-800 text-right">
                {booking.area} · {booking.scheduledDate}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-slate-500">Paid At</span>
              <span className="text-slate-800 tabular-nums">
                {formatDateTime(payment.createdAt)}
              </span>
            </div>
            <div className="pt-2.5 border-t border-slate-200 flex justify-between items-center">
              <span className="font-semibold text-slate-900">Total Paid</span>
              <span className="font-mono text-lg font-bold text-emerald-700 tabular-nums">
                {formatPKR(payment.amount)}
              </span>
            </div>
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            Scan the QR code to open the public limited-info order tracking page for{' '}
            <span className="font-mono font-medium text-slate-700">
              {booking.trackingNumber}
            </span>
            .
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print Receipt</span>
            </button>
            <Link
              to={`/track/${booking.trackingNumber}`}
              onClick={onClose}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-sm font-semibold text-white"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Public Track Page</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

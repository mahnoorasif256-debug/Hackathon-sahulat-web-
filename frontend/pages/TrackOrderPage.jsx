import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Search, ShieldCheck, CheckCircle2, Clock } from 'lucide-react';
import api, { extractApiError } from '../services/api.js';
import { PublicNavbar } from '../components/PublicNavbar.jsx';
import { BookingStatusTag } from '../components/StatusBadge.jsx';
import { formatDateTime } from '../utils/formatters.js';

export function TrackOrderPage() {
  const { trackingNumber: paramTrack } = useParams();
  const navigate = useNavigate();
  const [inputCode, setInputCode] = useState(paramTrack || 'SH-2026-0001');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const lookup = async (code) => {
    if (!code.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.get(
        `/bookings/track/${encodeURIComponent(code.trim().toUpperCase())}`
      );
      setResult(res.data.tracking);
    } catch (err) {
      setResult(null);
      setError(extractApiError(err, 'Tracking ID not found.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (paramTrack) {
      setInputCode(paramTrack);
      lookup(paramTrack);
    } else {
      lookup('SH-2026-0001');
    }
  }, [paramTrack]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!inputCode.trim()) return;
    const cleaned = inputCode.trim().toUpperCase();
    navigate(`/track/${cleaned}`);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <PublicNavbar />

      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 space-y-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">
              Public Order Tracking
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Enter a Sahulat tracking number (or scan a receipt QR code) to view verified progress without exposing private address details.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={inputCode}
                onChange={(e) => setInputCode(e.target.value)}
                placeholder="Enter SH-2026-0001"
                className="w-full pl-10 pr-4 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-sm font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              {loading ? 'Checking...' : 'Track Status'}
            </button>
          </form>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}
        </div>

        {result && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100">
              <div>
                <p className="font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                  {result.trackingNumber}
                </p>
                <h2 className="font-display text-xl font-bold text-slate-900 mt-1">
                  {result.serviceTitle}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {result.category} · {result.area}
                </p>
              </div>
              <BookingStatusTag status={result.status} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/60">
                <p className="text-slate-500">Assigned Partner</p>
                <p className="font-semibold text-slate-900 mt-1 flex items-center gap-1.5">
                  <span>{result.providerName}</span>
                  {result.providerVerified && (
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  )}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/60">
                <p className="text-slate-500">Scheduled Window</p>
                <p className="font-semibold text-slate-900 mt-1 tabular-nums">
                  {result.scheduledDate} · {result.scheduledSlot}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/60">
                <p className="text-slate-500">Payment State</p>
                <p className="font-semibold text-slate-900 mt-1">{result.paymentStatus}</p>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-4">
                Immutable Status Timeline
              </h3>
              <ol className="space-y-4">
                {result.statusHistory.map((item, idx) => {
                  const isLast = idx === result.statusHistory.length - 1;
                  return (
                    <li key={`${item.status}-${idx}`} className="flex items-start gap-3">
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                          isLast
                            ? 'bg-emerald-600 text-white'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}
                      >
                        {isLast ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                      </div>
                      <div className="flex-1 flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 last:border-0">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {item.status}
                          </p>
                          <p className="text-xs text-slate-500">
                            Updated by {item.updatedByRole}
                          </p>
                        </div>
                        <span className="font-mono text-xs text-slate-500 tabular-nums">
                          {formatDateTime(item.timestamp)}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

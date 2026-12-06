import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  ShieldCheck,
  Download,
  FileText,
  ExternalLink,
  CheckCircle2,
  XCircle,
  Wallet,
  Clock,
  Star,
} from 'lucide-react';
import api, { extractApiError, getApiAuthToken } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  formatDateTime,
  formatPKR,
  SERVICE_CATEGORIES,
} from '../utils/formatters.js';
import { DashboardShell } from '../components/DashboardShell.jsx';
import { BookingStatusTag, VerificationTag } from '../components/StatusBadge.jsx';
import { BookingChatPanel } from '../components/BookingChatPanel.jsx';

export function AdminPortal() {
  const { user, latestSocketTick } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [analytics, setAnalytics] = useState(null);
  const [providers, setProviders] = useState([]);
  const [selectedBookingId, setSelectedBookingId] = useState('');
  const [selectedProviderId, setSelectedProviderId] = useState('');

  const [statusFilter, setStatusFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [areaFilter, setAreaFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [provStatusFilter, setProvStatusFilter] = useState('All');

  const [reviewNotes, setReviewNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const [anaRes, provRes] = await Promise.all([
        api.get('/admin/analytics', {
          params: {
            status: statusFilter,
            category: categoryFilter,
            area: areaFilter,
            search,
          },
        }),
        api.get('/admin/providers', {
          params: { status: provStatusFilter },
        }),
      ]);
      const ana = anaRes.data;
      setAnalytics(ana);
      const provList = provRes.data.providers || [];
      setProviders(provList);

      setSelectedBookingId((prev) =>
        ana.bookings.some((b) => b._id === prev) ? prev : ana.bookings[0]?._id || ''
      );
      setSelectedProviderId((prev) =>
        provList.some((p) => p._id === prev) ? prev : provList[0]?._id || ''
      );
    } catch {
      // ignore
    }
  }, [statusFilter, categoryFilter, areaFilter, search, provStatusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData, latestSocketTick]);

  const selectedBooking = useMemo(
    () => (analytics?.bookings || []).find((b) => b._id === selectedBookingId) || null,
    [analytics, selectedBookingId]
  );

  const selectedProvider = useMemo(
    () => providers.find((p) => p._id === selectedProviderId) || null,
    [providers, selectedProviderId]
  );

  useEffect(() => {
    if (selectedProvider) {
      setReviewNotes(selectedProvider.adminNotes || '');
    }
  }, [selectedProvider?._id]);

  const handleReviewProvider = async (providerId, status) => {
    setFeedback(null);
    setBusy(true);
    try {
      const res = await api.patch(`/providers/${providerId}/review`, {
        status,
        adminNotes: reviewNotes,
      });
      setFeedback({ type: 'ok', text: res.data.message });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'err', text: extractApiError(err, 'Review action failed.') });
    } finally {
      setBusy(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      const token = getApiAuthToken();
      const res = await fetch('/api/admin/export-csv', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'sahulat-bookings-report.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setFeedback({ type: 'err', text: 'Could not export CSV report.' });
    }
  };

  const allAreas = useMemo(() => {
    const set = new Set(['All']);
    (analytics?.breakdowns.byArea || []).forEach((a) => set.add(a.name));
    return Array.from(set);
  }, [analytics]);

  const navItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    {
      id: 'bookings',
      label: 'All Bookings',
      icon: ClipboardList,
      badge: analytics?.summary.totalBookings || 0,
    },
    {
      id: 'verification',
      label: 'Provider Verification',
      icon: ShieldCheck,
      badge: analytics?.summary.pendingProviders || 0,
    },
  ];

  const summary = analytics?.summary;

  return (
    <DashboardShell
      title={
        activeTab === 'verification'
          ? 'Provider Verification Queue'
          : activeTab === 'bookings'
          ? 'Marketplace Bookings'
          : 'Operations Overview'
      }
      subtitle="Monitor Sahulat bookings by status, category, and area, inspect revenue, and verify provider KYC documents."
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search bookings, areas, tracking ID..."
      topAction={
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Export CSV</span>
        </button>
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
            value: summary?.totalBookings ?? 0,
            sub: `${summary?.completedBookings ?? 0} completed`,
            icon: ClipboardList,
          },
          {
            label: 'Simulated Revenue',
            value: formatPKR(summary?.simulatedRevenue),
            sub: `Gross value: ${formatPKR(summary?.grossBookingValue)}`,
            icon: Wallet,
          },
          {
            label: 'Verified Providers',
            value: summary?.verifiedProviders ?? 0,
            sub: `${summary?.totalCustomers ?? 0} registered customers`,
            icon: ShieldCheck,
          },
          {
            label: 'Pending Verifications',
            value: summary?.pendingProviders ?? 0,
            sub: 'Awaiting document review',
            icon: Clock,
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

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-white rounded-xl border border-slate-200/80 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <h2 className="font-display text-sm font-bold text-slate-900">
                    Recent Bookings
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('bookings')}
                    className="px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100 cursor-pointer"
                  >
                    View all
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      <th className="py-3 px-4">Booking</th>
                      <th className="py-3 px-4">Customer &amp; Area</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {(analytics?.bookings || []).slice(0, 6).map((b) => (
                      <tr
                        key={b._id}
                        onClick={() => {
                          setSelectedBookingId(b._id);
                          setActiveTab('bookings');
                        }}
                        className="hover:bg-slate-50/80 cursor-pointer"
                      >
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-slate-900">{b.serviceTitle}</p>
                          <p className="font-mono text-xs text-slate-500">
                            {b.trackingNumber}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600">
                          <p className="font-medium text-slate-900">{b.customer?.name}</p>
                          <p>{b.area}</p>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600">
                          {b.category}
                        </td>
                        <td className="py-3.5 px-4">
                          <BookingStatusTag status={b.status} />
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {formatPKR(b.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl border border-slate-200/80 p-5 space-y-3">
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Bookings by Category
                </h3>
                <div className="space-y-2.5">
                  {(analytics?.breakdowns.byCategory || []).map((item) => {
                    const pct = summary?.totalBookings
                      ? Math.round((item.count / summary.totalBookings) * 100)
                      : 0;
                    return (
                      <div key={item.name} className="space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span className="font-medium text-slate-700">{item.name}</span>
                          <span className="font-mono text-slate-500 tabular-nums">
                            {item.count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#059669] rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200/80 p-5 space-y-3">
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Bookings by Area
                </h3>
                <div className="space-y-2.5">
                  {(analytics?.breakdowns.byArea || []).map((item) => {
                    const pct = summary?.totalBookings
                      ? Math.round((item.count / summary.totalBookings) * 100)
                      : 0;
                    return (
                      <div key={item.name} className="space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span className="font-medium text-slate-700 truncate pr-2">
                            {item.name}
                          </span>
                          <span className="font-mono text-slate-500 tabular-nums shrink-0">
                            {item.count}
                          </span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-teal-600 rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white rounded-xl border border-slate-200/80 p-5 space-y-3">
              <h2 className="font-display text-sm font-bold text-slate-900">
                Quick Actions
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('verification')}
                className="w-full py-2.5 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] text-sm font-semibold text-white cursor-pointer"
              >
                Review Pending Providers ({summary?.pendingProviders ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('bookings')}
                className="w-full py-2.5 px-4 rounded-lg border border-slate-200 hover:bg-slate-50 text-sm font-semibold text-slate-700 cursor-pointer"
              >
                Filter All Bookings
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="w-full py-2.5 px-4 rounded-lg border border-slate-200 hover:bg-slate-50 text-sm font-semibold text-slate-700 cursor-pointer"
              >
                Export CSV Report
              </button>
            </div>

            <div className="bg-white rounded-xl border border-slate-200/80 p-5 space-y-3">
              <h2 className="font-display text-sm font-bold text-slate-900">
                Bookings by Status
              </h2>
              <div className="divide-y divide-slate-100">
                {(analytics?.breakdowns.byStatus || []).map((st) => (
                  <div
                    key={st.name}
                    className="py-2.5 flex items-center justify-between text-xs"
                  >
                    <span className="font-medium text-slate-700">{st.name}</span>
                    <span className="font-mono font-bold text-slate-900 tabular-nums">
                      {st.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'bookings' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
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
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    statusFilter === st
                      ? 'bg-[#059669] text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
              >
                {SERVICE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c === 'All' ? 'All Categories' : c}
                  </option>
                ))}
              </select>
              <select
                value={areaFilter}
                onChange={(e) => setAreaFilter(e.target.value)}
                className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
              >
                {allAreas.map((a) => (
                  <option key={a} value={a}>
                    {a === 'All' ? 'All Areas' : a}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-8 bg-white rounded-xl border border-slate-200/80 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      <th className="py-3 px-4">Service &amp; Tracking</th>
                      <th className="py-3 px-4">Customer</th>
                      <th className="py-3 px-4">Provider</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {(analytics?.bookings || []).map((b) => {
                      const active = b._id === selectedBooking?._id;
                      return (
                        <tr
                          key={b._id}
                          onClick={() => setSelectedBookingId(b._id)}
                          className={`cursor-pointer ${
                            active ? 'bg-emerald-50/50' : 'hover:bg-slate-50/80'
                          }`}
                        >
                          <td className="py-3.5 px-4">
                            <p className="font-semibold text-slate-900">{b.serviceTitle}</p>
                            <p className="font-mono text-xs text-slate-500">
                              {b.trackingNumber} · {b.area}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-700">
                            {b.customer?.name}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-700">
                            {b.provider?.businessName || 'Unassigned'}
                          </td>
                          <td className="py-3.5 px-4">
                            <BookingStatusTag status={b.status} />
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono text-xs font-semibold tabular-nums">
                            {formatPKR(b.amount)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="xl:col-span-4 bg-white rounded-xl border border-slate-200/80 p-6">
              {selectedBooking ? (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-xs font-semibold text-emerald-700">
                        {selectedBooking.trackingNumber}
                      </p>
                      <h3 className="font-display text-lg font-bold text-slate-900">
                        {selectedBooking.serviceTitle}
                      </h3>
                    </div>
                    <BookingStatusTag status={selectedBooking.status} />
                  </div>

                  <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-4 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Customer</span>
                      <span className="font-medium text-slate-900">
                        {selectedBooking.customer?.name}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Provider</span>
                      <span className="font-medium text-slate-900">
                        {selectedBooking.provider?.businessName || 'Unassigned'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Area</span>
                      <span className="text-slate-800">{selectedBooking.area}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Payment</span>
                      <span className="font-semibold text-slate-900">
                        {selectedBooking.paymentStatus} · {formatPKR(selectedBooking.amount)}
                      </span>
                    </div>
                  </div>

                  <BookingChatPanel booking={selectedBooking} currentUser={user} />

                  <div className="pt-2 border-t border-slate-100">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                      Immutable Audit Log
                    </h4>
                    <ol className="space-y-2.5">
                      {(selectedBooking.statusHistory || []).map((h, i) => (
                        <li key={i} className="text-xs">
                          <div className="flex justify-between">
                            <span className="font-semibold text-slate-900">{h.status}</span>
                            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                              {formatDateTime(h.timestamp)}
                            </span>
                          </div>
                          <p className="text-slate-600">{h.note}</p>
                        </li>
                      ))}
                    </ol>
                  </div>
                </div>
              ) : (
                <div className="py-10 text-center text-xs text-slate-500">
                  Select a booking to inspect its details and audit trail.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'verification' && (
        <div className="space-y-4">
          <div className="flex items-center gap-1.5 flex-wrap">
            {['All', 'Pending', 'Verified', 'Rejected'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setProvStatusFilter(st)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  provStatusFilter === st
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
                  Verification Queue
                </h2>
                <span className="text-xs text-slate-500 tabular-nums">
                  {providers.length} provider{providers.length === 1 ? '' : 's'}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      <th className="py-3 px-4">Provider &amp; Area</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Docs</th>
                      <th className="py-3 px-4">Rating</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {providers.map((prov) => {
                      const active = prov._id === selectedProvider?._id;
                      const applicant =
                        typeof prov.user === 'object' ? prov.user : null;
                      return (
                        <tr
                          key={prov._id}
                          onClick={() => setSelectedProviderId(prov._id)}
                          className={`cursor-pointer ${
                            active ? 'bg-emerald-50/50' : 'hover:bg-slate-50/80'
                          }`}
                        >
                          <td className="py-3.5 px-4">
                            <p className="font-semibold text-slate-900">
                              {prov.businessName}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {applicant?.name} · {prov.area}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-600">
                            {prov.category}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-slate-700 tabular-nums">
                            {prov.documents?.length || 0} file(s)
                          </td>
                          <td className="py-3.5 px-4 text-xs tabular-nums">
                            <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                              {prov.ratingAvg || '—'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <VerificationTag status={prov.verificationStatus} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="xl:col-span-4 bg-white rounded-xl border border-slate-200/80 p-6">
              {selectedProvider ? (
                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-lg font-bold text-slate-900">
                        {selectedProvider.businessName}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {typeof selectedProvider.user === 'object'
                          ? `${selectedProvider.user.name} · ${selectedProvider.category}`
                          : selectedProvider.category}
                      </p>
                    </div>
                    <VerificationTag status={selectedProvider.verificationStatus} />
                  </div>

                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Uploaded KYC Documents
                    </p>
                    {(selectedProvider.documents || []).length === 0 ? (
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-500">
                        No documents attached by applicant yet.
                      </div>
                    ) : (
                      selectedProvider.documents.map((doc) => (
                        <a
                          key={doc._id}
                          href={doc.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                              <FileText className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 truncate">
                                {doc.originalName}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                Click to inspect submitted file
                              </p>
                            </div>
                          </div>
                          <ExternalLink className="w-4 h-4 text-slate-400 shrink-0 ml-2" />
                        </a>
                      ))
                    )}
                  </div>

                  <div className="text-xs text-slate-600 space-y-1.5 bg-slate-50 rounded-xl p-3.5 border border-slate-200/70">
                    <p>
                      <span className="font-semibold text-slate-800">Area:</span>{' '}
                      {selectedProvider.area}
                    </p>
                    <p>
                      <span className="font-semibold text-slate-800">Rate:</span>{' '}
                      <span className="font-mono">
                        {formatPKR(selectedProvider.hourlyRate)}/visit
                      </span>
                    </p>
                    <p className="leading-relaxed">{selectedProvider.bio}</p>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                      Admin Verification Notes
                    </label>
                    <textarea
                      rows={3}
                      value={reviewNotes}
                      onChange={(e) => setReviewNotes(e.target.value)}
                      placeholder="Add CNIC / certificate verification notes..."
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                    />
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleReviewProvider(selectedProvider._id, 'Verified')
                      }
                      className="w-full py-2.5 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-sm font-semibold text-white flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Approve &amp; Grant Verified Badge</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleReviewProvider(selectedProvider._id, 'Rejected')
                      }
                      className="w-full py-2.5 px-4 rounded-lg border border-slate-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-sm font-semibold text-slate-700 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Reject Application</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="py-12 text-center text-xs text-slate-500">
                  Select a provider application to inspect KYC documents and approve or reject.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
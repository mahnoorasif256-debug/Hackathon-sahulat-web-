import { BookingChatPanel } from '../components/BookingChatPanel.jsx';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Briefcase,
  FileCheck2,
  CalendarDays,
  Star,
  ShieldCheck,
  Upload,
  Plus,
  Trash2,
  FileText,
  ArrowRight,
} from 'lucide-react';
import api, { extractApiError } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  formatDateTime,
  formatPKR,
  SERVICE_CATEGORIES,
  TIME_SLOTS,
} from '../utils/formatters.js';
import { DashboardShell } from '../components/DashboardShell.jsx';
import { BookingStatusTag, VerificationTag } from '../components/StatusBadge.jsx';

const NEXT_STATUS_MAP = {
  Requested: { next: 'Accepted', label: 'Accept Job' },
  Accepted: { next: 'On the way', label: 'Mark On the way' },
  'On the way': { next: 'In Progress', label: 'Start Work (In Progress)' },
  'In Progress': { next: 'Completed', label: 'Mark Completed' },
};

export function ProviderPortal() {
  const { user, latestSocketTick, setProviderProfile } = useAuth();
  const [activeTab, setActiveTab] = useState('jobs');
  const [profile, setProfile] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [queueHint, setQueueHint] = useState(null);

  const [businessName, setBusinessName] = useState('');
  const [category, setCategory] = useState('Home Maintenance');
  const [area, setArea] = useState('DHA Phase 5, Lahore');
  const [hourlyRate, setHourlyRate] = useState('2000');
  const [experienceYears, setExperienceYears] = useState('3');
  const [bio, setBio] = useState('');
  const [files, setFiles] = useState(null);

  const [slotDate, setSlotDate] = useState(
    new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );
  const [slotWindow, setSlotWindow] = useState(TIME_SLOTS[0]);
  const formInitializedRef = useRef(false);

  const loadData = useCallback(async () => {
    try {
      const [profRes, bookRes] = await Promise.all([
        api.get('/providers/me'),
        api.get('/bookings', { params: { status: statusFilter, search } }),
      ]);
      const prof = profRes.data.profile;
      setProfile(prof);
      setProviderProfile(prof);
      if (!formInitializedRef.current && prof) {
        setBusinessName(prof.businessName || '');
        setCategory(prof.category || 'Home Maintenance');
        setArea(prof.area || 'DHA Phase 5, Lahore');
        setHourlyRate(String(prof.hourlyRate || 2000));
        setExperienceYears(String(prof.experienceYears || 2));
        setBio(prof.bio || '');
        formInitializedRef.current = true;
      }

      const list = bookRes.data.bookings || [];
      setBookings(list);
      setQueueHint(bookRes.data.queueHint || null);
      setSelectedId((prev) =>
        list.some((b) => b._id === prev) ? prev : list[0]?._id || ''
      );
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, setProviderProfile]);

  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 8000);
    return () => clearInterval(timer);
  }, [loadData, latestSocketTick]);

  const selectedBooking = useMemo(
    () => bookings.find((b) => b._id === selectedId) || null,
    [bookings, selectedId]
  );

  const handleAdvanceStatus = async (booking, nextStatus) => {
    setFeedback(null);
    setBusy(true);
    try {
      const res = await api.patch(`/bookings/${booking._id}/status`, {
        status: nextStatus,
        note: statusNote.trim() || undefined,
      });
      setStatusNote('');
      setFeedback({ type: 'ok', text: res.data.message });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'err', text: extractApiError(err, 'Status update failed.') });
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitDocs = async (e) => {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    try {
      const formData = new FormData();
      formData.append('businessName', businessName);
      formData.append('category', category);
      formData.append('area', area);
      formData.append('city', area.includes(',') ? area.split(',')[1].trim() : 'Lahore');
      formData.append('hourlyRate', hourlyRate);
      formData.append('experienceYears', experienceYears);
      formData.append('bio', bio);
      if (files) {
        Array.from(files).forEach((f) => formData.append('documents', f));
      }

      const res = await api.post('/providers/apply', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setFiles(null);
      setFeedback({ type: 'ok', text: res.data.message });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'err', text: extractApiError(err, 'Application upload failed.') });
    } finally {
      setBusy(false);
    }
  };

  const handleAddSlot = async (e) => {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    try {
      const res = await api.post('/providers/availability', {
        date: slotDate,
        slot: slotWindow,
      });
      setFeedback({ type: 'ok', text: res.data.message });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'err', text: extractApiError(err, 'Could not add slot.') });
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveSlot = async (slotId) => {
    setFeedback(null);
    setBusy(true);
    try {
      const res = await api.delete(`/providers/availability/${slotId}`);
      setFeedback({ type: 'ok', text: res.data.message });
      await loadData();
    } catch (err) {
      setFeedback({ type: 'err', text: extractApiError(err, 'Could not remove slot.') });
    } finally {
      setBusy(false);
    }
  };

  const navItems = [
    { id: 'jobs', label: 'Job Queue', icon: Briefcase, badge: bookings.length },
    { id: 'verification', label: 'Verification & Docs', icon: FileCheck2 },
    { id: 'calendar', label: 'Availability Slots', icon: CalendarDays },
  ];

  return (
    <DashboardShell
      title={
        activeTab === 'verification'
          ? 'Verification & KYC Documents'
          : activeTab === 'calendar'
          ? 'Availability Calendar'
          : 'Provider Job Queue'
      }
      subtitle="Respond to live job alerts, manage visit schedules, and maintain your Verified credential."
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search job tracking ID or area..."
      sidebarFooterCard={
        profile ? (
          <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-3.5 space-y-1.5">
            <p className="text-[11px] font-medium text-slate-500">Verification State</p>
            <VerificationTag status={profile.verificationStatus} />
          </div>
        ) : null
      }
    >
      {profile && profile.verificationStatus !== 'Verified' && (
        <div className="mb-5 p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-amber-900">
            <span className="font-semibold">
              Account status: {profile.verificationStatus}.
            </span>{' '}
            Upload your CNIC or trade license under Verification &amp; Docs so an Admin can approve your Verified badge and unlock job acceptance.
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('verification')}
            className="px-3.5 py-1.5 rounded-lg bg-amber-900 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            Upload Documents
          </button>
        </div>
      )}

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
            label: 'Active / Open Jobs',
            value: bookings.length,
            sub: `${profile?.category || 'General'} queue`,
            icon: Briefcase,
          },
          {
            label: 'Completed Jobs',
            value: profile?.completedJobsCount || 0,
            sub: 'Lifetime finished visits',
            icon: ShieldCheck,
          },
          {
            label: 'Average Rating',
            value: profile?.ratingAvg ? `${profile.ratingAvg} / 5` : 'New',
            sub: `${profile?.ratingCount || 0} customer reviews`,
            icon: Star,
          },
          {
            label: 'Calendar Windows',
            value: (profile?.availabilitySlots || []).filter((s) => !s.isBooked).length,
            sub: 'Open slots available',
            icon: CalendarDays,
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

      {activeTab === 'jobs' && (
        <div className="space-y-4">
          <div className="flex items-center gap-1.5 flex-wrap">
            {['All', 'Requested', 'Accepted', 'On the way', 'In Progress', 'Completed'].map(
              (st) => (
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
              )
            )}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-8 bg-white rounded-xl border border-slate-200/80 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-slate-900">
                  Assigned &amp; Open Area Jobs
                </h2>
                <span className="text-xs text-slate-500 tabular-nums">
                  {bookings.length} jobs
                </span>
              </div>

              {loading ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  Loading job queue...
                </div>
              ) : bookings.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500 space-y-2">
                  <p>
                    No jobs currently in this queue for{' '}
                    <span className="font-semibold text-slate-700">
                      {profile?.category || 'your category'}
                    </span>
                    .
                  </p>
                  <p>
                    Jobs appear here when a customer books {profile?.category || 'this category'} with{' '}
                    <span className="font-semibold text-slate-700">Auto-assign</span> or selects{' '}
                    <span className="font-semibold text-slate-700">
                      {profile?.businessName || 'your profile'}
                    </span>
                    .
                  </p>
                  {queueHint?.otherOpenByCategory?.length > 0 && (
                    <p className="text-amber-700 font-medium pt-1">
                      Open unassigned bookings currently exist in:{' '}
                      {queueHint.otherOpenByCategory
                        .map((item) => `${item.category} (${item.count})`)
                        .join(', ')}
                      . Change your Service Category under Verification &amp; Docs if you cover that service.
                    </p>
                  )}
                  {queueHint?.assignedElsewhereInCategory > 0 && (
                    <p className="text-amber-700 font-medium pt-1">
                      {queueHint.assignedElsewhereInCategory} booking(s) in {profile?.category} were assigned directly to another specific provider instead of Auto-assign.
                    </p>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        <th className="py-3 px-4">Job &amp; Tracking</th>
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Fee</th>
                        <th className="py-3 px-4">Window</th>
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
                              <p className="font-semibold text-slate-900">
                                {b.serviceTitle}
                              </p>
                              <p className="font-mono text-xs text-slate-500 mt-0.5">
                                {b.trackingNumber} · {b.area}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 text-xs text-slate-700">
                              <p className="font-medium text-slate-900">
                                {b.customer?.name}
                              </p>
                              <p className="text-slate-500">{b.customer?.phone}</p>
                            </td>
                            <td className="py-3.5 px-4">
                              <BookingStatusTag status={b.status} />
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                              {formatPKR(b.amount)}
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
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-xs font-semibold text-emerald-700">
                        {selectedBooking.trackingNumber}
                      </p>
                      <h3 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                        {selectedBooking.serviceTitle}
                      </h3>
                    </div>
                    <BookingStatusTag status={selectedBooking.status} />
                  </div>

                  <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-4 space-y-2 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Customer</span>
                      <span className="font-medium text-slate-900">
                        {selectedBooking.customer?.name}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Phone</span>
                      <span className="font-mono text-slate-800">
                        {selectedBooking.customer?.phone}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Address</span>
                      <span className="text-slate-800 text-right">
                        {selectedBooking.address}
                      </span>
                    </div>
                    {selectedBooking.notes && (
                      <div className="pt-2 border-t border-slate-200">
                        <span className="text-slate-500 block mb-0.5">Customer Notes</span>
                        <span className="text-slate-800">{selectedBooking.notes}</span>
                      </div>
                    )}
                  </div>

                  {NEXT_STATUS_MAP[selectedBooking.status] && (
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        value={statusNote}
                        onChange={(e) => setStatusNote(e.target.value)}
                        placeholder="Optional status update note..."
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleAdvanceStatus(
                            selectedBooking,
                            NEXT_STATUS_MAP[selectedBooking.status].next
                          )
                        }
                        className="w-full py-2.5 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-sm font-semibold text-white flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <span>{NEXT_STATUS_MAP[selectedBooking.status].label}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-100">
                  <BookingChatPanel booking={selectedBooking} currentUser={user} />
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                      Immutable Status History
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
                  Select a job from the queue to view customer details and advance status.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'verification' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSubmitDocs}
            className="lg:col-span-7 bg-white rounded-xl border border-slate-200/80 p-6 space-y-4"
          >
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Provider KYC &amp; Document Submission
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Upload CNIC, PMDC/TEVTA certificate, or business proof (PDF, PNG, JPG up to 5MB).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Business / Practice Name
                </label>
                <input
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Service Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                >
                  {SERVICE_CATEGORIES.filter((c) => c !== 'All').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Primary Area
                </label>
                <input
                  type="text"
                  required
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Visit Rate (PKR)
                </label>
                <input
                  type="number"
                  min={200}
                  value={hourlyRate}
                  onChange={(e) => setHourlyRate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Experience (Years)
                </label>
                <input
                  type="number"
                  min={0}
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Professional Bio
              </label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Verification Documents (Multer + Cloudinary)
              </label>
              <label className="flex flex-col items-center justify-center p-5 border-2 border-dashed border-slate-200 hover:border-emerald-500 rounded-xl cursor-pointer bg-slate-50/50">
                <Upload className="w-5 h-5 text-emerald-600 mb-1.5" />
                <span className="text-xs font-semibold text-slate-700">
                  {files && files.length > 0
                    ? `${files.length} file(s) selected for upload`
                    : 'Click to attach CNIC / License PDF or Image'}
                </span>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  onChange={(e) => setFiles(e.target.files)}
                  className="hidden"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-sm font-semibold text-white cursor-pointer"
            >
              {busy ? 'Uploading...' : 'Submit for Admin Verification'}
            </button>
          </form>

          <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200/80 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">
                Submitted Documents
              </h3>
              {profile && <VerificationTag status={profile.verificationStatus} />}
            </div>

            {profile?.adminNotes && (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                <span className="font-semibold">Admin Review Note:</span>{' '}
                {profile.adminNotes}
              </div>
            )}

            <div className="space-y-2.5">
              {(profile?.documents || []).length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  No documents uploaded yet.
                </p>
              ) : (
                profile?.documents.map((doc) => (
                  <a
                    key={doc._id}
                    href={doc.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between p-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="font-medium text-slate-900 truncate">
                        {doc.originalName}
                      </span>
                    </span>
                    <span className="text-emerald-700 font-semibold shrink-0 ml-2">
                      Open
                    </span>
                  </a>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'calendar' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddSlot}
            className="lg:col-span-4 bg-white rounded-xl border border-slate-200/80 p-6 space-y-4"
          >
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Publish Availability Window
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Customers cannot double-book slots once reserved.
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Date
              </label>
              <input
                type="date"
                min={new Date().toISOString().slice(0, 10)}
                value={slotDate}
                onChange={(e) => setSlotDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                2-Hour Window
              </label>
              <select
                value={slotWindow}
                onChange={(e) => setSlotWindow(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              >
                {TIME_SLOTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] text-sm font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Slot</span>
            </button>
          </form>

          <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200/80 p-6">
            <h3 className="font-display text-base font-bold text-slate-900 mb-4">
              Your Schedule Slots
            </h3>
            {(profile?.availabilitySlots || []).length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                No availability slots added yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {profile?.availabilitySlots.map((slot) => (
                  <div
                    key={slot._id}
                    className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                        {slot.date} · {slot.slot}
                      </p>
                      <p
                        className={`text-[11px] font-medium mt-0.5 ${
                          slot.isBooked ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                      >
                        {slot.isBooked ? 'Reserved by Booking' : 'Open for Booking'}
                      </p>
                    </div>
                    {!slot.isBooked && (
                      <button
                        type="button"
                        onClick={() => handleRemoveSlot(slot._id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        aria-label="Remove slot"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { X, ShieldCheck, Star, Calendar, Clock } from 'lucide-react';
import api, { extractApiError } from '../services/api.js';
import { formatPKR, TIME_SLOTS } from '../utils/formatters.js';

export function BookingWizardModal({
  isOpen,
  onClose,
  initialServiceId,
  onCreated,
}) {
  const [services, setServices] = useState([]);
  const [areas, setAreas] = useState([]);
  const [providers, setProviders] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');

  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    getValues,
    formState: { errors },
  } = useForm({
    defaultValues: {
      serviceId: initialServiceId || '',
      providerId: '',
      area: 'DHA Phase 5, Lahore',
      address: '',
      scheduledDate: tomorrow,
      scheduledSlot: TIME_SLOTS[0],
      notes: '',
    },
  });

  const selectedServiceId = watch('serviceId');
  const selectedService = services.find((s) => s._id === selectedServiceId);

  useEffect(() => {
    setValue('providerId', '');
  }, [selectedServiceId, setValue]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    (async () => {
      try {
        const [svcRes, provRes] = await Promise.all([
          api.get('/services'),
          api.get('/services/providers'),
        ]);
        if (!active) return;
        const loadedServices = svcRes.data.services || [];
        setServices(loadedServices);
        setAreas(svcRes.data.areas || []);
        setProviders(provRes.data.providers || []);

        if (initialServiceId) {
          setValue('serviceId', initialServiceId);
        } else if (loadedServices.length > 0 && !getValues('serviceId')) {
          setValue('serviceId', loadedServices[0]._id);
        }
      } catch (err) {
        if (active) {
          setServerError(extractApiError(err, 'Could not load services.'));
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [isOpen, initialServiceId, setValue, getValues]);

  if (!isOpen) return null;

  const matchingProviders = selectedService
    ? providers.filter((p) => p.category === selectedService.category)
    : providers;

  const onSubmit = async (values) => {
    setServerError('');
    setSubmitting(true);
    try {
      await api.post('/bookings', {
        ...values,
        providerId: values.providerId || undefined,
        city: values.area.includes(',') ? values.area.split(',')[1].trim() : 'Lahore',
      });
      onCreated();
      onClose();
    } catch (err) {
      setServerError(extractApiError(err, 'Failed to create booking.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              New Service Booking
            </h2>
            <p className="text-xs text-slate-500">
              Receive an instant SH-2026 tracking ID and real-time progress updates.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
          {serverError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
              {serverError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Select Service
            </label>
            <select
              {...register('serviceId', { required: 'Please choose a service' })}
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            >
              {services.map((svc) => (
                <option key={svc._id} value={svc._id}>
                  {svc.title} — {formatPKR(svc.basePrice)}
                </option>
              ))}
            </select>
            {errors.serviceId && (
              <p className="text-xs text-rose-600 mt-1">{errors.serviceId.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                City &amp; Area
              </label>
              <select
                {...register('area', { required: 'Area is required' })}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              >
                {areas.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Preferred Verified Provider
              </label>
              <select
                {...register('providerId')}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              >
                <option value="">Auto-assign Verified Area Partner</option>
                {matchingProviders.map((prov) => (
                  <option key={prov._id} value={prov._id}>
                    {prov.businessName} · {prov.area} (Verified · {prov.ratingAvg || 'New'}★)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {matchingProviders.length > 0 ? (
            <div className="bg-emerald-50/60 border border-emerald-200/70 rounded-xl p-3 flex items-center justify-between text-xs text-emerald-900">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>{matchingProviders.length} Sahulat Verified partner(s) available</span>
              </span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-emerald-700">
                <Star className="w-3.5 h-3.5 fill-emerald-600 text-emerald-600" />
                <span>4.8+ avg</span>
              </span>
            </div>
          ) : (
            <div className="bg-amber-50 border border-amber-200/80 rounded-xl p-3 text-xs text-amber-900">
              No verified provider is listed in this category yet — select Auto-assign to broadcast to partners once approved.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>Scheduled Date</span>
                </span>
              </label>
              <input
                type="date"
                min={new Date().toISOString().slice(0, 10)}
                {...register('scheduledDate', { required: 'Date is required' })}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  <span>Visit Window</span>
                </span>
              </label>
              <select
                {...register('scheduledSlot', { required: 'Time slot is required' })}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              >
                {TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Complete House / Apartment Address
            </label>
            <input
              type="text"
              placeholder="House 14-A, Street 6, Sector K..."
              {...register('address', {
                required: 'Street address is required',
                minLength: { value: 5, message: 'Enter complete address' },
              })}
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
            {errors.address && (
              <p className="text-xs text-rose-600 mt-1">{errors.address.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Job Instructions (Optional)
            </label>
            <textarea
              rows={2}
              placeholder="Describe the issue, gate instructions, or preferred equipment..."
              {...register('notes')}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
          </div>

          {selectedService && (
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/80 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">Locked Base Rate</p>
                <p className="text-sm font-semibold text-slate-900">
                  {selectedService.title}
                </p>
              </div>
              <p className="font-mono text-lg font-bold text-emerald-700 tabular-nums">
                {formatPKR(selectedService.basePrice)}
              </p>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-sm font-semibold text-white cursor-pointer"
            >
              {submitting ? 'Confirming...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
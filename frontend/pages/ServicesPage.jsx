import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search, ShieldCheck, Star, MapPin, Clock, CheckCircle2 } from 'lucide-react';
import api from '../services/api.js';
import { formatPKR, SERVICE_CATEGORIES } from '../utils/formatters.js';
import { PublicNavbar } from '../components/PublicNavbar.jsx';
import { BookingWizardModal } from '../components/BookingWizardModal.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export function ServicesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialBookId = searchParams.get('book') || '';

  const [services, setServices] = useState([]);
  const [providers, setProviders] = useState([]);
  const [areas, setAreas] = useState([]);
  const [category, setCategory] = useState('All');
  const [area, setArea] = useState('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [bookingServiceId, setBookingServiceId] = useState(initialBookId);
  const [wizardOpen, setWizardOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const loadCatalog = async (showSpinner = false) => {
      if (showSpinner) setLoading(true);
      try {
        const [svcRes, provRes] = await Promise.all([
          api.get('/services', { params: { category, area, search } }),
          api.get('/services/providers', { params: { category, area } }),
        ]);
        if (!active) return;
        setServices(svcRes.data.services || []);
        setAreas(svcRes.data.areas || []);
        setProviders(provRes.data.providers || []);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadCatalog(true);
    const timer = setInterval(() => loadCatalog(false), 5000);
    const onFocus = () => loadCatalog(false);
    window.addEventListener('focus', onFocus);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [category, area, search]);

  useEffect(() => {
    if (initialBookId && user?.role === 'Customer') {
      setBookingServiceId(initialBookId);
      setWizardOpen(true);
    }
  }, [initialBookId, user]);

  const handleBookClick = (svcId) => {
    if (!user) {
      navigate('/login?next=/services');
      return;
    }
    if (user.role !== 'Customer') {
      navigate(user.role === 'Admin' ? '/admin' : '/provider');
      return;
    }
    setBookingServiceId(svcId);
    setWizardOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <PublicNavbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold text-slate-900">
              Sahulat Service Catalog
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Filter verified household, healthcare, and maintenance services across Pakistan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search AC, doctor, electrical..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>

            <select
              value={area}
              onChange={(e) => setArea(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            >
              <option value="All">All Areas</option>
              {areas.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {SERVICE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-[#059669] text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-80 bg-white rounded-xl border border-slate-200 animate-pulse"
              />
            ))}
          </div>
        ) : services.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
            <p className="text-base font-semibold text-slate-900">
              No matching services found
            </p>
            <p className="text-sm text-slate-500 mt-1">
              Try clearing your area or category filter to browse all Sahulat offerings.
            </p>
            <button
              type="button"
              onClick={() => {
                setCategory('All');
                setArea('All');
                setSearch('');
              }}
              className="mt-4 px-4 py-2 rounded-lg bg-[#059669] text-white text-xs font-semibold cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {services.map((svc) => (
              <div
                key={svc._id}
                className="bg-white rounded-xl border border-slate-200/80 overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                  {svc.imageUrl ? (
                    <img
                      src={svc.imageUrl}
                      alt={svc.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : null}
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>{svc.category}</span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="w-3.5 h-3.5" />
                        {svc.durationMinutes} min
                      </span>
                    </div>
                    <h2 className="font-display text-lg font-bold text-slate-900">
                      {svc.title}
                    </h2>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {svc.description}
                    </p>
                    {svc.highlights && svc.highlights.length > 0 && (
                      <ul className="pt-2 space-y-1">
                        {svc.highlights.map((h) => (
                          <li
                            key={h}
                            className="flex items-center gap-1.5 text-xs text-slate-600"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>{h}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] text-slate-400">Starting Rate</p>
                      <p className="font-mono text-base font-bold text-slate-900 tabular-nums">
                        {formatPKR(svc.basePrice)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleBookClick(svc._id)}
                      className="px-4 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                    >
                      Book Service
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <section className="pt-6 space-y-4">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Verified Providers Ready in Your Area
            </h2>
            <p className="text-sm text-slate-500">
              Background-checked professionals displaying the Sahulat Verified credential.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {providers.map((prov) => (
              <div
                key={prov._id}
                className="bg-white rounded-xl border border-slate-200/80 p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900">
                      {prov.businessName}
                    </h3>
                    <p className="text-[11px] font-medium text-emerald-700 mt-0.5">
                      {prov.category}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      <span>{prov.area}</span>
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Verified</span>
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{prov.bio}</p>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs tabular-nums">
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    <span>{prov.ratingAvg || '5.0'}</span>
                    <span className="text-slate-400 font-normal">
                      ({prov.ratingCount || 0} reviews)
                    </span>
                  </span>
                  <span className="font-mono font-semibold text-emerald-700">
                    {formatPKR(prov.hourlyRate)}/visit
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <BookingWizardModal
        isOpen={wizardOpen}
        onClose={() => setWizardOpen(false)}
        initialServiceId={bookingServiceId}
        onCreated={() => navigate('/customer')}
      />
    </div>
  );
}
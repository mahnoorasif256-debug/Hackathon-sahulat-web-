import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ShieldCheck,
  Search,
  Star,
  MapPin,
  Clock,
  Wallet,
} from 'lucide-react';
import api from '../services/api.js';
import { formatPKR } from '../utils/formatters.js';
import { PublicNavbar } from '../components/PublicNavbar.jsx';
import { SahulatLogo } from '../components/SahulatLogo.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useGsapStagger } from '../hooks/useGsapReveal.js';

export function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const [services, setServices] = useState([]);
  const [providers, setProviders] = useState([]);
  const [trackingQuery, setTrackingQuery] = useState('');

  useGsapStagger(containerRef, '.gsap-card', [services.length]);

  useEffect(() => {
    const loadHomeData = async () => {
      try {
        const [svcRes, provRes] = await Promise.all([
          api.get('/services'),
          api.get('/services/providers'),
        ]);
        setServices((svcRes.data.services || []).slice(0, 4));
        setProviders((provRes.data.providers || []).slice(0, 6));
      } catch {
        // Handled cleanly in UI
      }
    };
    loadHomeData();
    window.addEventListener('focus', loadHomeData);
    return () => window.removeEventListener('focus', loadHomeData);
  }, []);

  const handleTrackSubmit = (e) => {
    e.preventDefault();
    if (!trackingQuery.trim()) return;
    navigate(`/track/${trackingQuery.trim().toUpperCase()}`);
  };

  return (
    <div ref={containerRef} className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      <PublicNavbar />

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Lahore · Karachi · Islamabad · Rawalpindi
            </p>
            <h1
              className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.12]"
              style={{ textWrap: 'balance' }}
            >
              Trusted home, health, and everyday services across Pakistan.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              Book CNIC-verified electricians, HVAC specialists, home physicians, and deep-cleaning teams with upfront PKR pricing, live order tracking, and Sahulat Wallet checkout.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/services"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#059669] hover:bg-[#047857] text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0"
              >
                <span>Explore Services</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to={
                  user
                    ? user.role === 'Admin'
                      ? '/admin'
                      : user.role === 'Provider'
                      ? '/provider'
                      : '/customer'
                    : '/signup'
                }
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-sm font-semibold text-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                <span>{user ? 'Go to Dashboard' : 'Create Free Account'}</span>
              </Link>
            </div>

            <form
              onSubmit={handleTrackSubmit}
              className="pt-2 flex flex-col sm:flex-row gap-2 max-w-md"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={trackingQuery}
                  onChange={(e) => setTrackingQuery(e.target.value)}
                  placeholder="Track ID (e.g. SH-2026-0001)"
                  className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 font-mono"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-sm font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                Track Order
              </button>
            </form>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[320px] rounded-2xl overflow-hidden border border-slate-200/80 bg-emerald-50 relative">
              <img
                src="/frontend/assets/images/hero_sahulat_home_1796539243429.jpg"
                alt="Sahulat verified technician servicing a residential inverter AC in Lahore"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-slate-950/80 via-slate-950/40 to-transparent text-white">
                <p className="text-xs font-medium text-emerald-300">
                  Live Dispatch · Verified Professionals
                </p>
                <p className="text-sm font-semibold mt-0.5">
                  Every booking generates an immutable SH-2026 audit timeline from request to completion.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-10">
          {[
            {
              label: 'Verified Pros',
              value: '100% KYC',
              note: 'CNIC & skill certificate checked',
              icon: ShieldCheck,
            },
            {
              label: 'Live Tracking',
              value: 'SH-2026',
              note: 'Real-time Socket.IO status alerts',
              icon: Clock,
            },
            {
              label: 'Sahulat Wallet',
              value: 'Idempotent',
              note: 'Protected against duplicate charges',
              icon: Wallet,
            },
            {
              label: 'City Coverage',
              value: '7+ Hubs',
              note: 'Lahore, Karachi, Islamabad & Rwp',
              icon: MapPin,
            },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div
                key={stat.label}
                className="gsap-card bg-white rounded-xl border border-slate-200/80 p-5 flex items-start justify-between gap-4"
              >
                <div>
                  <p className="text-xs font-medium text-slate-500">{stat.label}</p>
                  <p className="font-display text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                    {stat.value}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">{stat.note}</p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              Everyday Household &amp; Health Services
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Transparent upfront rates in PKR with verified area coverage.
            </p>
          </div>
          <Link
            to="/services"
            className="text-sm font-semibold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <span>View all services</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {services.map((svc) => (
            <div
              key={svc._id}
              className="gsap-card bg-white rounded-xl border border-slate-200/80 overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                {svc.imageUrl ? (
                  <img
                    src={svc.imageUrl}
                    alt={svc.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
                    {svc.category}
                  </div>
                )}
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div>
                  <p className="text-xs text-slate-500">
                    {svc.category} · {svc.durationMinutes} min
                  </p>
                  <h3 className="font-display text-base font-bold text-slate-900 mt-1 leading-snug">
                    {svc.title}
                  </h3>
                  <p className="text-xs text-slate-600 mt-2 line-clamp-2 leading-relaxed">
                    {svc.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                    {formatPKR(svc.basePrice)}
                  </span>
                  <Link
                    to={`/services?book=${svc._id}`}
                    className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    Book Now
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                Sahulat Verified Specialists
              </h2>
              <p className="text-sm text-slate-500 mt-0.5">
                Every provider displays a Verified badge only after Admin document approval.
              </p>
            </div>
            <Link
              to="/signup?role=Provider"
              className="px-4 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0"
            >
              Join as a Provider
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {providers.map((prov) => (
              <div
                key={prov._id}
                className="rounded-xl border border-slate-200/80 p-5 bg-[#F8FAFC]/60 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900">
                      {prov.businessName}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {prov.category} · {prov.area}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold shrink-0">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Verified</span>
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                  {prov.bio}
                </p>
                <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between text-xs text-slate-600 tabular-nums">
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    <span>{prov.ratingAvg || '5.0'}</span>
                    <span className="text-slate-400 font-normal">
                      ({prov.ratingCount || 0})
                    </span>
                  </span>
                  <span>{prov.completedJobsCount} completed jobs</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="mt-auto border-t border-slate-200/80 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 sm:gap-4 text-center">
            <SahulatLogo />
            <span className="hidden sm:inline">·</span>
            <span>Pakistani Everyday Services Marketplace</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
            <Link to="/services" className="hover:text-slate-900">
              Services
            </Link>
            <Link to="/track" className="hover:text-slate-900">
              Track Order
            </Link>
            <Link to="/about" className="hover:text-slate-900">
              Policies &amp; About
            </Link>
            <Link to="/login" className="hover:text-slate-900">
              Portal Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
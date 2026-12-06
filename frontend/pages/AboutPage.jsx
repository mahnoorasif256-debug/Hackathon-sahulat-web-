import React, { useEffect, useState } from 'react';
import { ShieldCheck, MapPin, FileText } from 'lucide-react';
import api from '../services/api.js';
import { PublicNavbar } from '../components/PublicNavbar.jsx';

export function AboutPage() {
  const [policies, setPolicies] = useState([]);
  const [areas, setAreas] = useState([]);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get('/services/policies');
        setPolicies(res.data.policies || []);
        setAreas(res.data.areas || []);
      } catch {
        // ignore
      }
    })();
  }, []);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <PublicNavbar />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-8 space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            About Sahulat
          </p>
          <h1 className="font-display text-3xl font-bold text-slate-900">
            One dependable Pakistani super-app for everyday household &amp; health services.
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Sahulat connects families across Lahore, Karachi, Islamabad, and Rawalpindi with verified technicians, clinicians, cleaners, and tutors. Every booking is backed by role-based security, real-time Socket.IO status alerts, immutable audit trails, and idempotent Sahulat Wallet payments.
          </p>
        </div>

        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900 flex items-center gap-2">
            <FileText className="w-5 h-5 text-emerald-600" />
            <span>Platform Trust &amp; Governance Policies</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {policies.map((p) => (
              <div
                key={p.id}
                className="bg-white rounded-xl border border-slate-200/80 p-6 space-y-2"
              >
                <p className="text-xs font-semibold text-emerald-700">{p.category}</p>
                <h3 className="font-display text-base font-bold text-slate-900">
                  {p.title}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">{p.summary}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
            <MapPin className="w-5 h-5 text-emerald-600" />
            <span>Active Service Neighbourhoods</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {areas.map((a) => (
              <div
                key={a}
                className="px-4 py-3 rounded-lg bg-[#F8FAFC] border border-slate-200/70 text-xs font-medium text-slate-700 flex items-center gap-2"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{a}</span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

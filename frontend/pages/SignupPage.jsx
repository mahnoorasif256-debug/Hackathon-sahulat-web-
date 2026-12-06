import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import {
  Eye,
  EyeOff,
  Home,
  Wrench,
  ShieldCheck,
  Check,
} from 'lucide-react';
import { SahulatLogo } from '../components/SahulatLogo.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import api, { extractApiError } from '../services/api.js';
import { SERVICE_CATEGORIES } from '../utils/formatters.js';

const AREAS = [
  'DHA Phase 5, Lahore',
  'Gulberg III, Lahore',
  'Model Town, Lahore',
  'Clifton Block 4, Karachi',
  'PECHS Block 2, Karachi',
  'F-7 Markaz, Islamabad',
  'Bahria Town Phase 7, Rawalpindi',
];

export function SignupPage() {
  const { registerUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') || 'Customer';

  const [role, setRole] = useState(
    ['Customer', 'Provider', 'Admin'].includes(initialRole) ? initialRole : 'Customer'
  );
  const [showPassword, setShowPassword] = useState(false);
  const [requiresFirstRunClaim, setRequiresFirstRunClaim] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: {
      name: '',
      email: '',
      password: '',
      phone: '+92 300 1234567',
      area: AREAS[0],
      adminInviteCode: '',
      businessName: '',
      category: 'Home Maintenance',
    },
  });

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get('/auth/admin-bootstrap-status');
        setRequiresFirstRunClaim(Boolean(res.data.requiresFirstRunClaim));
      } catch {
        // ignore
      }
    })();
  }, []);

  const onSubmit = async (values) => {
    setError('');
    setSubmitting(true);
    try {
      const city = values.area.includes(',') ? values.area.split(',')[1].trim() : 'Lahore';
      const created = await registerUser({
        ...values,
        city,
        role,
      });
      if (created.role === 'Admin') {
        navigate('/admin');
      } else if (created.role === 'Provider') {
        navigate('/provider');
      } else {
        navigate('/customer');
      }
    } catch (err) {
      setError(extractApiError(err, 'Could not create account.'));
    } finally {
      setSubmitting(false);
    }
  };

  const roleCards = [
    { id: 'Customer', label: 'Customer', icon: Home },
    { id: 'Provider', label: 'Provider', icon: Wrench },
    { id: 'Admin', label: 'Admin', icon: ShieldCheck },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200/80 p-8 shadow-xs">
        <div className="flex justify-center mb-5">
          <Link to="/" className="focus-visible:outline-none">
            <SahulatLogo />
          </Link>
        </div>

        <div className="text-center mb-6">
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Create your account
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Join Sahulat as a customer, service provider, or admin.
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                placeholder="Zainab Raza"
                {...register('name', {
                  required: 'Full name is required',
                  minLength: { value: 2, message: 'Enter at least 2 characters' },
                })}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
              {errors.name && (
                <p className="text-xs text-rose-600 mt-1">{errors.name.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email address
              </label>
              <input
                type="email"
                placeholder="you@example.com"
                {...register('email', { required: 'Email is required' })}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
              {errors.email && (
                <p className="text-xs text-rose-600 mt-1">{errors.email.message}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Create a password"
                {...register('password', {
                  required: 'Password is required',
                  minLength: { value: 8, message: 'At least 8 characters required' },
                })}
                className="w-full px-3.5 py-2.5 pr-10 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">At least 8 characters</p>
            {errors.password && (
              <p className="text-xs text-rose-600 mt-0.5">{errors.password.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Phone Number
              </label>
              <input
                type="text"
                {...register('phone')}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                City &amp; Neighbourhood
              </label>
              <select
                {...register('area')}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              >
                {AREAS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              I am joining as
            </label>
            <div className="grid grid-cols-3 gap-3">
              {roleCards.map((card) => {
                const Icon = card.icon;
                const active = role === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setRole(card.id)}
                    className={`relative rounded-xl border p-3.5 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      active
                        ? 'border-[#059669] bg-emerald-50/50 text-emerald-700 shadow-xs'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {active && (
                      <span className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-[#059669] text-white flex items-center justify-center shadow-xs">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                    <span className="text-xs font-semibold">{card.label}</span>
                    <Icon
                      className={`w-4 h-4 ${
                        active ? 'text-emerald-600' : 'text-slate-400'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {role === 'Provider' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Business / Specialist Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Lahore HomeCare Pro"
                  {...register('businessName')}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Primary Service Category
                </label>
                <select
                  {...register('category')}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                >
                  {SERVICE_CATEGORIES.filter((c) => c !== 'All').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {role === 'Admin' && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <label className="block text-xs font-semibold text-slate-800">
                {requiresFirstRunClaim
                  ? 'First-Run Admin Setup: Set Your Admin Invite Passcode'
                  : 'Admin Secret Invite Passcode'}
              </label>
              <input
                type="password"
                placeholder={
                  requiresFirstRunClaim
                    ? 'Create 6+ character Admin invite code'
                    : 'Enter server Admin invite code'
                }
                {...register('adminInviteCode', {
                  required: 'Admin invite passcode is required',
                  minLength: { value: 6, message: 'Passcode must be at least 6 characters' },
                })}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
              <p className="text-[11px] text-slate-500 leading-relaxed">
                {requiresFirstRunClaim
                  ? 'No Admin account has been claimed yet. Creating this account establishes the server-hashed Admin invite passcode.'
                  : 'Verified strictly on the backend against the server Admin invite code.'}
              </p>
              {errors.adminInviteCode && (
                <p className="text-xs text-rose-600">{errors.adminInviteCode.message}</p>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-sm font-semibold text-white transition-colors cursor-pointer"
          >
            {submitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="text-center text-xs text-slate-500 mt-6 pt-5 border-t border-slate-100">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-emerald-700 hover:text-emerald-800">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}

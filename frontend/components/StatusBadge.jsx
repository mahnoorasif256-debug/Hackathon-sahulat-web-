import React from 'react';
import {
  CheckCircle2,
  Clock,
  Navigation,
  Wrench,
  XCircle,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { getStatusVisual, getVerificationVisual } from '../utils/formatters.js';

export function BookingStatusTag({ status }) {
  const style = getStatusVisual(status);

  const Icon =
    status === 'Completed'
      ? CheckCircle2
      : status === 'In Progress'
      ? Wrench
      : status === 'On the way'
      ? Navigation
      : status === 'Accepted'
      ? ShieldCheck
      : status === 'Cancelled'
      ? XCircle
      : Clock;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium whitespace-nowrap ${style.bg} ${style.text} ${style.border}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{status}</span>
    </span>
  );
}

export function VerificationTag({ status }) {
  const style = getVerificationVisual(status);
  const Icon =
    status === 'Verified'
      ? ShieldCheck
      : status === 'Rejected'
      ? XCircle
      : AlertCircle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium whitespace-nowrap ${style.bg} ${style.text} ${style.border}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{status}</span>
    </span>
  );
}

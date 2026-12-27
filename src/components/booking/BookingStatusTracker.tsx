import React from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Hammer,
  Navigation,
  Sparkles,
  UserCheck,
  Wrench,
  XCircle,
} from 'lucide-react';
import {
  BookingStatusHistoryEntry,
  SERVICE_BOOKING_STAGES,
  ServiceBookingStatus,
} from '../../types/serviceBooking';
import { cn } from '../../lib/utils';

const STAGE_ICONS = [
  ClipboardCheck,
  CheckCircle2,
  UserCheck,
  Navigation,
  Hammer,
  Wrench,
  Sparkles,
  CreditCard,
];

const FRIENDLY_STAGE_LABEL: Record<string, string> = {
  'Booking Requested': 'Booking Received',
  'Booking Confirmed': 'Booking Confirmed',
  'Worker Assigned': 'Professional Assigned',
  'Worker on the Way': 'Professional On The Way',
  'Work Started': 'Arrived At Location',
  'Work in Progress': 'Service Started',
  'Work Completed': 'Service Completed',
  'Payment Completed': 'Payment Completed',
};

function getFriendlyLabel(stage: string): string {
  return FRIENDLY_STAGE_LABEL[stage] || stage;
}

interface BookingStatusTrackerProps {
  status: ServiceBookingStatus;
  history?: BookingStatusHistoryEntry[];
  compact?: boolean;
}

export function BookingStatusTracker({ status, history = [], compact = false }: BookingStatusTrackerProps) {
  const isCancelled = status === 'Cancelled';
  const currentIdx = isCancelled ? -1 : SERVICE_BOOKING_STAGES.indexOf(status);
  const progressPct = isCancelled
    ? 0
    : Math.max(8, Math.round(((currentIdx + 1) / SERVICE_BOOKING_STAGES.length) * 100));

  if (isCancelled) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50/90 p-3.5 flex items-center gap-3 text-red-800 text-sm">
        <XCircle className="w-5 h-5 shrink-0 text-red-600" />
        <div>
          <p className="font-semibold">Booking Cancelled</p>
          {history.length > 0 && (
            <p className="text-xs text-red-700 mt-0.5">{history[history.length - 1].note}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Progress Bar */}
      <div className="flex items-center justify-between text-xs font-semibold text-[#174D35]">
        <span>
          Step {currentIdx + 1} of {SERVICE_BOOKING_STAGES.length}: {getFriendlyLabel(status)}
        </span>
        <span className="tabular-nums text-[#258653]">{progressPct}%</span>
      </div>
      <div className="h-2 rounded-full bg-[#DDF2E2] overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${progressPct}%` }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="h-full rounded-full bg-gradient-to-r from-[#174D35] via-[#258653] to-[#72B879]"
        />
      </div>

      {/* Responsive Stage Pills / Timeline */}
      {!compact && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
          {SERVICE_BOOKING_STAGES.map((stage, idx) => {
            const Icon = STAGE_ICONS[idx] || CheckCircle2;
            const done = idx < currentIdx;
            const active = idx === currentIdx;
            const label = getFriendlyLabel(stage);
            return (
              <div
                key={stage}
                className={cn(
                  'rounded-xl border px-2.5 py-2 flex items-center gap-2 transition-colors',
                  done
                    ? 'bg-[#DDF2E2]/80 border-[#72B879]/60 text-[#174D35]'
                    : active
                      ? 'bg-[#174D35] border-[#174D35] text-white shadow-sm'
                      : 'bg-white/60 border-[#D8E2DB] text-[#6B7F72]'
                )}
              >
                <div
                  className={cn(
                    'w-6 h-6 rounded-lg flex items-center justify-center shrink-0',
                    done
                      ? 'bg-[#258653] text-white'
                      : active
                        ? 'bg-white/20 text-white'
                        : 'bg-[#EDF3EE] text-[#6B7F72]'
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold leading-tight truncate">{label}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detailed status update log */}
      {!compact && history.length > 0 && (
        <div className="rounded-xl bg-[#F5F8F4] border border-[#D8E2DB] p-3 space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#52665A]">
            Activity Timeline
          </p>
          <div className="space-y-1.5 max-h-36 overflow-y-auto scroll-y-touch">
            {[...history].reverse().map((entry, idx) => (
              <div key={`${entry.status}-${idx}`} className="flex items-start justify-between gap-3 text-xs">
                <div>
                  <span className="font-semibold text-[#174D35]">{entry.status}</span>
                  {entry.note && <span className="text-[#52665A]"> — {entry.note}</span>}
                </div>
                <span className="text-[10px] text-[#6B7F72] shrink-0 tabular-nums">
                  {new Date(entry.timestamp).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

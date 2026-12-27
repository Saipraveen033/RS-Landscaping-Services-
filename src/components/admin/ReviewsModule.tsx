import React from 'react';
import { Eye, EyeOff, Star, Trash2 } from 'lucide-react';
import { ServiceReview } from '../../types/serviceBooking';
import { deleteServiceReview, moderateServiceReview } from '../../lib/serviceBookingService';
import { cn } from '../../lib/utils';
import { useToast } from '../Toast';

interface ReviewsModuleProps {
  reviews: ServiceReview[];
  onRefresh: () => Promise<void>;
}

export function ReviewsModule({ reviews, onRefresh }: ReviewsModuleProps) {
  const { notify } = useToast();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#174D35]">Customer Reviews & Ratings</h2>
        <p className="text-xs text-[#52665A]">
          Approve, hide, or delete verified customer reviews submitted after completed services.
        </p>
      </div>

      {reviews.length === 0 ? (
        <div className="glass-panel p-10 text-center text-sm text-[#52665A]">
          No customer reviews submitted yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reviews.map((r) => (
            <div key={r.id} className="glass-card p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[#174D35]">{r.customerName}</p>
                  <p className="text-[11px] text-[#258653] font-medium">
                    {r.serviceTitle} · {r.bookingNumber}
                  </p>
                </div>
                <span className="inline-flex items-center gap-0.5 text-amber-500">
                  {Array.from({ length: r.rating }).map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-amber-400" />
                  ))}
                </span>
              </div>
              <p className="text-xs text-[#2E4C3B] leading-relaxed">{r.comment}</p>
              <div className="flex items-center justify-between pt-2 border-t border-[#EDF3EE]">
                <span
                  className={cn(
                    'text-[10px] font-bold px-2 py-0.5 rounded-full',
                    r.approved ? 'bg-[#DDF2E2] text-[#174D35]' : 'bg-amber-100 text-amber-800'
                  )}
                >
                  {r.approved ? 'Visible Publicly' : 'Hidden'}
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      await moderateServiceReview(r.id, !r.approved);
                      notify(r.approved ? 'Review hidden.' : 'Review approved.', 'info');
                      await onRefresh();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#D8E2DB] text-[11px] font-semibold text-[#174D35] cursor-pointer"
                  >
                    {r.approved ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    {r.approved ? 'Hide' : 'Approve'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteServiceReview(r.id);
                      notify('Review deleted.', 'info');
                      await onRefresh();
                    }}
                    className="p-1.5 rounded-lg bg-red-50 border border-red-200 text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

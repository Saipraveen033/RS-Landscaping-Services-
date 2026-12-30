import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  Star,
  Upload,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../Toast';
import { WorkforceTask } from '../../types/workforce';
import {
  fetchTaskByFeedbackToken,
  submitCustomerFeedback,
  uploadWorkforcePhoto,
} from '../../lib/workforceService';

interface CustomerFeedbackPageProps {
  token: string;
  onBackHome: () => void;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Needs Improvement',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Excellent Service!',
};

export function CustomerFeedbackPage({ token, onBackHome }: CustomerFeedbackPageProps) {
  const { user, signInWithGoogle } = useAuth();
  const { notify } = useToast();

  const [loading, setLoading] = useState(true);
  const [task, setTask] = useState<WorkforceTask | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [authNeeded, setAuthNeeded] = useState(false);

  const [rating, setRating] = useState(5);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!token || token.length < 8) {
        setErrorMsg('This feedback link looks incomplete or invalid.');
        setLoading(false);
        return;
      }
      setLoading(true);
      setErrorMsg('');
      setAuthNeeded(false);
      try {
        const found = await fetchTaskByFeedbackToken(token);
        if (!active) return;
        if (!found) {
          setErrorMsg('We could not find a completed service matching this feedback link.');
        } else {
          setTask(found);
          if (found.feedbackSubmitted) setSubmitted(true);
        }
      } catch {
        if (!active) return;
        setAuthNeeded(true);
        setErrorMsg('Please sign in with Google to securely submit verified feedback.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [token, user?.uid]);

  const handleUploadPhoto = async (files: FileList | null) => {
    if (!files || !files.length || !task) return;
    setUploading(true);
    try {
      const url = await uploadWorkforcePhoto('feedback', files[0], `${task.taskCode}_cust`);
      setPhotoUrl(url);
      notify('Garden photo attached.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not upload photo right now.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task) return;
    if (!comment.trim()) {
      notify('Please share a brief comment about our service.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await submitCustomerFeedback({
        task,
        rating,
        comment: comment.trim(),
        photoUrl,
      });
      setSubmitted(true);
      notify('Thank you! Your feedback has been submitted.', 'success');
    } catch (err) {
      notify(
        err instanceof Error
          ? err.message
          : 'Could not submit feedback. Please sign in and try again.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F9F5] text-[#202820] flex flex-col">
      <header className="h-16 px-4 sm:px-8 bg-white border-b border-[#DCE6DE] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img
            src="/assets/aistudio/Premium_RS_Landscaping_Logo_e2586ade.png"
            alt="RS Landscaping"
            className="h-9 w-auto object-contain"
          />
          <span className="text-sm font-bold text-[#164B35]">RS Landscaping Feedback</span>
        </div>
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DCE6DE] text-xs font-medium text-[#164B35] hover:bg-[#EEF4EF] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Home
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-lg rounded-3xl bg-white border border-[#DCE6DE] shadow-xl overflow-hidden"
        >
          <div className="px-6 py-5 bg-[#164B35] text-white">
            <h1 className="text-xl font-bold">Rate Your Landscaping Service</h1>
            <p className="text-xs text-[#A5D66D] mt-0.5">
              Your honest feedback helps our crew maintain the highest quality.
            </p>
          </div>

          <div className="p-6">
            {loading ? (
              <div className="py-12 flex flex-col items-center gap-3 text-sm text-[#52665A]">
                <Loader2 className="w-6 h-6 animate-spin text-[#164B35]" />
                Loading service details...
              </div>
            ) : errorMsg ? (
              <div className="py-8 text-center space-y-4">
                <ShieldAlert className="w-10 h-10 mx-auto text-amber-500" />
                <p className="text-sm text-[#3A4A40]">{errorMsg}</p>
                {authNeeded && (
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="px-5 py-2.5 rounded-xl bg-[#164B35] text-white text-sm font-semibold hover:bg-[#1E6045] cursor-pointer"
                  >
                    Sign In with Google
                  </button>
                )}
              </div>
            ) : submitted ? (
              <div className="py-10 text-center space-y-4">
                <div className="w-16 h-16 rounded-full bg-[#E6F4EA] text-[#3B8F52] flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-9 h-9" />
                </div>
                <h2 className="text-xl font-bold text-[#164B35]">Thank You!</h2>
                <p className="text-sm text-[#52665A] max-w-sm mx-auto">
                  Your review for <strong>{task?.serviceCategory}</strong> ({task?.taskCode}) has
                  been recorded with RS Landscaping Services.
                </p>
                <button
                  type="button"
                  onClick={onBackHome}
                  className="px-6 py-2.5 rounded-xl bg-[#164B35] text-white text-sm font-semibold hover:bg-[#1E6045] cursor-pointer"
                >
                  Visit RS Landscaping Website
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                {task && (
                  <div className="rounded-2xl bg-[#F4F8F4] border border-[#DCE6DE] p-4 space-y-1">
                    <p className="text-xs font-mono font-bold text-[#3B8F52]">{task.taskCode}</p>
                    <p className="text-base font-bold text-[#164B35]">{task.serviceCategory}</p>
                    <p className="text-xs text-[#52665A]">
                      Crew: {task.assignedWorkerNames.join(', ') || 'RS Landscaping Team'}
                    </p>
                  </div>
                )}

                {/* Star Rating */}
                <div className="text-center space-y-2">
                  <p className="text-sm font-bold text-[#164B35]">How was your experience?</p>
                  <div className="flex items-center justify-center gap-2">
                    {[1, 2, 3, 4, 5].map((star) => {
                      const active = (hovered || rating) >= star;
                      return (
                        <button
                          key={star}
                          type="button"
                          onMouseEnter={() => setHovered(star)}
                          onMouseLeave={() => setHovered(0)}
                          onClick={() => setRating(star)}
                          className="p-1.5 cursor-pointer transition-transform hover:scale-110"
                          aria-label={`Rate ${star} stars`}
                        >
                          <Star
                            className={`w-9 h-9 ${
                              active ? 'fill-amber-400 text-amber-400' : 'text-[#CBD5CD]'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs font-semibold text-[#3B8F52]">
                    {RATING_LABELS[hovered || rating]}
                  </p>
                </div>

                {/* Comment */}
                <div>
                  <label className="block text-xs font-bold text-[#164B35] mb-1.5">
                    Share your feedback
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Tell us what went well or how we can improve..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CED9D1] text-sm focus:outline-none focus:ring-2 focus:ring-[#3B8F52]"
                  />
                </div>

                {/* Optional Photo Upload */}
                <div className="flex items-center justify-between gap-3 bg-[#F7F9F5] p-3.5 rounded-2xl border border-[#DCE6DE]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {photoUrl ? (
                      <img
                        src={photoUrl}
                        alt="Uploaded garden"
                        className="w-12 h-12 rounded-xl object-cover border border-[#DCE6DE] shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-white border border-[#DCE6DE] flex items-center justify-center text-[#3B8F52] shrink-0">
                        <Camera className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#164B35]">Add a garden photo (optional)</p>
                      <p className="text-[11px] text-[#52665A]">Show off your refreshed lawn!</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#CED9D1] text-xs font-semibold text-[#164B35] hover:bg-[#EEF6F0] cursor-pointer shrink-0"
                  >
                    {uploading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    {photoUrl ? 'Replace' : 'Upload'}
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleUploadPhoto(e.target.files)}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || uploading}
                  className="w-full py-3.5 rounded-2xl bg-[#164B35] text-white text-sm font-bold flex items-center justify-center gap-2 hover:bg-[#1E6045] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  Submit Feedback
                </button>
              </form>
            )}
          </div>
        </motion.div>
      </main>
    </div>
  );
}

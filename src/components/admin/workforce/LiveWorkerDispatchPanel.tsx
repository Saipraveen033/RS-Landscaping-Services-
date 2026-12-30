import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Crosshair,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  Plus,
  Radio,
  Send,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  buildGoogleMapsDirectionsUrl,
  formatLocationAge,
  haversineDistanceKm,
  TASK_STATUS_STYLE,
  WORKER_LOCATION_STATUSES,
  WorkerLocation,
  WorkerLocationStatus,
  WorkforceTask,
  WorkforceWorker,
} from '../../../types/workforce';
import { dispatchTaskToWorker, upsertWorkerLocation } from '../../../lib/workforceService';
import { TaskLocationsMap } from '../../workforce/TaskLocationsMap';
import { cn } from '../../../lib/utils';

interface LiveWorkerDispatchPanelProps {
  workers: WorkforceWorker[];
  workerLocations: WorkerLocation[];
  tasks: WorkforceTask[];
  onOpenTaskReview: (task: WorkforceTask) => void;
  onCreateTask: () => void;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const STATUS_BADGE: Record<WorkerLocationStatus, string> = {
  Available: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'On the Way': 'bg-sky-50 text-sky-800 border-sky-200',
  'At Site': 'bg-amber-50 text-amber-800 border-amber-200',
  Offline: 'bg-slate-100 text-slate-600 border-slate-200',
};

export function LiveWorkerDispatchPanel({
  workers,
  workerLocations,
  tasks,
  onOpenTaskReview,
  onCreateTask,
  notify,
}: LiveWorkerDispatchPanelProps) {
  const activeWorkers = useMemo(() => workers.filter((w) => w.active), [workers]);
  const openTasks = useMemo(
    () => tasks.filter((t) => !['Approved', 'Delivered to Customer'].includes(t.status)),
    [tasks]
  );

  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(openTasks[0]?.id || null);
  const [selectedWorkerId, setSelectedWorkerId] = useState<string | null>(null);
  const [dispatchingId, setDispatchingId] = useState<string | null>(null);

  // Manual GPS pin modal (for testing or when a worker calls in their location)
  const [pinWorker, setPinWorker] = useState<WorkforceWorker | null>(null);
  const [pinLat, setPinLat] = useState('17.4326');
  const [pinLng, setPinLng] = useState('78.4071');
  const [pinStatus, setPinStatus] = useState<WorkerLocationStatus>('Available');
  const [pinSaving, setPinSaving] = useState(false);

  const locByWorkerId = useMemo(() => {
    const map = new Map<string, WorkerLocation>();
    workerLocations.forEach((loc) => map.set(loc.workerId, loc));
    return map;
  }, [workerLocations]);

  const selectedTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) || openTasks[0] || null,
    [tasks, openTasks, selectedTaskId]
  );

  // Enrich workers with live location, active task, and distance to selected task
  const crewRows = useMemo(() => {
    const rows = activeWorkers.map((worker) => {
      const loc = locByWorkerId.get(worker.id) || null;
      const age = formatLocationAge(loc?.updatedAtIso || '');
      const currentTask = openTasks.find((t) => t.assignedWorkerIds.includes(worker.id)) || null;
      const hasCoords = Boolean(loc && Math.abs(loc.lat) > 0.01 && Math.abs(loc.lng) > 0.01);
      const taskHasCoords = Boolean(
        selectedTask && Math.abs(selectedTask.mapLat) > 0.01 && Math.abs(selectedTask.mapLng) > 0.01
      );
      const distanceKm =
        hasCoords && taskHasCoords && loc && selectedTask
          ? haversineDistanceKm(loc.lat, loc.lng, selectedTask.mapLat, selectedTask.mapLng)
          : null;
      const isAssignedToSelected = Boolean(
        selectedTask && selectedTask.assignedWorkerIds.includes(worker.id)
      );
      return { worker, loc, age, currentTask, hasCoords, distanceKm, isAssignedToSelected };
    });

    // Sort: closest to selected task first, then live-sharing workers, then alphabetical
    rows.sort((a, b) => {
      if (a.distanceKm !== null && b.distanceKm !== null) return a.distanceKm - b.distanceKm;
      if (a.distanceKm !== null) return -1;
      if (b.distanceKm !== null) return 1;
      if (a.loc?.sharingActive && !b.loc?.sharingActive) return -1;
      if (!a.loc?.sharingActive && b.loc?.sharingActive) return 1;
      return a.worker.workerCode.localeCompare(b.worker.workerCode);
    });
    return rows;
  }, [activeWorkers, locByWorkerId, openTasks, selectedTask]);

  const liveCount = useMemo(
    () => crewRows.filter((r) => r.loc?.sharingActive).length,
    [crewRows]
  );

  const handleDispatch = async (
    worker: WorkforceWorker,
    mode: 'assign' | 'add',
    distanceKm: number | null
  ) => {
    if (!selectedTask) {
      notify('Select a task first to dispatch a worker.', 'info');
      return;
    }
    setDispatchingId(`${worker.id}_${mode}`);
    try {
      await dispatchTaskToWorker({
        task: selectedTask,
        worker,
        distanceKm,
        mode,
      });
      notify(
        mode === 'add'
          ? `Added ${worker.name} to ${selectedTask.taskCode}!`
          : `Dispatched ${selectedTask.taskCode} to ${worker.name}!`,
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to dispatch task.', 'error');
    } finally {
      setDispatchingId(null);
    }
  };

  const openPinModal = (worker: WorkforceWorker) => {
    const existing = locByWorkerId.get(worker.id);
    setPinWorker(worker);
    setPinLat(String(existing?.lat || selectedTask?.mapLat || 17.4326));
    setPinLng(String(existing?.lng || selectedTask?.mapLng || 78.4071));
    setPinStatus(existing?.status || 'Available');
  };

  const handleSaveManualPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinWorker) return;
    setPinSaving(true);
    try {
      await upsertWorkerLocation({
        worker: pinWorker,
        lat: Number(pinLat) || 17.4326,
        lng: Number(pinLng) || 78.4071,
        accuracyMeters: 25,
        sharingActive: pinStatus !== 'Offline',
        status: pinStatus,
        source: 'manual_admin',
      });
      notify(`Updated map location for ${pinWorker.workerCode} – ${pinWorker.name}.`, 'success');
      setSelectedWorkerId(pinWorker.id);
      setPinWorker(null);
    } finally {
      setPinSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-display text-[#202820] flex items-center gap-2">
            Live Worker Location & Smart Dispatch
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-sans font-semibold">
              <Radio className="w-3 h-3 animate-pulse" />
              {liveCount} Live
            </span>
          </h2>
          <p className="text-xs text-[#52665A] mt-0.5">
            Track crew GPS pins in real time, see who is closest to each job, and dispatch or reassign with one click.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateTask}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#164B35] text-white text-xs font-semibold hover:bg-[#1E6045] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Task
        </button>
      </div>

      {/* Task Selector Bar */}
      <div className="rounded-2xl bg-white border border-[#DCE6DE] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#52665A] mb-1">
            Target Job for Distance & Dispatch
          </p>
          {openTasks.length === 0 ? (
            <p className="text-xs text-[#52665A]">
              No open tasks right now. Create a task to match with the nearest worker.
            </p>
          ) : (
            <select
              value={selectedTask?.id || ''}
              onChange={(e) => setSelectedTaskId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#CBD8CE] bg-[#FAFCFA] text-xs font-semibold text-[#164B35] focus:outline-none focus:ring-2 focus:ring-[#3B8F52]"
            >
              {openTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.taskCode} · {t.serviceCategory} — {t.customerName} ({t.status}) [
                  {t.assignedWorkerNames.length ? `${t.assignedWorkerNames.length} assigned` : 'Unassigned'}]
                </option>
              ))}
            </select>
          )}
        </div>
        {selectedTask && (
          <div className="flex items-center gap-2 shrink-0">
            <span className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${TASK_STATUS_STYLE[selectedTask.status]}`}>
              {selectedTask.status}
            </span>
            <button
              type="button"
              onClick={() => onOpenTaskReview(selectedTask)}
              className="px-3 py-1.5 rounded-xl border border-[#164B35] text-[#164B35] text-xs font-semibold hover:bg-[#EEF6F0] cursor-pointer"
            >
              Manage Job
            </button>
          </div>
        )}
      </div>

      {/* Main Split View: Live Map + Nearest Crew Dispatch List */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7">
          <TaskLocationsMap
            tasks={openTasks.length ? openTasks : tasks}
            workerLocations={workerLocations}
            selectedTaskId={selectedTask?.id || null}
            selectedWorkerId={selectedWorkerId}
            onSelectTask={(t) => setSelectedTaskId(t.id)}
            onSelectWorker={(wl) => setSelectedWorkerId(wl.workerId)}
            heightClass="h-[460px]"
          />
        </div>

        <div className="xl:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#164B35] flex items-center gap-1.5">
              <Users className="w-4 h-4" />
              Crew Locator ({crewRows.length})
            </h3>
            {selectedTask && (
              <span className="text-[11px] text-[#52665A]">Sorted closest to {selectedTask.taskCode}</span>
            )}
          </div>

          <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
            {crewRows.length === 0 ? (
              <div className="glass-panel p-6 text-center text-xs text-[#52665A]">
                No active workers yet. Add workers or load the 6 demo workers in the Workers tab.
              </div>
            ) : (
              crewRows.map(({ worker, loc, age, currentTask, hasCoords, distanceKm, isAssignedToSelected }) => {
                const isSelected = selectedWorkerId === worker.id;
                const statusLabel: WorkerLocationStatus = loc?.status || 'Offline';
                return (
                  <div
                    key={worker.id}
                    onClick={() => setSelectedWorkerId(worker.id)}
                    className={cn(
                      'rounded-2xl bg-white border p-3.5 space-y-2.5 transition-all cursor-pointer shadow-xs',
                      isSelected ? 'border-[#164B35] ring-1 ring-[#164B35]' : 'border-[#DCE6DE] hover:border-[#3B8F52]'
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <div className="relative shrink-0">
                        <div className="w-11 h-11 rounded-full overflow-hidden bg-[#EEF5EF] border border-[#DCE6DE] flex items-center justify-center font-bold text-sm text-[#164B35]">
                          {worker.photoUrl ? (
                            <img src={worker.photoUrl} alt={worker.name} className="w-full h-full object-cover" />
                          ) : (
                            worker.name.slice(0, 1)
                          )}
                        </div>
                        {loc?.sharingActive && age.isFresh && (
                          <span className="w-3 h-3 rounded-full bg-emerald-500 border-2 border-white absolute -bottom-0.5 -right-0.5 animate-pulse" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-[#164B35] truncate">
                            {worker.workerCode} · {worker.name}
                          </p>
                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${STATUS_BADGE[statusLabel]}`}>
                            {statusLabel}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#52665A] truncate">{worker.role}</p>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-1 text-[10px] text-[#52665A]">
                          <span className={loc?.sharingActive && age.isFresh ? 'text-emerald-700 font-semibold' : ''}>
                            {loc ? `${age.label}${loc.source === 'manual_admin' ? ' (Manual Pin)' : ''}` : 'Location not shared yet'}
                          </span>
                          {distanceKm !== null && (
                            <span className="font-mono font-bold text-[#164B35]">
                              {distanceKm.toFixed(1)} km away
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {currentTask && (
                      <div className="px-2.5 py-1.5 rounded-xl bg-[#F7F9F5] border border-[#E5ECE6] text-[11px] flex items-center justify-between gap-2">
                        <span className="truncate text-[#3A4A40]">
                          Working on <strong>{currentTask.taskCode}</strong> ({currentTask.customerName})
                        </span>
                        <span className="text-[10px] font-semibold text-[#164B35] shrink-0">
                          {currentTask.status}
                        </span>
                      </div>
                    )}

                    {/* Action Row */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#EEF3EE]">
                      {selectedTask && !isAssignedToSelected && (
                        <>
                          <button
                            type="button"
                            disabled={dispatchingId !== null}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleDispatch(worker, 'assign', distanceKm);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#164B35] text-white text-[11px] font-semibold hover:bg-[#1E6045] cursor-pointer disabled:opacity-55"
                          >
                            {dispatchingId === `${worker.id}_assign` ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Send className="w-3 h-3" />
                            )}
                            Dispatch Here
                          </button>
                          <button
                            type="button"
                            disabled={dispatchingId !== null}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleDispatch(worker, 'add', distanceKm);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EEF6F0] text-[#164B35] border border-[#CBE0D0] text-[11px] font-semibold hover:bg-[#E1F0E5] cursor-pointer disabled:opacity-55"
                          >
                            <UserPlus className="w-3 h-3" />
                            Add to Team
                          </button>
                        </>
                      )}

                      {selectedTask && isAssignedToSelected && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#E6F4EA] text-[#164B35] text-[11px] font-semibold">
                          <CheckCircle2 className="w-3 h-3" />
                          Assigned to {selectedTask.taskCode}
                        </span>
                      )}

                      <a
                        href={`tel:${worker.phone.replace(/\s+/g, '')}`}
                        onClick={(e) => e.stopPropagation()}
                        className="p-1.5 rounded-lg border border-[#DCE6DE] text-[#164B35] hover:bg-[#F7F9F5] ml-auto"
                        title={`Call ${worker.name}`}
                      >
                        <Phone className="w-3.5 h-3.5" />
                      </a>
                      {hasCoords && loc && (
                        <a
                          href={buildGoogleMapsDirectionsUrl('', loc.lat, loc.lng)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="p-1.5 rounded-lg border border-[#DCE6DE] text-[#164B35] hover:bg-[#F7F9F5]"
                          title="Open worker pin in Google Maps"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openPinModal(worker);
                        }}
                        className="p-1.5 rounded-lg border border-[#DCE6DE] text-[#52665A] hover:bg-[#F7F9F5] cursor-pointer"
                        title="Update / Manual Pin location"
                      >
                        <Crosshair className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Manual Pin Location Modal */}
      {pinWorker && (
        <div className="fixed inset-0 z-[80] bg-[#0F241A]/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-[#DCE6DE] overflow-hidden">
            <div className="px-5 py-4 bg-[#164B35] text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#A5D66D]" />
                  Set Manual Location Pin
                </h3>
                <p className="text-[11px] text-[#A5D66D]">
                  {pinWorker.workerCode} · {pinWorker.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPinWorker(null)}
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveManualPin} className="p-5 space-y-3.5 text-xs">
              <p className="text-[#52665A]">
                Workers share live GPS automatically from the Worker Portal. Use this form if a worker calls in their spot manually.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-semibold text-[#202820]">Latitude</span>
                  <input
                    required
                    type="number"
                    step="any"
                    value={pinLat}
                    onChange={(e) => setPinLat(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE] font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[#202820]">Longitude</span>
                  <input
                    required
                    type="number"
                    step="any"
                    value={pinLng}
                    onChange={(e) => setPinLng(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE] font-mono"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="font-semibold text-[#202820]">Current Status</span>
                <select
                  value={pinStatus}
                  onChange={(e) => setPinStatus(e.target.value as WorkerLocationStatus)}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE6DE] bg-white"
                >
                  {WORKER_LOCATION_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPinWorker(null)}
                  className="px-4 py-2 rounded-xl border border-[#DCE6DE] font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={pinSaving}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#164B35] text-white font-semibold cursor-pointer disabled:opacity-60"
                >
                  {pinSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Save Pin
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

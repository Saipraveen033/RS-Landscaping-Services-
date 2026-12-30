import React, { useMemo } from 'react';
import { APIProvider, AdvancedMarker, Map as GoogleMap, Pin } from '@vis.gl/react-google-maps';
import { MapPin, Navigation, Radio } from 'lucide-react';
import {
  buildGoogleMapsDirectionsUrl,
  formatLocationAge,
  TASK_STATUS_STYLE,
  WorkerLocation,
  WorkforceTask,
} from '../../types/workforce';

interface TaskLocationsMapProps {
  tasks: WorkforceTask[];
  workerLocations?: WorkerLocation[];
  selectedTaskId?: string | null;
  selectedWorkerId?: string | null;
  onSelectTask?: (task: WorkforceTask) => void;
  onSelectWorker?: (workerLoc: WorkerLocation) => void;
  heightClass?: string;
}

const DEFAULT_CENTER = { lat: 17.4326, lng: 78.4071 }; // Hyderabad base

export function TaskLocationsMap({
  tasks,
  workerLocations = [],
  selectedTaskId,
  selectedWorkerId,
  onSelectTask,
  onSelectWorker,
  heightClass = 'h-[400px]',
}: TaskLocationsMapProps) {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  const hasApiKey = Boolean(apiKey && apiKey !== 'MY_GOOGLE_MAPS_API_KEY');

  const mappedTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          typeof t.mapLat === 'number' &&
          typeof t.mapLng === 'number' &&
          Math.abs(t.mapLat) > 0.01 &&
          Math.abs(t.mapLng) > 0.01
      ),
    [tasks]
  );

  const mappedWorkers = useMemo(
    () =>
      workerLocations.filter(
        (w) =>
          typeof w.lat === 'number' &&
          typeof w.lng === 'number' &&
          Math.abs(w.lat) > 0.01 &&
          Math.abs(w.lng) > 0.01
      ),
    [workerLocations]
  );

  const center = useMemo(() => {
    const selTask = mappedTasks.find((t) => t.id === selectedTaskId);
    if (selTask) return { lat: selTask.mapLat, lng: selTask.mapLng };
    const selWorker = mappedWorkers.find((w) => w.workerId === selectedWorkerId);
    if (selWorker) return { lat: selWorker.lat, lng: selWorker.lng };
    if (mappedWorkers.length) return { lat: mappedWorkers[0].lat, lng: mappedWorkers[0].lng };
    if (mappedTasks.length) return { lat: mappedTasks[0].mapLat, lng: mappedTasks[0].mapLng };
    return DEFAULT_CENTER;
  }, [mappedTasks, mappedWorkers, selectedTaskId, selectedWorkerId]);

  const pinColor = (status: WorkforceTask['status']) => {
    if (status === 'Approved' || status === 'Delivered to Customer') return '#164B35';
    if (status === 'Work Started' || status === 'Arrived') return '#D97706';
    if (status === 'On the Way') return '#2563EB';
    return '#3B8F52';
  };

  const workerRingColor = (w: WorkerLocation) => {
    if (w.status === 'At Site') return 'border-amber-500';
    if (w.status === 'On the Way') return 'border-sky-500';
    if (w.sharingActive && w.status === 'Available') return 'border-[#A5D66D]';
    return 'border-slate-400';
  };

  if (!hasApiKey) {
    return (
      <div className="rounded-2xl border border-[#DCE6DE] bg-white p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-[#164B35]" />
            <div>
              <h3 className="text-sm font-semibold text-[#202820]">
                Live Worker & Task Location Directory
              </h3>
              <p className="text-xs text-[#52665A]">
                Real-time GPS coordinates and one-click Google Maps directions.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-md bg-sky-50 text-sky-800 border border-sky-200">
              {mappedWorkers.length} Workers Located
            </span>
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-md bg-[#EEF5EF] text-[#164B35] border border-[#CFE0D2]">
              {tasks.length} Tasks
            </span>
          </div>
        </div>

        {/* Live Workers Row */}
        {mappedWorkers.length > 0 && (
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#52665A]">
              Live Crew GPS Pins
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {mappedWorkers.map((w) => {
                const age = formatLocationAge(w.updatedAtIso);
                const active = selectedWorkerId === w.workerId;
                return (
                  <button
                    key={w.workerId}
                    type="button"
                    onClick={() => onSelectWorker?.(w)}
                    className={`text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-center gap-3 ${
                      active
                        ? 'bg-[#EEF6F0] border-[#164B35]'
                        : 'bg-[#F7F9F5] border-[#DCE6DE] hover:border-[#3B8F52]'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <div
                        className={`w-10 h-10 rounded-full overflow-hidden border-2 bg-white flex items-center justify-center font-bold text-xs text-[#164B35] ${workerRingColor(w)}`}
                      >
                        {w.photoUrl ? (
                          <img src={w.photoUrl} alt={w.workerName} className="w-full h-full object-cover" />
                        ) : (
                          w.workerName.slice(0, 1)
                        )}
                      </div>
                      {w.sharingActive && age.isFresh && (
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white absolute -bottom-0.5 -right-0.5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-[#164B35] truncate">
                        {w.workerCode} · {w.workerName}
                      </p>
                      <p className="text-[11px] text-[#52665A] truncate">
                        {w.status} · {age.label}
                      </p>
                      <a
                        href={`https://www.google.com/maps?q=${w.lat},${w.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-[10px] font-mono text-[#164B35] hover:underline mt-0.5"
                      >
                        <Navigation className="w-2.5 h-2.5" />
                        {w.lat.toFixed(4)}, {w.lng.toFixed(4)}
                      </a>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Active Task Sites */}
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#52665A]">
            Customer Task Sites
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {tasks.slice(0, 9).map((task) => {
              const selected = selectedTaskId === task.id;
              return (
                <div
                  key={task.id}
                  onClick={() => onSelectTask?.(task)}
                  className={`p-3.5 rounded-xl border transition-colors cursor-pointer space-y-2 ${
                    selected
                      ? 'bg-[#EEF6F0] border-[#164B35] ring-1 ring-[#164B35]'
                      : 'bg-[#F7F9F5] border-[#DCE6DE] hover:border-[#3B8F52]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-mono font-semibold text-[#164B35]">{task.taskCode}</p>
                      <p className="text-sm font-semibold text-[#202820] truncate">
                        {task.customerName}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded border whitespace-nowrap ${TASK_STATUS_STYLE[task.status]}`}
                    >
                      {task.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#52665A] line-clamp-2">{task.address}</p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-[#52665A] truncate">
                      {task.assignedWorkerNames.join(', ') || 'Unassigned'}
                    </span>
                    <a
                      href={buildGoogleMapsDirectionsUrl(task.address, task.mapLat, task.mapLng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#164B35] hover:underline shrink-0"
                    >
                      <Navigation className="w-3 h-3" />
                      Route
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className={`relative rounded-2xl overflow-hidden border border-[#DCE6DE] bg-white ${heightClass} w-full`}>
        <APIProvider apiKey={apiKey} libraries={['marker']}>
          <GoogleMap
            key={`${center.lat.toFixed(3)}_${center.lng.toFixed(3)}`}
            defaultCenter={center}
            defaultZoom={12}
            mapId="DEMO_MAP_ID"
            gestureHandling="greedy"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            className="w-full h-full"
          >
            {/* Customer Task Markers */}
            {mappedTasks.map((task) => {
              const isSelected = task.id === selectedTaskId;
              return (
                <AdvancedMarker
                  key={`task-${task.id}`}
                  position={{ lat: task.mapLat, lng: task.mapLng }}
                  title={`${task.taskCode} – ${task.customerName} (${task.status})`}
                  onClick={() => onSelectTask?.(task)}
                >
                  <Pin
                    background={isSelected ? '#0F2E20' : pinColor(task.status)}
                    borderColor={isSelected ? '#A5D66D' : '#FFFFFF'}
                    glyphColor="#FFFFFF"
                    scale={isSelected ? 1.2 : 1}
                  />
                </AdvancedMarker>
              );
            })}

            {/* Live Worker Markers */}
            {mappedWorkers.map((w) => {
              const age = formatLocationAge(w.updatedAtIso);
              const isSelected = w.workerId === selectedWorkerId;
              return (
                <AdvancedMarker
                  key={`worker-${w.workerId}`}
                  position={{ lat: w.lat, lng: w.lng }}
                  title={`${w.workerCode} ${w.workerName} · ${w.status} (${age.label})`}
                  onClick={() => onSelectWorker?.(w)}
                >
                  <div className="flex flex-col items-center cursor-pointer">
                    <div
                      className={`relative rounded-full p-0.5 bg-white shadow-lg border-2 transition-transform ${workerRingColor(w)} ${
                        isSelected ? 'scale-125 ring-2 ring-[#164B35]' : 'hover:scale-110'
                      }`}
                    >
                      <div className="w-9 h-9 rounded-full overflow-hidden bg-[#164B35] text-white flex items-center justify-center text-xs font-bold">
                        {w.photoUrl ? (
                          <img
                            src={w.photoUrl}
                            alt={w.workerName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          w.workerName.slice(0, 1)
                        )}
                      </div>
                      {w.sharingActive && age.isFresh && (
                        <span className="w-3 h-3 rounded-full bg-emerald-500 border-2 border-white absolute -top-0.5 -right-0.5 animate-pulse" />
                      )}
                    </div>
                    <span className="mt-0.5 px-1.5 py-0.5 rounded bg-[#164B35] text-white text-[10px] font-bold shadow whitespace-nowrap">
                      {w.workerCode} {w.workerName}
                    </span>
                  </div>
                </AdvancedMarker>
              );
            })}
          </GoogleMap>
        </APIProvider>
      </div>

      {/* Compact Map Legend */}
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#52665A] px-1">
        <span className="inline-flex items-center gap-1.5">
          <Radio className="w-3.5 h-3.5 text-emerald-600" />
          Avatar Pin = Live Worker GPS
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#3B8F52]" />
          Assigned Task
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-600" />
          On the Way
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-600" />
          In Progress / Arrived
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#164B35]" />
          Completed / Approved
        </span>
      </div>
    </div>
  );
}

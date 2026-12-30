import React, { useMemo } from 'react';
import { APIProvider, AdvancedMarker, Map as GoogleMap, Pin } from '@vis.gl/react-google-maps';
import { MapPin, Navigation } from 'lucide-react';
import { buildGoogleMapsDirectionsUrl, TASK_STATUS_STYLE, WorkforceTask } from '../../types/workforce';

interface TaskLocationsMapProps {
  tasks: WorkforceTask[];
  onSelectTask?: (task: WorkforceTask) => void;
}

const DEFAULT_CENTER = { lat: 17.4326, lng: 78.4071 }; // Hyderabad base

export function TaskLocationsMap({ tasks, onSelectTask }: TaskLocationsMapProps) {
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

  const center = mappedTasks.length
    ? { lat: mappedTasks[0].mapLat, lng: mappedTasks[0].mapLng }
    : DEFAULT_CENTER;

  const pinColor = (status: WorkforceTask['status']) => {
    if (status === 'Approved' || status === 'Delivered to Customer') return '#164B35';
    if (status === 'Work Started' || status === 'Arrived') return '#D97706';
    if (status === 'On the Way') return '#2563EB';
    return '#3B8F52';
  };

  if (!hasApiKey) {
    return (
      <div className="rounded-2xl border border-[#DCE6DE] bg-white p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-[#164B35]" />
            <div>
              <h3 className="text-sm font-semibold text-[#202820]">Live Task Location Directory</h3>
              <p className="text-xs text-[#52665A]">
                One-click Google Maps navigation for all active landscaping sites.
              </p>
            </div>
          </div>
          <span className="text-[11px] font-medium px-2.5 py-1 rounded-md bg-[#EEF5EF] text-[#164B35]">
            {tasks.length} Active Sites
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {tasks.slice(0, 6).map((task) => (
            <div
              key={task.id}
              onClick={() => onSelectTask?.(task)}
              className="p-3.5 rounded-xl bg-[#F7F9F5] border border-[#DCE6DE] hover:border-[#3B8F52] transition-colors cursor-pointer space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-mono font-semibold text-[#164B35]">{task.taskCode}</p>
                  <p className="text-sm font-semibold text-[#202820] truncate">{task.customerName}</p>
                </div>
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border whitespace-nowrap ${TASK_STATUS_STYLE[task.status]}`}>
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
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl overflow-hidden border border-[#DCE6DE] bg-white h-[360px] w-full">
      <APIProvider apiKey={apiKey} libraries={['marker']}>
        <GoogleMap
          defaultCenter={center}
          defaultZoom={12}
          mapId="DEMO_MAP_ID"
          gestureHandling="greedy"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          className="w-full h-full"
        >
          {mappedTasks.map((task) => (
            <AdvancedMarker
              key={task.id}
              position={{ lat: task.mapLat, lng: task.mapLng }}
              title={`${task.taskCode} – ${task.customerName} (${task.status})`}
              onClick={() => onSelectTask?.(task)}
            >
              <Pin
                background={pinColor(task.status)}
                borderColor="#FFFFFF"
                glyphColor="#FFFFFF"
              />
            </AdvancedMarker>
          ))}
        </GoogleMap>
      </APIProvider>
    </div>
  );
}

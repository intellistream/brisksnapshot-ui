import { activeWindowRecords, streamLeftRecords, streamRightRecords } from '../lib/demoTransforms';
import { formatCount, formatMs, formatRate, UNAVAILABLE } from '../lib/formatters';
import type { ClusterSnapshot, LiveDemoState, LlmServiceResponse, RuntimeInfo } from '../types';

type RunDashboardProps = {
  liveState: LiveDemoState | null;
  runtimeInfo: RuntimeInfo | null;
  clusters: ClusterSnapshot[];
  llmResponse: LlmServiceResponse | null;
  evidenceRowCount: number;
  fallbackActive: boolean;
};

export function RunDashboard({
  liveState,
  runtimeInfo,
  clusters,
  llmResponse,
  evidenceRowCount,
  fallbackActive,
}: RunDashboardProps) {
  return (
    <section className="run-dashboard" aria-label="Run dashboard">
      <DashCell label="events" value={`${formatCount(liveState?.current_step)}/${formatCount(liveState?.total_steps)}`} />
      <DashCell label="window records" value={formatCount(activeWindowRecords(runtimeInfo))} />
      <DashCell label="left / right lanes" value={`${formatCount(streamLeftRecords(runtimeInfo))} / ${formatCount(streamRightRecords(runtimeInfo))}`} />
      <DashCell label="emitted pairs" value={formatCount(runtimeInfo?.emitted_pairs)} />
      <DashCell label="clusters" value={formatCount(clusters.length)} />
      <DashCell label="evidence rows" value={formatCount(evidenceRowCount)} />
      <DashCell label="generator" value={llmResponse?.status ?? UNAVAILABLE} />
      <DashCell label="rate / step" value={`${formatRate(liveState?.performance.events_per_second)} · ${formatMs(liveState?.current_response?.step_duration_ms)}`} />
      {fallbackActive ? <span className="dashboard-warning">prepared fallback active</span> : null}
    </section>
  );
}

function DashCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="dash-cell">
      <span>{label}</span>
      <strong title={value}>{value}</strong>
    </div>
  );
}

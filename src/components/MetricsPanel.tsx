import { activeWindowRecords, queueLeft, queueRight, retainedRecords, sourceCoverage } from '../lib/demoTransforms';
import { formatCount, formatMs, formatRate, UNAVAILABLE } from '../lib/formatters';
import type {
  ClusterSnapshot,
  LiveCurrentResponse,
  LiveDemoState,
  LlmServiceResponse,
  OperatorTraceRow,
  RuntimeInfo,
} from '../types';

type MetricsPanelProps = {
  liveState: LiveDemoState | null;
  runtimeInfo: RuntimeInfo | null;
  currentResponse: LiveCurrentResponse | null;
  clusters: ClusterSnapshot[];
  contractCount: number;
  llmResponse: LlmServiceResponse | null;
  fallbackActive: boolean;
};

export function MetricsPanel({
  liveState,
  runtimeInfo,
  currentResponse,
  clusters,
  contractCount,
  llmResponse,
  fallbackActive,
}: MetricsPanelProps) {
  const currentCluster = currentResponse?.active_cluster;
  const evidenceCount = llmResponse?.evidence_ids.length;
  const trace = currentResponse?.operator_trace ?? liveState?.operator_trace ?? [];

  return (
    <section className="console-section metrics-section">
      <div className="section-heading">
        <div>
          <p className="section-label">User-facing Metrics</p>
          <h2>Runtime, Evidence, Generator</h2>
        </div>
        <span className={`section-badge ${fallbackActive ? 'fallback' : ''}`}>
          {fallbackActive ? 'prepared fallback' : 'live counters'}
        </span>
      </div>

      <div className="metrics-columns">
        <MetricGroup
          title="Runtime Metrics"
          rows={[
            ['events processed', formatCount(runtimeInfo?.accepted_events ?? liveState?.run_result.processed_event_count)],
            ['events/sec', formatRate(liveState?.performance.events_per_second)],
            ['step latency', formatMs(currentResponse?.step_duration_ms)],
            ['join latency', formatMs(traceLatencyMs(trace, 'join'))],
            ['emitted pairs', formatCount(runtimeInfo?.emitted_pairs)],
            ['active window records', formatCount(activeWindowRecords(runtimeInfo))],
            ['raw retained records', formatCount(retainedRecords(runtimeInfo))],
            ['queue sizes', `${formatCount(queueLeft(runtimeInfo))} / ${formatCount(queueRight(runtimeInfo))}`],
            ['runtime uptime', formatMs(runtimeInfo?.uptime_ms ?? liveState?.elapsed_ms)],
          ]}
        />
        <MetricGroup
          title="Evidence Quality Metrics"
          rows={[
            ['clusters', formatCount(clusters.length)],
            ['insights/contracts', formatCount(contractCount)],
            ['source coverage', formatCount(sourceCoverage(clusters))],
            ['current cluster size', formatCount(currentCluster?.size)],
            ['current evidence count', formatCount(evidenceCount)],
            ['answer evidence faithfulness', UNAVAILABLE],
          ]}
        />
        <MetricGroup
          title="Generator Metrics"
          rows={[
            ['service/provider', llmResponse?.provider ?? llmResponse?.service ?? UNAVAILABLE],
            ['model', llmResponse?.model ?? UNAVAILABLE],
            ['status', llmResponse?.status ?? UNAVAILABLE],
            ['latency_ms', formatMs(llmResponse?.latency_ms)],
            ['prompt_tokens', formatCount(llmResponse?.prompt_tokens)],
            ['completion_tokens', formatCount(llmResponse?.completion_tokens)],
            ['prompt_hash', llmResponse?.prompt_hash ?? UNAVAILABLE],
            ['error', llmResponse?.error ?? UNAVAILABLE],
          ]}
        />
      </div>
      <p className="todo-note">Missing live latency, token, throughput, or faithfulness fields are shown as unavailable.</p>
    </section>
  );
}

function traceLatencyMs(trace: OperatorTraceRow[] | undefined | null, stage: string): number | null {
  const row = trace?.find((item) => item.stage === stage);
  return typeof row?.latency_ms === 'number' ? row.latency_ms : null;
}

function MetricGroup({ title, rows }: { title: string; rows: Array<[string, string]> }) {
  return (
    <article className="metric-group">
      <h3>{title}</h3>
      <div className="metric-rows">
        {rows.map(([label, value]) => (
          <div className="metric-row" key={label}>
            <span>{label}</span>
            <strong title={value}>{value}</strong>
          </div>
        ))}
      </div>
    </article>
  );
}

import { PREPARED_EXPERIMENT_SUMMARY } from '../data/runtimeEvidence';
import { formatCount, formatNumber, formatRate, UNAVAILABLE } from '../lib/formatters';
import type { ExperimentSummaryRun, LiveDemoConfig, LiveDemoState, RuntimeInfo } from '../types';

type ExperimentSummaryPanelProps = {
  liveState: LiveDemoState | null;
  runtimeInfo: RuntimeInfo | null;
  config: LiveDemoConfig | undefined;
  fallbackActive: boolean;
};

export function ExperimentSummaryPanel({
  liveState,
  runtimeInfo,
  config,
  fallbackActive,
}: ExperimentSummaryPanelProps) {
  const prepared = PREPARED_EXPERIMENT_SUMMARY;
  const summary = buildSummaryRun(liveState, runtimeInfo, config, fallbackActive ? prepared : undefined);

  return (
    <section className="console-section experiment-section">
      <div className="section-heading">
        <div>
          <p className="section-label">Experiment Summary</p>
          <h2>Current Profile</h2>
        </div>
        <span className={`section-badge ${fallbackActive ? 'fallback' : ''}`}>
          {fallbackActive ? 'prepared summary source' : config?.experiment_summary_path ?? 'live state'}
        </span>
      </div>

      <div className="experiment-grid">
        <Field label="dataset name" value={summary.dataset_name} />
        <Field label="event count" value={formatCount(summary.event_count)} />
        <Field label="embedding model" value={summary.embedding_model} />
        <Field label="embedding dim" value={formatCount(summary.embedding_dim)} />
        <Field label="join method" value={summary.join_method} />
        <Field label="threshold" value={formatNumber(summary.similarity_threshold, 3)} />
        <Field label="window size" value={formatCount(summary.window_size)} />
        <Field label="parallelism" value={formatCount(summary.parallelism)} />
        <Field label="runtime experiment" value={config?.runtime_experiment} />
        <Field label="throughput" value={formatRate(summary.throughput_events_per_sec)} />
        <Field label="emitted pairs" value={formatCount(summary.emitted_pairs)} />
      </div>

      <div className="summary-source">
        <span>source</span>
        <strong>{config?.runtime_config_source || summary.source_path || UNAVAILABLE}</strong>
      </div>
    </section>
  );
}

function buildSummaryRun(
  liveState: LiveDemoState | null,
  runtimeInfo: RuntimeInfo | null,
  config: LiveDemoConfig | undefined,
  fallback?: ExperimentSummaryRun,
): ExperimentSummaryRun {
  if (fallback) {
    return fallback;
  }

  return {
    source_path: config?.experiment_summary_path ?? '',
    dataset_name: config?.dataset_id ?? liveState?.demo_summary.dataset,
    event_count: liveState?.demo_summary.event_count ?? liveState?.total_steps,
    embedding_model: config?.embedding_model,
    embedding_dim: config?.embedding_dim,
    join_method: runtimeInfo?.join_method ?? config?.join_method,
    similarity_threshold: runtimeInfo?.similarity_threshold ?? config?.similarity_threshold,
    window_size: runtimeInfo?.window_size ?? config?.window_size,
    parallelism: runtimeInfo?.parallelism ?? config?.parallelism,
    throughput_events_per_sec: liveState?.performance.events_per_second,
    emitted_pairs: runtimeInfo?.emitted_pairs,
  };
}

function Field({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="experiment-field">
      <span>{label}</span>
      <strong title={value ?? ''}>{value || UNAVAILABLE}</strong>
    </div>
  );
}

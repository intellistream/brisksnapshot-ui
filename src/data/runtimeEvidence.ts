import type { ExperimentSummaryRun } from '../types';

// Source: /home/zero/intelliStream/icpp-demo/sage-examples/data/icpp_demo/results/vuln_public_100_zhipu_llm/summary.json
// TODO(backend): expose experiment_summary_path and selected summary run from /api/live/state.config.
export const PREPARED_EXPERIMENT_SUMMARY: ExperimentSummaryRun = {
  source_path:
    '/home/zero/intelliStream/icpp-demo/sage-examples/data/icpp_demo/results/vuln_public_100_zhipu_llm/summary.json',
  run_id: 'ws64-p2-t0_85-ivf',
  dataset_name: 'vuln_public_100',
  event_count: 20,
  embedding_model: 'BAAI/bge-small-en-v1.5',
  embedding_dim: 384,
  join_method: 'ivf',
  similarity_threshold: 0.85,
  window_size: 64,
  parallelism: 2,
  throughput_events_per_sec: 0.12,
  emitted_pairs: null,
  answer_evidence_faithfulness: 0.95,
  generated_llm_answers: 20,
  template_fallback_answers: 0,
  join_p50_ms: 2.159,
  join_p95_ms: 5.549,
  end_to_end_p50_ms: 8118.198,
  end_to_end_p95_ms: 11011.3,
  llm_p50_ms: 8115.642,
  llm_p95_ms: 11009.125,
};

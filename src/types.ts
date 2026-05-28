export type InsightSeverity = 'low' | 'medium' | 'high' | 'critical';

export interface VectorStreamEvent {
  event_id: string;
  source: string;
  timestamp: string;
  summary: string;
  severity: number;
  tags: string[];
  embedding?: number[];
  side?: string;
  cluster_id?: string;
  metadata?: Record<string, unknown>;
}

export interface NearestNeighbor {
  event_id: string;
  source: string;
  similarity?: number | null;
  summary: string;
  relation?: string;
  cluster_id?: string;
}

export interface VectorSnapshotInsight {
  insight_id: string;
  insight_type: string;
  title: string;
  summary: string;
  severity: InsightSeverity;
  related_event_id: string;
  related_cluster_id: string | null;
  supporting_neighbor_ids: string[];
}

export interface ClusterSnapshot {
  cluster_id: string;
  size: number;
  average_severity: number;
  member_ids: string[];
  top_tags: string[];
  source_breakdown: Record<string, number>;
}

export interface SageFlowWindowSnapshot {
  generated_at: string;
  window_size: number;
  cluster_count: number;
  latest_event_id: string;
  hot_clusters: ClusterSnapshot[];
  source_breakdown: Record<string, number>;
}

export interface SageFlowDemoRunResult {
  processed_event_count: number;
  insight_count: number;
  insights: VectorSnapshotInsight[];
  final_snapshot: SageFlowWindowSnapshot | null;
  contracts?: SnapshotContract[];
  llm_answers?: LlmGenerationResult[];
}

export interface RuntimeInfo {
  mode?: string;
  graph_id?: string;
  uptime_ms?: number;
  accepted_events?: number;
  emitted_pairs?: number;
  retained_left_records?: number;
  retained_right_records?: number;
  queue_left_size?: number;
  queue_right_size?: number;
  queued_left_records?: number;
  queued_right_records?: number;
  stream_left_records?: number;
  stream_right_records?: number;
  active_window_records?: number;
  join_method?: string;
  similarity_threshold?: number;
  window_size?: number;
  window_size_ms?: number;
  parallelism?: number;
}

export interface LlmServiceResponse {
  service: string;
  provider?: string;
  status: string;
  headline: string;
  response: string;
  answer?: string;
  next_actions: string[];
  evidence_ids: string[];
  contract_type: string;
  contract?: SnapshotContract;
  model?: string;
  base_url?: string;
  base_url_host?: string | null;
  selected_model_id?: string | null;
  latency_ms?: number | null;
  prompt_hash?: string;
  prompt_tokens?: number | null;
  completion_tokens?: number | null;
  error?: string | null;
  template_fallback?: boolean;
}

export interface SnapshotContract {
  contract_id: string;
  latest_event_id: string;
  query_event?: VectorStreamEvent;
  neighbors?: NearestNeighbor[];
  cluster?: ClusterSnapshot;
  runtime: RuntimeInfo | null;
  contract_type: string;
  evidence_ids?: string[];
}

export interface LlmGenerationResult {
  answer_id: string;
  contract_id: string;
  model: string;
  base_url: string;
  status: string;
  headline: string;
  answer: string;
  evidence_ids: string[];
  prompt_hash: string;
  latency_ms: number;
  prompt_tokens?: number | null;
  completion_tokens?: number | null;
  error?: string | null;
}

export interface OperatorTraceRow {
  stage: string;
  label: string;
  before: string;
  after: string;
  delta: string;
  latency_ms?: number | null;
}

export interface EventTraceStep {
  eventId: string;
  clusterId: string;
  clusterSize: number;
  noveltyScore: number;
  emittedInsightIds: string[];
  nearestNeighborIds: string[];
  windowSize: number;
  note: string;
}

export interface PerformanceKpi {
  label: string;
  value: string;
  helper: string;
}

export interface StageTiming {
  stage: string;
  latencyMs: number;
  note: string;
}

export type PipelineStageAccent = 'stream' | 'control' | 'runtime' | 'output' | 'wall';

export type RuntimeGraphLane = 'left' | 'center' | 'right';

export interface RuntimeGraphNode {
  id: string;
  title: string;
  detail: string;
  lane: RuntimeGraphLane;
  row: number;
  metricKey?: string;
}

export interface RuntimeGraphEdge {
  from: string;
  to: string;
  label: string;
}

export interface RuntimeOperatorGraph {
  note: string;
  nodes: RuntimeGraphNode[];
  edges: RuntimeGraphEdge[];
}

export interface RuntimePipelineStage {
  id: string;
  title: string;
  kind: string;
  detail: string;
  accent: PipelineStageAccent;
  runtimeOps?: string[];
  runtimeGraph?: RuntimeOperatorGraph;
}

export interface PipelinePreparedOutcome {
  id: string;
  title: string;
  detail: string;
  tone: 'neutral' | InsightSeverity;
}

export interface ApplicationPipeline {
  id: 'snapshot' | 'triage' | 'security';
  label: string;
  shortLabel: string;
  accent: string;
  liveCapable: boolean;
  summary: string;
  description: string;
  runtimeContract: string;
  preparedMetrics: {
    eventCount: number;
    outputCount: number;
    stateRecords: number;
    currentToken: string;
  };
  operatorStages: RuntimePipelineStage[];
  outcomes: PipelinePreparedOutcome[];
  storySteps: Array<{
    title: string;
    description: string;
  }>;
}

export interface VariantComparisonRow {
  id: string;
  label: string;
  windowSize: number;
  similarityThreshold: number;
  clusterCount: number;
  insightCount: number;
  endToEndP95Ms: number;
  snapshotP95Ms: number;
  throughputPerSec: number;
  takeaway: string;
}

export interface ScaleEvidenceRow {
  id: string;
  label: string;
  events: number;
  repeat: number;
  activeWindow: number;
  clusters: number;
  contracts: number;
  wallSeconds: number;
  throughputPerSec: number;
  note: string;
}

export interface BriskSnapshotScenario {
  id: string;
  label: string;
  accent: string;
  summary: string;
  scenarioNote: string;
  parameters: {
    windowSize: number;
    similarityThreshold: number;
    eventOrdering: string;
  };
  events: VectorStreamEvent[];
  trace: EventTraceStep[];
  runResult: SageFlowDemoRunResult;
  performance: {
    headline: string;
    kpis: PerformanceKpi[];
    stageTimings: StageTiming[];
  };
}

export interface LiveCurrentResponse {
  event: VectorStreamEvent;
  active_cluster: ClusterSnapshot;
  novelty_score: number;
  nearest_neighbors: NearestNeighbor[];
  window_snapshot: SageFlowWindowSnapshot;
  emitted_insights: VectorSnapshotInsight[];
  step_duration_ms: number;
  stage_latency_ms?: Record<string, number | null>;
  runtime_info?: RuntimeInfo;
  operator_trace?: OperatorTraceRow[];
  snapshot_contract?: SnapshotContract | null;
  llm_response?: LlmServiceResponse | null;
}

export interface LlmModelOption {
  id: string;
  label: string;
  provider?: string | null;
  model?: string | null;
  base_url_host?: string | null;
  enabled: boolean;
  reason?: string | null;
}

export interface LiveDemoConfig {
  dataset_id?: string | null;
  dataset_label?: string | null;
  dataset_path?: string | null;
  events_path?: string | null;
  embedding_cache_path?: string | null;
  event_limit?: number | null;
  source_event_count?: number | null;
  embedding_model?: string | null;
  embedding_dim?: number | null;
  join_method?: string | null;
  similarity_threshold?: number | null;
  window_size?: number | null;
  parallelism?: number | null;
  available_join_methods?: string[] | null;
  available_parallelism?: number[] | null;
  available_window_sizes?: number[] | null;
  available_event_limits?: number[] | null;
  recommended_similarity_threshold?: number | null;
  recommended_window_size?: number | null;
  runtime_config_source?: string | null;
  runtime_experiment?: string | null;
  llm_model_id?: string | null;
  llm_model_options?: LlmModelOption[] | null;
  llm_provider?: string | null;
  llm_model?: string | null;
  llm_base_url?: string | null;
  llm_base_url_host?: string | null;
  experiment_summary_path?: string | null;
}

export interface RuntimeControlConfig {
  join_method: string;
  similarity_threshold: number;
  window_size: number;
  event_limit: number;
  parallelism: number;
  llm_model_id: string;
}

export interface ExperimentSummaryRun {
  source_path: string;
  run_id?: string;
  dataset_name?: string;
  event_count?: number | null;
  embedding_model?: string | null;
  embedding_dim?: number | null;
  join_method?: string | null;
  similarity_threshold?: number | null;
  window_size?: number | null;
  parallelism?: number | null;
  throughput_events_per_sec?: number | null;
  emitted_pairs?: number | null;
  answer_evidence_faithfulness?: number | null;
  generated_llm_answers?: number | null;
  template_fallback_answers?: number | null;
  join_p50_ms?: number | null;
  join_p95_ms?: number | null;
  end_to_end_p50_ms?: number | null;
  end_to_end_p95_ms?: number | null;
  llm_p50_ms?: number | null;
  llm_p95_ms?: number | null;
}

export interface LiveDemoState {
  mode: string;
  running: boolean;
  completed: boolean;
  frame_interval_ms: number;
  started_at_ms: number | null;
  elapsed_ms: number;
  current_step: number;
  total_steps: number;
  events: VectorStreamEvent[];
  insights: VectorSnapshotInsight[];
  run_result: SageFlowDemoRunResult;
  current_response: LiveCurrentResponse | null;
  operator_trace: OperatorTraceRow[];
  runtime_info: RuntimeInfo | null;
  snapshot_contract?: SnapshotContract | null;
  llm_response: LlmServiceResponse | null;
  performance: {
    events_per_second: number;
    average_step_ms: number;
  };
  demo_summary: {
    dataset?: string;
    event_count: number;
    source_count: number;
    high_severity_events: number;
    [key: string]: unknown;
  };
  config?: LiveDemoConfig;
  error: string | null;
}

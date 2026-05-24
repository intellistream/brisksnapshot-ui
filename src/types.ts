export type InsightSeverity = 'low' | 'medium' | 'high' | 'critical';

export interface VectorStreamEvent {
  event_id: string;
  source: string;
  timestamp: string;
  summary: string;
  severity: number;
  tags: string[];
  embedding?: number[];
  metadata?: Record<string, unknown>;
}

export interface NearestNeighbor {
  event_id: string;
  source: string;
  similarity: number;
  summary: string;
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
  mode: string;
  graph_id: string;
  uptime_ms: number;
  accepted_events: number;
  emitted_pairs: number;
  retained_left_records: number;
  retained_right_records: number;
  queue_left_size: number;
  queue_right_size: number;
}

export interface LlmServiceResponse {
  service: string;
  status: string;
  headline: string;
  response: string;
  next_actions: string[];
  evidence_ids: string[];
  contract_type: string;
  contract?: SnapshotContract;
  model?: string;
  base_url?: string;
  latency_ms?: number | null;
  prompt_hash?: string;
  prompt_tokens?: number | null;
  completion_tokens?: number | null;
  error?: string | null;
}

export interface SnapshotContract {
  contract_id: string;
  latest_event_id: string;
  query_event: VectorStreamEvent;
  neighbors: NearestNeighbor[];
  cluster: ClusterSnapshot;
  runtime: RuntimeInfo | null;
  contract_type: string;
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
  runtime_info?: RuntimeInfo;
  operator_trace?: OperatorTraceRow[];
  snapshot_contract?: SnapshotContract | null;
  llm_response?: LlmServiceResponse | null;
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
    event_count: number;
    source_count: number;
    high_severity_events: number;
  };
  error: string | null;
}

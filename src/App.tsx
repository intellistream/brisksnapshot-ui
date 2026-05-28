import { useEffect, useMemo, useRef, useState } from 'react';
import { ClusterEvidencePanel } from './components/ClusterEvidencePanel';
import { ContractInspector } from './components/ContractInspector';
import { EventStreamTable } from './components/EventStreamTable';
import { ExperimentSummaryPanel } from './components/ExperimentSummaryPanel';
import { GeneratorOutputPanel } from './components/GeneratorOutputPanel';
import {
  type BackendStatus,
  type ConsoleDataMode,
  LiveStatusBar,
} from './components/LiveStatusBar';
import { MetricsPanel } from './components/MetricsPanel';
import { NeighborEvidencePanel } from './components/NeighborEvidencePanel';
import { RunDashboard } from './components/RunDashboard';
import { type GlobalPipelineStage, SageGlobalPipeline } from './components/SageGlobalPipeline';
import { SageFlowZoomPipeline } from './components/SageFlowZoomPipeline';
import { SCENARIOS } from './data/demoData';
import {
  annotatePreparedEvents,
  buildPreparedContract,
  buildPreparedLlmResponse,
  contractEvidenceIds,
  activeWindowRecords,
  streamLeftRecords,
  streamRightRecords,
} from './lib/demoTransforms';
import { fetchLiveState, postLiveCommand } from './lib/liveApi';
import type {
  ClusterSnapshot,
  LiveCurrentResponse,
  LiveDemoConfig,
  LiveDemoState,
  LlmServiceResponse,
  NearestNeighbor,
  OperatorTraceRow,
  RuntimeControlConfig,
  RuntimeInfo,
  SageFlowDemoRunResult,
  SnapshotContract,
  VectorStreamEvent,
} from './types';

const BASELINE_SCENARIO = SCENARIOS[0];
const EMPTY_RUN_RESULT: SageFlowDemoRunResult = {
  processed_event_count: 0,
  insight_count: 0,
  insights: [],
  final_snapshot: null,
};
const DEFAULT_RUNTIME_CONFIG: RuntimeControlConfig = {
  join_method: 'clustered_join',
  similarity_threshold: 0.5,
  window_size: 24,
  event_limit: 48,
  parallelism: 1,
  llm_model_id: '',
};

function App() {
  const [mode, setMode] = useState<ConsoleDataMode>('live');
  const [backendStatus, setBackendStatus] = useState<BackendStatus>('disconnected');
  const [liveState, setLiveState] = useState<LiveDemoState | null>(null);
  const [statusMessage, setStatusMessage] = useState('Connecting to live backend...');
  const [frameIntervalMs, setFrameIntervalMs] = useState(900);
  const [zoomed, setZoomed] = useState(true);
  const [showRuntimeCounters, setShowRuntimeCounters] = useState(true);
  const [runtimeConfig, setRuntimeConfig] = useState<RuntimeControlConfig>(DEFAULT_RUNTIME_CONFIG);
  const [autoFollow, setAutoFollow] = useState(true);
  const [selectedEvidenceId, setSelectedEvidenceId] = useState<string | null>(null);
  const [sourceFilter, setSourceFilter] = useState('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [pinnedClusterId, setPinnedClusterId] = useState<string | null>(null);
  const [pairDelta, setPairDelta] = useState<number | null>(null);
  const previousPairCountRef = useRef<number | null>(null);
  const runtimeConfigTouchedRef = useRef(false);

  const liveConnected = backendStatus === 'connected' && liveState !== null;
  const effectiveMode: ConsoleDataMode = mode === 'live' && liveConnected ? 'live' : 'prepared';
  const fallbackActive = mode === 'live' && effectiveMode === 'prepared';

  const preparedClusters = BASELINE_SCENARIO.runResult.final_snapshot?.hot_clusters ?? [];
  const preparedEvents = useMemo(
    () => annotatePreparedEvents(BASELINE_SCENARIO.events, preparedClusters),
    [preparedClusters],
  );
  const preparedCurrentEvent = preparedEvents[preparedEvents.length - 1] ?? null;
  const preparedContract = useMemo(
    () => buildPreparedContract(BASELINE_SCENARIO.runResult, preparedCurrentEvent, preparedEvents),
    [preparedCurrentEvent, preparedEvents],
  );
  const preparedLlmResponse = useMemo(() => buildPreparedLlmResponse(preparedContract), [preparedContract]);

  const liveRuntimeInfo = liveState?.runtime_info ?? liveState?.current_response?.runtime_info ?? null;
  const runtimeInfo = effectiveMode === 'live' ? liveRuntimeInfo : null;
  const currentResponse = effectiveMode === 'live' ? liveState?.current_response ?? null : null;
  const activeRun = effectiveMode === 'live' ? liveState?.run_result ?? EMPTY_RUN_RESULT : BASELINE_SCENARIO.runResult;
  const activeEvents = effectiveMode === 'live' ? liveState?.events ?? [] : preparedEvents;
  const currentEvent =
    effectiveMode === 'live'
      ? currentResponse?.event ?? activeEvents[activeEvents.length - 1] ?? null
      : preparedCurrentEvent;
  const clusters = activeRun.final_snapshot?.hot_clusters ?? [];
  const liveContract =
    liveState?.snapshot_contract ??
    currentResponse?.snapshot_contract ??
    liveState?.llm_response?.contract ??
    currentResponse?.llm_response?.contract ??
    null;
  const activeContract = effectiveMode === 'live' ? liveContract : preparedContract;
  const llmResponse =
    effectiveMode === 'live'
      ? liveState?.llm_response ?? currentResponse?.llm_response ?? null
      : preparedLlmResponse;
  const currentCluster =
    effectiveMode === 'live'
      ? currentResponse?.active_cluster ?? activeContract?.cluster ?? null
      : activeContract?.cluster ?? null;
  const nearestNeighbors = useMemo(
    () =>
      buildNeighborEvidenceRows({
        directNeighbors: effectiveMode === 'live' ? currentResponse?.nearest_neighbors ?? [] : [],
        contractNeighbors: activeContract?.neighbors ?? [],
        currentCluster,
        clusters,
        events: activeEvents,
        currentEventId: currentEvent?.event_id ?? null,
      }),
    [activeContract?.neighbors, activeEvents, clusters, currentCluster, currentEvent?.event_id, currentResponse, effectiveMode],
  );
  const evidenceIds = contractEvidenceIds(activeContract, llmResponse);
  const availableSources = useMemo(
    () => Array.from(new Set(activeEvents.map((event) => event.source))).sort(),
    [activeEvents],
  );
  const runtimeConfigOptions = useMemo(
    () => buildRuntimeConfigOptions(liveState, runtimeConfig),
    [liveState, runtimeConfig],
  );
  const globalStages = useMemo(
    () =>
      buildGlobalPipelineStages({
        effectiveMode,
        liveState,
        currentResponse,
        currentEvent,
        activeRun,
        runtimeInfo,
        activeContract,
        llmResponse,
      }),
    [
      activeContract,
      activeRun,
      currentEvent,
      currentResponse,
      effectiveMode,
      liveState,
      llmResponse,
      runtimeInfo,
    ],
  );

  useEffect(() => {
    let cancelled = false;

    async function refresh() {
      try {
        const nextState = await fetchLiveState();
        if (cancelled) {
          return;
        }
        setLiveState(nextState);
        setBackendStatus('connected');
        setStatusMessage(liveStatusMessage(nextState));
      } catch (error) {
        if (cancelled) {
          return;
        }
        setLiveState(null);
        setBackendStatus('disconnected');
        const detail = error instanceof Error ? error.message : String(error);
        setStatusMessage(`Live backend unavailable: ${detail}`);
      }
    }

    void refresh();
    const timerId = window.setInterval(() => {
      void refresh();
    }, mode === 'live' ? 700 : 2000);

    return () => {
      cancelled = true;
      window.clearInterval(timerId);
    };
  }, [mode]);

  useEffect(() => {
    const emittedPairs = runtimeInfo?.emitted_pairs;
    if (effectiveMode !== 'live' || typeof emittedPairs !== 'number') {
      previousPairCountRef.current = null;
      setPairDelta(null);
      return;
    }
    const previous = previousPairCountRef.current;
    setPairDelta(previous === null ? null : Math.max(0, emittedPairs - previous));
    previousPairCountRef.current = emittedPairs;
  }, [effectiveMode, runtimeInfo?.emitted_pairs]);

  useEffect(() => {
    if (autoFollow && currentEvent?.event_id) {
      setSelectedEvidenceId(currentEvent.event_id);
    }
  }, [autoFollow, currentEvent?.event_id]);

  useEffect(() => {
    if (sourceFilter !== 'all' && !availableSources.includes(sourceFilter)) {
      setSourceFilter('all');
    }
  }, [availableSources, sourceFilter]);

  useEffect(() => {
    if (!liveState?.config || runtimeConfigTouchedRef.current || liveState.running) {
      return;
    }
    setRuntimeConfig((current) => {
      const nextConfig = runtimeConfigFromLiveConfig(liveState.config, current);
      return runtimeConfigsEqual(current, nextConfig) ? current : nextConfig;
    });
  }, [liveState?.config, liveState?.running]);

  function handleRuntimeConfigChange(patch: Partial<RuntimeControlConfig>) {
    runtimeConfigTouchedRef.current = true;
    setRuntimeConfig((current) => {
      const nextConfig = { ...current, ...patch };
      if (typeof patch.event_limit === 'number') {
        nextConfig.window_size = recommendedWindowSize(patch.event_limit);
      }
      return clampRuntimeConfig(nextConfig);
    });
  }

  async function runLiveCommand(path: '/api/live/start' | '/api/live/reset' | '/api/live/stop') {
    setMode('live');
    setStatusMessage('Sending replay command...');
    try {
      const nextState = await postLiveCommand(path, {
        frame_interval_ms: frameIntervalMs,
        runtime_config: path === '/api/live/stop' ? undefined : runtimeConfig,
      });
      setLiveState(nextState);
      if (nextState.config) {
        setRuntimeConfig((current) => runtimeConfigFromLiveConfig(nextState.config, current));
        runtimeConfigTouchedRef.current = false;
      }
      setBackendStatus('connected');
      setStatusMessage(liveStatusMessage(nextState));
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      setBackendStatus('error');
      setStatusMessage(`Command failed: ${detail}`);
    }
  }

  return (
    <div className="app-shell">
      <LiveStatusBar
        autoFollow={autoFollow}
        backendStatus={backendStatus}
        effectiveMode={effectiveMode}
        fallbackActive={fallbackActive}
        frameIntervalMs={frameIntervalMs}
        liveState={liveState}
        message={statusMessage}
        mode={mode}
        onAutoFollowChange={setAutoFollow}
        onFrameIntervalChange={setFrameIntervalMs}
        onModeChange={setMode}
        onReset={() => void runLiveCommand('/api/live/reset')}
        onRuntimeConfigChange={handleRuntimeConfigChange}
        onRuntimeCountersChange={setShowRuntimeCounters}
        onStart={() => void runLiveCommand('/api/live/start')}
        onStop={() => void runLiveCommand('/api/live/stop')}
        onZoomChange={setZoomed}
        runtimeConfig={runtimeConfig}
        runtimeConfigLocked={Boolean(liveState?.running)}
        runtimeConfigOptions={runtimeConfigOptions}
        showRuntimeCounters={showRuntimeCounters}
        zoomed={zoomed}
      />

      <RunDashboard
        clusters={clusters}
        evidenceRowCount={nearestNeighbors.length}
        fallbackActive={fallbackActive}
        liveState={effectiveMode === 'live' ? liveState : null}
        llmResponse={llmResponse}
        runtimeInfo={runtimeInfo}
      />

      <SageGlobalPipeline
        currentEventId={currentEvent?.event_id ?? null}
        onRuntimeStageClick={() => setZoomed(true)}
        stages={globalStages}
      />

      <SageFlowZoomPipeline
        currentCluster={currentCluster}
        currentResponse={currentResponse}
        onCollapse={() => setZoomed(false)}
        pairDelta={pairDelta}
        runtimeInfo={runtimeInfo}
        showRuntimeCounters={showRuntimeCounters}
        zoomed={zoomed}
      />

      <section className="console-section evidence-section">
        <div className="section-heading">
          <div>
            <p className="section-label">Aggregated Evidence / Data View</p>
            <h2>Evidence State</h2>
          </div>
          <span className={`section-badge ${fallbackActive ? 'fallback' : ''}`}>
            {fallbackActive ? 'prepared fallback' : `${activeEvents.length} events`}
          </span>
        </div>

        <div className="evidence-layout">
          <EventStreamTable
            availableSources={availableSources}
            currentEventId={currentEvent?.event_id ?? null}
            events={activeEvents}
            onEvidenceClick={setSelectedEvidenceId}
            onSeverityFilterChange={setSeverityFilter}
            onSourceFilterChange={setSourceFilter}
            selectedEvidenceId={selectedEvidenceId}
            severityFilter={severityFilter}
            sourceFilter={sourceFilter}
          />
          <ClusterEvidencePanel
            clusters={clusters}
            events={activeEvents}
            nearestNeighbors={nearestNeighbors}
            onEvidenceClick={setSelectedEvidenceId}
            onPinCluster={setPinnedClusterId}
            pinnedClusterId={pinnedClusterId}
            selectedEvidenceId={selectedEvidenceId}
          />
          <NeighborEvidencePanel
            contractEvidenceIds={evidenceIds}
            neighbors={nearestNeighbors}
            onEvidenceClick={setSelectedEvidenceId}
            selectedEvidenceId={selectedEvidenceId}
          />
        </div>
      </section>

      <div className="output-layout">
        <ContractInspector
          contract={activeContract}
          llmResponse={llmResponse}
          onEvidenceClick={setSelectedEvidenceId}
          selectedEvidenceId={selectedEvidenceId}
        />
        <GeneratorOutputPanel
          fallbackActive={fallbackActive}
          onEvidenceClick={setSelectedEvidenceId}
          response={llmResponse}
          selectedEvidenceId={selectedEvidenceId}
        />
      </div>

      <div className="metrics-layout">
        <MetricsPanel
          clusters={clusters}
          contractCount={(activeRun.contracts?.length ?? 0) + activeRun.insight_count}
          currentResponse={currentResponse}
          fallbackActive={fallbackActive}
          liveState={effectiveMode === 'live' ? liveState : null}
          llmResponse={llmResponse}
          runtimeInfo={runtimeInfo}
        />
        <ExperimentSummaryPanel
          config={liveState?.config}
          fallbackActive={fallbackActive}
          liveState={effectiveMode === 'live' ? liveState : null}
          runtimeInfo={runtimeInfo}
        />
      </div>
    </div>
  );
}

type StageBuildContext = {
  effectiveMode: ConsoleDataMode;
  liveState: LiveDemoState | null;
  currentResponse: LiveCurrentResponse | null;
  currentEvent: VectorStreamEvent | null;
  activeRun: SageFlowDemoRunResult;
  runtimeInfo: RuntimeInfo | null;
  activeContract: SnapshotContract | null;
  llmResponse: LlmServiceResponse | null;
};

function buildGlobalPipelineStages({
  effectiveMode,
  liveState,
  currentResponse,
  currentEvent,
  activeRun,
  runtimeInfo,
  activeContract,
  llmResponse,
}: StageBuildContext): GlobalPipelineStage[] {
  const running = effectiveMode === 'live' && Boolean(liveState?.running);
  const completed = Boolean(liveState?.completed);
  const source = effectiveMode;
  const eventCount = effectiveMode === 'live' ? liveState?.events.length ?? 0 : activeRun.processed_event_count;
  const latestEventId = currentEvent?.event_id ?? activeRun.final_snapshot?.latest_event_id ?? null;
  const hasEvent = eventCount > 0 || Boolean(currentEvent);
  const hasEmbedding = Boolean(currentEvent?.embedding);
  const hasRuntime = Boolean(runtimeInfo || currentResponse);
  const hasContract = Boolean(activeContract);
  const hasGenerator = Boolean(llmResponse);
  const hasDecision = activeRun.insight_count > 0;
  const trace = currentResponse?.operator_trace ?? liveState?.operator_trace ?? [];

  return [
    {
      id: 'public-event-stream',
      name: 'Public Event Stream',
      status: source,
      metric: latestEventId ?? 'waiting',
      latencyMs: traceLatencyMs(trace, 'ingest'),
      active: running,
      complete: completed || hasEvent,
    },
    {
      id: 'normalize-schema',
      name: 'Normalize / Schema',
      status: source,
      metric: `${eventCount} events`,
      latencyMs: traceLatencyMs(trace, 'normalize'),
      active: running && hasEvent,
      complete: completed || hasEvent,
    },
    {
      id: 'embedding',
      name: 'Embedding',
      status: source,
      metric: currentEvent?.embedding ? `${currentEvent.embedding.length} dimensions` : 'unavailable',
      latencyMs: traceLatencyMs(trace, 'embed'),
      active: running && hasEmbedding,
      complete: completed || hasEmbedding,
    },
    {
      id: 'semantic-window-runtime',
      name: 'Semantic Window Runtime',
      status: source,
      metric: `${activeWindowRecords(runtimeInfo) ?? 'unavailable'} records in window · ${
        streamLeftRecords(runtimeInfo) ?? 'unavailable'
      }L/${streamRightRecords(runtimeInfo) ?? 'unavailable'}R`,
      latencyMs: traceLatencyMs(trace, 'join'),
      active: running && hasRuntime,
      complete: completed || hasRuntime,
      clickable: true,
    },
    {
      id: 'evidence-contract',
      name: 'Evidence Contract',
      status: source,
      metric: activeContract?.contract_id ?? `${activeRun.final_snapshot?.cluster_count ?? 0} clusters`,
      latencyMs: traceLatencyMs(trace, 'snapshot'),
      active: running && hasContract,
      complete: completed || hasContract,
    },
    {
      id: 'generator-service',
      name: 'Generator / LLM Service',
      status: source,
      metric: llmResponse?.status ?? 'unavailable',
      latencyMs: llmResponse?.latency_ms,
      active: running && hasGenerator,
      complete: completed || hasGenerator,
    },
    {
      id: 'user-facing-decision',
      name: 'User-facing Decision',
      status: source,
      metric: `${activeRun.insight_count} insights`,
      latencyMs: traceLatencyMs(trace, 'handoff'),
      active: running && hasDecision,
      complete: completed || hasDecision,
    },
  ];
}

function clampRuntimeConfig(config: RuntimeControlConfig): RuntimeControlConfig {
  const eventLimit = Number.isFinite(config.event_limit) && config.event_limit > 0
    ? Math.round(config.event_limit)
    : DEFAULT_RUNTIME_CONFIG.event_limit;
  const threshold = Number.isFinite(config.similarity_threshold)
    ? Math.min(1, Math.max(0.001, config.similarity_threshold))
    : DEFAULT_RUNTIME_CONFIG.similarity_threshold;
  const requestedWindowSize = Number.isFinite(config.window_size) && config.window_size > 0
    ? Math.round(config.window_size)
    : DEFAULT_RUNTIME_CONFIG.window_size;
  const windowSize = Math.min(requestedWindowSize, eventLimit);
  const parallelism = Number.isFinite(config.parallelism) && config.parallelism > 0
    ? Math.round(config.parallelism)
    : DEFAULT_RUNTIME_CONFIG.parallelism;

  return {
    join_method: normalizeJoinMethod(config.join_method || DEFAULT_RUNTIME_CONFIG.join_method),
    similarity_threshold: Number(threshold.toFixed(6)),
    window_size: windowSize,
    event_limit: eventLimit,
    parallelism,
    llm_model_id: config.llm_model_id ?? DEFAULT_RUNTIME_CONFIG.llm_model_id,
  };
}

function normalizeJoinMethod(method: string): string {
  const aliases: Record<string, string> = {
    cluster_join: 'clustered_join',
    clusterjoin: 'clustered_join',
    clusteredjoin: 'clustered_join',
  };
  return aliases[method.toLowerCase()] ?? method;
}

function runtimeConfigFromLiveConfig(
  config: LiveDemoConfig | undefined,
  current: RuntimeControlConfig = DEFAULT_RUNTIME_CONFIG,
): RuntimeControlConfig {
  if (!config) {
    return current;
  }
  return clampRuntimeConfig({
    join_method: config.join_method ?? current.join_method,
    similarity_threshold: config.similarity_threshold ?? current.similarity_threshold,
    window_size: config.window_size ?? current.window_size,
    event_limit: config.event_limit ?? current.event_limit,
    parallelism: config.parallelism ?? current.parallelism,
    llm_model_id: config.llm_model_id ?? current.llm_model_id,
  });
}

function runtimeConfigsEqual(left: RuntimeControlConfig, right: RuntimeControlConfig): boolean {
  return (
    left.join_method === right.join_method &&
    left.similarity_threshold === right.similarity_threshold &&
    left.window_size === right.window_size &&
    left.event_limit === right.event_limit &&
    left.parallelism === right.parallelism &&
    left.llm_model_id === right.llm_model_id
  );
}

function buildRuntimeConfigOptions(
  liveState: LiveDemoState | null,
  runtimeConfig: RuntimeControlConfig,
): {
  eventLimits: number[];
  joinMethods: string[];
  parallelism: number[];
  windowSizes: number[];
  recommendedThreshold: number | null;
  recommendedWindow: number | null;
  llmModelOptions: NonNullable<LiveDemoConfig['llm_model_options']>;
} {
  const config = liveState?.config;
  const eventLimits = dedupeNumbers([
    ...(config?.available_event_limits ?? []),
    config?.event_limit,
    runtimeConfig.event_limit,
    DEFAULT_RUNTIME_CONFIG.event_limit,
  ]);
  const joinMethods = dedupeStrings([
    ...(config?.available_join_methods ?? []),
    config?.join_method,
    runtimeConfig.join_method,
    DEFAULT_RUNTIME_CONFIG.join_method,
  ].filter(Boolean) as string[]);
  const parallelism = dedupeNumbers([
    ...(config?.available_parallelism ?? []),
    config?.parallelism,
    runtimeConfig.parallelism,
    DEFAULT_RUNTIME_CONFIG.parallelism,
  ]);
  const windowSizes = dedupeNumbers([
    ...windowSizeOptionsForEventLimit(runtimeConfig.event_limit),
    ...(config?.event_limit === runtimeConfig.event_limit ? config?.available_window_sizes ?? [] : []),
    config?.window_size,
    runtimeConfig.window_size,
    DEFAULT_RUNTIME_CONFIG.window_size,
  ]);
  return {
    eventLimits,
    joinMethods,
    parallelism,
    windowSizes,
    llmModelOptions: config?.llm_model_options ?? [],
    recommendedWindow:
      config?.event_limit === runtimeConfig.event_limit && typeof config?.recommended_window_size === 'number'
        ? config.recommended_window_size
        : recommendedWindowSize(runtimeConfig.event_limit),
    recommendedThreshold:
      typeof config?.recommended_similarity_threshold === 'number'
        ? config.recommended_similarity_threshold
    : DEFAULT_RUNTIME_CONFIG.similarity_threshold,
  };
}

function traceLatencyMs(trace: OperatorTraceRow[] | undefined | null, stage: string): number | null {
  const row = trace?.find((item) => item.stage === stage);
  return typeof row?.latency_ms === 'number' ? row.latency_ms : null;
}

function windowSizeOptionsForEventLimit(eventLimit: number): number[] {
  if (!Number.isFinite(eventLimit) || eventLimit <= 0) {
    return [DEFAULT_RUNTIME_CONFIG.window_size];
  }
  const floor = eventLimit <= 32 ? 8 : 16;
  const options = new Set(
    [0.25, 0.5, 1].map((ratio) => Math.min(eventLimit, Math.max(floor, Math.round(eventLimit * ratio)))),
  );
  if (eventLimit >= 3000) {
    options.add(512);
    options.add(1024);
  } else if (eventLimit >= 1024) {
    options.add(256);
    options.add(512);
    options.add(1024);
  } else if (eventLimit >= 512) {
    options.add(128);
    options.add(256);
    options.add(512);
  } else if (eventLimit >= 100) {
    options.add(32);
    options.add(64);
  }
  return Array.from(options).filter((value) => value > 0 && value <= eventLimit).sort((left, right) => left - right);
}

function recommendedWindowSize(eventLimit: number): number {
  const options = windowSizeOptionsForEventLimit(eventLimit);
  if (eventLimit >= 3000) {
    return 1024;
  }
  if (eventLimit >= 512) {
    return Math.max(...options.filter((value) => value <= Math.min(eventLimit, 512)));
  }
  return options[Math.min(1, options.length - 1)] ?? DEFAULT_RUNTIME_CONFIG.window_size;
}

function dedupeStrings(values: string[]): string[] {
  return Array.from(new Set(values.map(normalizeJoinMethod).filter(Boolean)));
}

function dedupeNumbers(values: Array<number | null | undefined>): number[] {
  return Array.from(
    new Set(
      values
        .filter((value): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0)
        .map((value) => Math.round(value)),
    ),
  ).sort((left, right) => left - right);
}

function liveStatusMessage(state: LiveDemoState): string {
  if (state.error) {
    return `Backend error: ${state.error}`;
  }
  if (state.running) {
    return `Replay running, step ${state.current_step}/${state.total_steps}.`;
  }
  if (state.completed) {
    return `Replay completed, ${state.current_step}/${state.total_steps} events processed.`;
  }
  return 'Connected, waiting for replay command.';
}

function buildNeighborEvidenceRows({
  directNeighbors,
  contractNeighbors,
  currentCluster,
  clusters,
  events,
  currentEventId,
}: {
  directNeighbors: NearestNeighbor[];
  contractNeighbors: NearestNeighbor[];
  currentCluster: ClusterSnapshot | null;
  clusters: ClusterSnapshot[];
  events: VectorStreamEvent[];
  currentEventId: string | null;
}): NearestNeighbor[] {
  const eventById = new Map(events.map((event) => [event.event_id, event]));
  const clusterByMember = new Map<string, ClusterSnapshot>();
  clusters.forEach((cluster) => {
    cluster.member_ids.forEach((memberId) => clusterByMember.set(memberId, cluster));
  });
  const rows = new Map<string, NearestNeighbor>();

  function addRow(neighbor: NearestNeighbor, relation: string) {
    const sourceEvent = eventById.get(neighbor.event_id);
    const cluster = clusterByMember.get(neighbor.event_id);
    if (!rows.has(neighbor.event_id)) {
      rows.set(neighbor.event_id, {
        ...neighbor,
        source: neighbor.source || sourceEvent?.source || 'unavailable',
        summary: neighbor.summary || sourceEvent?.summary || 'No summary returned for this evidence id.',
        similarity: Number.isNaN(neighbor.similarity ?? Number.NaN) ? null : neighbor.similarity,
        relation: neighbor.relation ?? relation,
        cluster_id: neighbor.cluster_id ?? cluster?.cluster_id,
      });
    }
  }

  directNeighbors.forEach((neighbor) => addRow(neighbor, 'runtime_nearest_neighbor'));
  contractNeighbors.forEach((neighbor) => addRow(neighbor, 'contract_neighbor'));

  const clusterCandidates =
    currentCluster && currentCluster.size > 1
      ? [currentCluster]
      : clusters.filter((cluster) => cluster.size > 1).slice(0, 4);

  clusterCandidates.forEach((cluster) => {
    cluster.member_ids.forEach((memberId) => {
      if (memberId === currentEventId || rows.has(memberId)) {
        return;
      }
      const event = eventById.get(memberId);
      addRow(
        {
          event_id: memberId,
          source: event?.source ?? 'unavailable',
          similarity: null,
          summary: event?.summary ?? 'Cluster member from the live evidence snapshot.',
          relation: 'cluster_member',
          cluster_id: cluster.cluster_id,
        },
        'cluster_member',
      );
    });
  });

  return Array.from(rows.values()).slice(0, 24);
}

export default App;

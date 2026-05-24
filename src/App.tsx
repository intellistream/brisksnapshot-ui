import { ChangeEvent, useEffect, useState } from 'react';
import { APPLICATION_PIPELINES, SCALE_EVIDENCE, SCENARIOS, VARIANT_COMPARISON } from './data/demoData';
import type {
  ApplicationPipeline,
  ClusterSnapshot,
  EventTraceStep,
  LlmServiceResponse,
  LiveDemoState,
  OperatorTraceRow,
  RuntimeInfo,
  RuntimePipelineStage,
  SageFlowDemoRunResult,
  VectorStreamEvent,
} from './types';

const LIVE_API_ROOT =
  window.location.hostname === '[::1]' || window.location.hostname === '::1'
    ? 'http://[::1]:8765'
    : 'http://127.0.0.1:8765';
const BASELINE_SCENARIO = SCENARIOS[0];

const EMPTY_RUN_RESULT: SageFlowDemoRunResult = {
  processed_event_count: 0,
  insight_count: 0,
  insights: [],
  final_snapshot: null,
};

type DataMode = 'scenario' | 'import' | 'live';

type DisplayOutput = {
  id: string;
  title: string;
  summary: string;
  tone: string;
  meta: string;
};

function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function formatSourceName(source: string): string {
  return source.replace(/_/g, ' ');
}

function tryParseRunResult(payload: unknown): SageFlowDemoRunResult | null {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  const candidate = payload as Record<string, unknown>;
  if (typeof candidate.processed_event_count !== 'number') {
    return null;
  }
  if (typeof candidate.insight_count !== 'number') {
    return null;
  }
  if (!Array.isArray(candidate.insights)) {
    return null;
  }
  if (candidate.final_snapshot !== null && typeof candidate.final_snapshot !== 'object') {
    return null;
  }

  return candidate as unknown as SageFlowDemoRunResult;
}

function tryParseLiveState(payload: unknown): LiveDemoState | null {
  if (!payload || typeof payload !== 'object') {
    return null;
  }

  const candidate = payload as Record<string, unknown>;
  if (typeof candidate.current_step !== 'number') {
    return null;
  }
  if (!Array.isArray(candidate.events)) {
    return null;
  }
  if (!candidate.run_result || typeof candidate.run_result !== 'object') {
    return null;
  }

  return candidate as unknown as LiveDemoState;
}

async function fetchLiveState(): Promise<LiveDemoState> {
  const response = await fetch(`${LIVE_API_ROOT}/api/live/state`);
  if (!response.ok) {
    throw new Error(`live state http ${response.status}`);
  }
  const payload = tryParseLiveState(await response.json());
  if (!payload) {
    throw new Error('invalid live state payload');
  }
  return payload;
}

async function postLiveCommand(path: string, payload: Record<string, unknown> = {}): Promise<LiveDemoState> {
  const response = await fetch(`${LIVE_API_ROOT}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(`live command http ${response.status}`);
  }
  const parsed = tryParseLiveState(await response.json());
  if (!parsed) {
    throw new Error('invalid live command payload');
  }
  return parsed;
}

function clusterTone(cluster: ClusterSnapshot): string {
  if (cluster.average_severity >= 0.92) {
    return 'critical';
  }
  if (cluster.average_severity >= 0.78) {
    return 'high';
  }
  if (cluster.average_severity >= 0.65) {
    return 'medium';
  }
  return 'low';
}

function getAnimatedStageIndex<T>(animationTick: number, stages: T[]): number {
  if (stages.length === 0) {
    return -1;
  }
  return Math.floor(animationTick / 700) % stages.length;
}

function buildPreparedOperatorTrace(
  event: VectorStreamEvent | null,
  activeRun: SageFlowDemoRunResult,
  traceStep: EventTraceStep | null,
): OperatorTraceRow[] {
  const snapshot = activeRun.final_snapshot;
  const eventId = event?.event_id ?? snapshot?.latest_event_id ?? 'waiting';
  const embeddingSize = event?.embedding?.length ?? 512;
  return [
    {
      stage: 'ingest',
      label: 'Event',
      before: event?.source ? formatSourceName(event.source) : 'prepared replay',
      after: eventId,
      delta: event ? `severity ${event.severity.toFixed(2)} · ${event.tags.length} tags` : 'waiting',
    },
    {
      stage: 'embed',
      label: 'Embed',
      before: 'raw public advisory',
      after: `${embeddingSize}d vector`,
      delta: dataModeLabelForPreparedEmbedding(activeRun),
    },
    {
      stage: 'join',
      label: 'Join',
      before: `${snapshot?.window_size ?? 0} records in window`,
      after: `${traceStep?.nearestNeighborIds.length ?? 0} nearest neighbors`,
      delta: `novelty ${traceStep?.noveltyScore.toFixed(3) ?? 'n/a'}`,
    },
    {
      stage: 'snapshot',
      label: 'Snapshot',
      before: `${snapshot?.cluster_count ?? 0} clusters`,
      after: traceStep ? `${traceStep.clusterId} · ${traceStep.clusterSize} events` : 'no active cluster',
      delta: `${Object.keys(snapshot?.source_breakdown ?? {}).length} sources represented`,
    },
    {
      stage: 'handoff',
      label: 'Contract',
      before: 'runtime state',
      after: 'snapshot/routing-ready JSON',
      delta: `${activeRun.insight_count} insights available`,
    },
  ];
}

function buildDisplayOutputs(
  dataMode: DataMode,
  pipeline: ApplicationPipeline,
  activeRun: SageFlowDemoRunResult,
): DisplayOutput[] {
  if (dataMode !== 'scenario' || pipeline.id === 'snapshot') {
    return activeRun.insights.map((insight) => ({
      id: insight.insight_id,
      title: insight.title,
      summary: insight.summary,
      tone: insight.severity,
      meta: `${insight.insight_type} · ${insight.related_cluster_id ?? 'no cluster'}`,
    }));
  }

  return pipeline.outcomes.map((outcome) => ({
    id: outcome.id,
    title: outcome.title,
    summary: outcome.detail,
    tone: outcome.tone,
    meta: pipeline.shortLabel,
  }));
}

function buildPreparedLlmResponse(
  activeRun: SageFlowDemoRunResult,
  currentEvent: VectorStreamEvent | null,
): LlmServiceResponse {
  const snapshot = activeRun.final_snapshot;
  const leadCluster = snapshot?.hot_clusters[0] ?? null;
  const evidenceIds = leadCluster?.member_ids.slice(0, 4) ?? (currentEvent ? [currentEvent.event_id] : []);
  const familyName = leadCluster?.top_tags.slice(0, 2).join(' / ') || currentEvent?.event_id || 'current event';

  return {
    service: 'Prepared contract preview',
    status: activeRun.insight_count > 0 ? 'prepared evidence contract' : 'waiting for evidence',
    headline: leadCluster ? `Explain ${familyName} with ${leadCluster.size} linked reports` : 'Waiting for a window contract',
    response: leadCluster
      ? `${leadCluster.cluster_id} links ${leadCluster.size} reports from ${Object.keys(leadCluster.source_breakdown).length} source classes. The response layer receives evidence ids, not raw runtime state.`
      : 'Start the replay to materialize a bounded contract.',
    next_actions: [
      'Summarize incident',
      'Draft mitigation list',
      'Route owner queue',
    ],
    evidence_ids: evidenceIds,
    contract_type: 'snapshot',
  };
}

function dataModeLabelForPreparedEmbedding(activeRun: SageFlowDemoRunResult): string {
  return activeRun.contracts?.length ? 'cached embedding contract' : 'prepared fixture embedding';
}

type StageRuntimeContext = {
  currentEventId: string;
  stateRecords: number;
  outputCount: number;
  neighborCount: number;
  noveltyScore: number | null;
  routeCount: number;
  criticalCount: number;
};

function getRuntimeMetric(metricKey: string, context: StageRuntimeContext): string {
  if (metricKey === 'current event source') {
    return context.currentEventId;
  }
  if (metricKey === 'active window source') {
    return `${context.stateRecords} records in window`;
  }
  if (metricKey === 'windowed vector join') {
    return `${context.neighborCount} join hits`;
  }
  if (metricKey === 'nearest neighbors') {
    return `${context.neighborCount} neighbors`;
  }
  if (metricKey === 'cluster + novelty') {
    return `${context.outputCount} outputs · novelty ${context.noveltyScore?.toFixed(3) ?? 'n/a'}`;
  }
  if (metricKey === 'filter hot candidates') {
    return `${context.stateRecords} candidates after filter`;
  }
  if (metricKey === 'bounded window') {
    return `${context.stateRecords} retained context records`;
  }
  if (metricKey === 'itopk context') {
    return `${context.routeCount} representative routes`;
  }
  if (metricKey === 'route evidence handoff') {
    return 'route / priority / sources';
  }
  if (metricKey === 'filter security candidates') {
    return `${context.stateRecords} security-tagged records scanned`;
  }
  if (metricKey === 'window join corroboration') {
    return `${context.criticalCount} escalations with evidence`;
  }
  if (metricKey === 'risk scoring') {
    return 'risk score -> severity';
  }
  if (metricKey === 'escalation signal') {
    return 'action / severity / neighbors';
  }
  return 'waiting';
}

function RuntimeStatGrid({ runtimeInfo }: { runtimeInfo: RuntimeInfo | null }) {
  return (
    <div className="runtime-stat-grid">
      <div>
        <span>graph</span>
        <strong>{runtimeInfo?.graph_id ?? 'not started'}</strong>
      </div>
      <div>
        <span>mode</span>
        <strong>{runtimeInfo?.mode.replace(/_/g, ' ') ?? 'idle'}</strong>
      </div>
      <div>
        <span>accepted</span>
        <strong>{runtimeInfo?.accepted_events ?? 0}</strong>
      </div>
      <div>
        <span>join pairs</span>
        <strong>{runtimeInfo?.emitted_pairs ?? 0}</strong>
      </div>
    </div>
  );
}

function LlmServicePanel({ response }: { response: LlmServiceResponse }) {
  return (
    <article className="panel llm-panel">
      <div className="section-head">
        <div>
          <p className="section-label">LLM Service</p>
          <h2>应用合同</h2>
        </div>
        <span className="panel-note">{response.status}</span>
      </div>
      <div className="llm-response-grid">
        <div className="llm-answer">
          <span>{response.service}</span>
          <strong>{response.headline}</strong>
          <p>{response.response || response.error || '配置 LLM API 后这里显示真实生成结果。'}</p>
          <div className="llm-meta-row">
            {response.model ? <span>{response.model}</span> : null}
            {typeof response.latency_ms === 'number' ? <span>{response.latency_ms.toFixed(1)} ms</span> : null}
            {response.prompt_hash ? <span>prompt {response.prompt_hash}</span> : null}
          </div>
        </div>
        <div className="llm-actions">
          <span>Controls</span>
          {response.next_actions.map((action) => (
            <div className="action-row" key={action}>
              {action}
            </div>
          ))}
        </div>
        <div className="llm-evidence">
          <span>{response.contract_type} contract evidence</span>
          <div className="tag-row compact">
            {response.evidence_ids.map((id) => (
              <span className="member-pill" key={id}>
                {id}
              </span>
            ))}
          </div>
        </div>
      </div>
    </article>
  );
}

function ExperimentPanel() {
  const mainVariant = VARIANT_COMPARISON[0];

  return (
    <article className="panel evidence-panel">
      <div className="section-head">
        <div>
          <p className="section-label">Evidence</p>
          <h2>实验数据</h2>
        </div>
        <span className="panel-note">same demo path</span>
      </div>

      <div className="scale-table">
        <div className="scale-row scale-head">
          <span>run</span>
          <span>events</span>
          <span>window</span>
          <span>clusters</span>
          <span>contracts</span>
          <span>wall</span>
          <span>rate</span>
        </div>
        {SCALE_EVIDENCE.map((row) => (
          <div className="scale-row" key={row.id}>
            <strong>{row.label}</strong>
            <span>{row.events.toLocaleString()}</span>
            <span>{row.activeWindow}</span>
            <span>{row.clusters}</span>
            <span>{row.contracts.toLocaleString()}</span>
            <span>{row.wallSeconds.toFixed(2)}s</span>
            <span>{row.throughputPerSec} ev/s</span>
          </div>
        ))}
      </div>

      <div className="evidence-summary">
        <div>
          <span>parameter check</span>
          <strong>{mainVariant.clusterCount} clusters / {mainVariant.insightCount} contracts</strong>
        </div>
        <div>
          <span>stress signal</span>
          <strong>bounded window remains inspectable at 2,400 events</strong>
        </div>
      </div>
    </article>
  );
}

function DataflowTrace({
  rows,
  currentEvent,
  activeRun,
  runtimeInfo,
  liveRunning,
}: {
  rows: OperatorTraceRow[];
  currentEvent: VectorStreamEvent | null;
  activeRun: SageFlowDemoRunResult;
  runtimeInfo: RuntimeInfo | null;
  liveRunning: boolean;
}) {
  const rowByStage = new Map(rows.map((row) => [row.stage, row]));
  const ingest = rowByStage.get('ingest');
  const embed = rowByStage.get('embed');
  const join = rowByStage.get('join');
  const snapshot = rowByStage.get('snapshot');
  const handoff = rowByStage.get('handoff');

  return (
    <article className="panel flow-panel">
      <div className="section-head">
        <div>
          <p className="section-label">Live Dataflow Trace</p>
          <h2>Pipeline</h2>
        </div>
        <span className={`flow-state ${liveRunning ? 'running' : 'idle'}`}>
          {liveRunning ? 'streaming' : 'prepared trace'}
        </span>
      </div>

      <div className="flow-lanes">
        <div className="flow-lane orchestration">
          <span className="lane-label">Orchestration + application layer</span>
          <div className="flow-node wide">
            <strong>01 Event</strong>
            <p>{currentEvent?.event_id ?? ingest?.after ?? 'waiting for input'}</p>
            <span>{ingest?.delta ?? 'public advisory, vendor note, or research record'}</span>
          </div>
          <div className="flow-node wide">
            <strong>02 Embed</strong>
            <p>{embed?.after ?? 'embedding pending'}</p>
            <span>{embed?.delta ?? 'embedding produced before runtime handoff'}</span>
          </div>
          <div className="flow-node wide">
            <strong>05 Contract</strong>
            <p>{snapshot?.after ?? `${activeRun.final_snapshot?.cluster_count ?? 0} clusters`}</p>
            <span>{handoff?.after ?? `${activeRun.insight_count} application outputs`}</span>
          </div>
        </div>

        <div className="flow-transfer">
          <span className="down">vector update</span>
          <span className="up">match evidence</span>
        </div>

        <div className="flow-lane runtime">
          <span className="lane-label">Vector runtime layer</span>
          <div className="flow-node runtime-node">
            <strong>03 Append</strong>
            <p>{runtimeInfo ? `${runtimeInfo.retained_left_records}/${runtimeInfo.retained_right_records} retained` : 'runtime not started'}</p>
            <span>state stays inside the running vector window</span>
          </div>
          <div className="flow-node runtime-node">
            <strong>04 Join</strong>
            <p>{join?.after ?? `${runtimeInfo?.emitted_pairs ?? 0} emitted pairs`}</p>
            <span>{join?.delta ?? 'pairs become evidence for the upper layer'}</span>
          </div>
        </div>
      </div>
    </article>
  );
}

function OperatorTraceTable({ rows }: { rows: OperatorTraceRow[] }) {
  if (!rows.length) {
    return <div className="empty-box compact-box">等待事件进入 pipeline。</div>;
  }

  return (
    <div className="operator-trace-list">
      {rows.map((row, index) => (
        <div className="operator-trace-row" key={`${row.stage}-${index}`}>
          <span className="operator-step">0{index + 1}</span>
          <div>
            <strong>{row.label}</strong>
            <p>{row.before}</p>
          </div>
          <div>
            <span>{row.after}</span>
            <p>{row.delta}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function App() {
  const [dataMode, setDataMode] = useState<DataMode>('scenario');
  const [selectedPipelineId, setSelectedPipelineId] = useState<ApplicationPipeline['id']>('snapshot');
  const [importedRun, setImportedRun] = useState<SageFlowDemoRunResult | null>(null);
  const [liveState, setLiveState] = useState<LiveDemoState | null>(null);
  const [animationTick, setAnimationTick] = useState(0);
  const [importMessage, setImportMessage] = useState('当前展示预置样例。');
  const [liveMessage, setLiveMessage] = useState('后端未连接。');

  const selectedPipeline =
    APPLICATION_PIPELINES.find((item) => item.id === selectedPipelineId) ?? APPLICATION_PIPELINES[0];
  const displayPipeline = dataMode === 'scenario' ? selectedPipeline : APPLICATION_PIPELINES[0];
  const activeRun = dataMode === 'live' ? liveState?.run_result ?? EMPTY_RUN_RESULT : importedRun ?? BASELINE_SCENARIO.runResult;
  const activeEvents = dataMode === 'live' ? liveState?.events ?? [] : BASELINE_SCENARIO.events;
  const currentEvent: VectorStreamEvent | null =
    dataMode === 'live'
      ? liveState?.current_response?.event ?? activeEvents[activeEvents.length - 1] ?? null
      : activeEvents[activeEvents.length - 1] ?? null;
  const displayOutputs = buildDisplayOutputs(dataMode, displayPipeline, activeRun);
  const visibleOutputs = displayOutputs.slice(0, dataMode === 'scenario' ? 6 : 8);
  const hiddenOutputCount = Math.max(displayOutputs.length - visibleOutputs.length, 0);
  const activeStageIndex =
    dataMode === 'live' && liveState?.running
      ? getAnimatedStageIndex(animationTick, displayPipeline.operatorStages)
      : activeRun.processed_event_count > 0 || dataMode === 'scenario'
        ? displayPipeline.operatorStages.length - 1
        : -1;
  const sourceEntries = Object.entries(activeRun.final_snapshot?.source_breakdown ?? {});
  const recentEvents = activeEvents.slice(-5).reverse();
  const modeMessage = dataMode === 'live' ? liveMessage : importMessage;
  const progressValue =
    dataMode === 'live'
      ? `${liveState?.current_step ?? 0}/${liveState?.total_steps ?? BASELINE_SCENARIO.events.length}`
      : String(displayPipeline.preparedMetrics.eventCount);
  const stateValue =
    dataMode === 'live' || dataMode === 'import'
      ? String(activeRun.final_snapshot?.window_size ?? 0)
      : String(displayPipeline.preparedMetrics.stateRecords);
  const outputValue =
    dataMode === 'live' || dataMode === 'import'
      ? String(activeRun.insight_count)
      : String(displayPipeline.preparedMetrics.outputCount);
  const latestValue =
    dataMode === 'live' || dataMode === 'import'
      ? activeRun.final_snapshot?.latest_event_id ?? 'n/a'
      : displayPipeline.preparedMetrics.currentToken;
  const runtimeContext: StageRuntimeContext = {
    currentEventId: currentEvent?.event_id ?? latestValue,
    stateRecords: Number(stateValue) || 0,
    outputCount: Number(outputValue) || 0,
    neighborCount: liveState?.current_response?.nearest_neighbors.length ?? 0,
    noveltyScore: liveState?.current_response?.novelty_score ?? null,
    routeCount: displayPipeline.outcomes.length,
    criticalCount: displayPipeline.outcomes.filter((item) => item.tone === 'critical').length,
  };
  const preparedTraceStep = BASELINE_SCENARIO.trace[BASELINE_SCENARIO.trace.length - 1] ?? null;
  const runtimeInfo = liveState?.runtime_info ?? liveState?.current_response?.runtime_info ?? null;
  const operatorTraceRows =
    dataMode === 'live'
      ? liveState?.operator_trace ?? liveState?.current_response?.operator_trace ?? []
      : buildPreparedOperatorTrace(currentEvent, activeRun, preparedTraceStep);
  const llmResponse =
    dataMode === 'live'
      ? liveState?.llm_response ?? liveState?.current_response?.llm_response ?? buildPreparedLlmResponse(activeRun, currentEvent)
      : buildPreparedLlmResponse(activeRun, currentEvent);

  useEffect(() => {
    if (dataMode !== 'live') {
      return undefined;
    }

    let cancelled = false;

    async function refresh() {
      try {
        const nextState = await fetchLiveState();
        if (cancelled) {
          return;
        }
        setLiveState(nextState);

        if (nextState.error) {
          setLiveMessage(`后端错误：${nextState.error}`);
        } else if (nextState.running) {
          setLiveMessage(`正在回放，第 ${nextState.current_step}/${nextState.total_steps} 条事件。`);
        } else if (nextState.completed) {
          setLiveMessage('回放完成，页面显示最终窗口状态。');
        } else {
          setLiveMessage('已连接后端，等待开始。');
        }
      } catch (error) {
        if (cancelled) {
          return;
        }
        const detail = error instanceof Error ? error.message : String(error);
        setLiveState(null);
        setLiveMessage(`无法连接后端：${detail}`);
      }
    }

    void refresh();
    const timerId = window.setInterval(() => {
      void refresh();
    }, 700);

    return () => {
      cancelled = true;
      window.clearInterval(timerId);
    };
  }, [dataMode]);

  useEffect(() => {
    if (dataMode !== 'live' || !liveState?.running) {
      return undefined;
    }

    const timerId = window.setInterval(() => {
      setAnimationTick((tick) => tick + 1);
    }, 350);

    return () => {
      window.clearInterval(timerId);
    };
  }, [dataMode, liveState?.running]);

  function clearImport() {
    setImportedRun(null);
    setDataMode('scenario');
    setImportMessage('当前展示预置样例。');
  }

  async function handleImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      const parsed = tryParseRunResult(JSON.parse(await file.text()));
      if (!parsed) {
        throw new Error('JSON 结构不是可识别的 demo result');
      }

      setImportedRun(parsed);
      setDataMode('import');
      setSelectedPipelineId('snapshot');
      setAnimationTick(0);
      setImportMessage(`已导入 ${file.name}。`);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      setImportMessage(`导入失败：${detail}`);
    } finally {
      event.target.value = '';
    }
  }

  async function handleStartLiveReplay() {
    setDataMode('live');
    setSelectedPipelineId('snapshot');
    setAnimationTick(0);
    setLiveMessage('正在启动回放...');

    try {
      await postLiveCommand('/api/live/reset', { frame_interval_ms: 900 });
      const state = await postLiveCommand('/api/live/start', { frame_interval_ms: 900 });
      setLiveState(state);
      setLiveMessage('回放已启动。');
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      setLiveMessage(`启动失败：${detail}`);
    }
  }

  async function handleResetLiveReplay() {
    setDataMode('live');
    setSelectedPipelineId('snapshot');
    try {
      const state = await postLiveCommand('/api/live/reset', { frame_interval_ms: 900 });
      setLiveState(state);
      setLiveMessage('回放已重置。');
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      setLiveMessage(`重置失败：${detail}`);
    }
  }

  return (
    <div className="app-shell">
      <header className="hero">
        <div className="hero-copy">
          <p className="eyebrow">BriskSnapshot</p>
          <h1>SageFlow-backed semantic windows</h1>
          <p className="hero-text">
            Replay public vulnerability events, maintain the vector window in SageFlow, and hand a bounded contract to SAGE applications.
          </p>
        </div>
        <div className="metric-grid">
          <MetricCard label="模式" value={dataMode === 'live' ? '实时回放' : dataMode === 'import' ? '导入结果' : '预置样例'} />
          <MetricCard label="输入进度" value={progressValue} />
          <MetricCard label="窗口记录" value={stateValue} />
          <MetricCard label="当前输出" value={outputValue} />
          <MetricCard label="最新事件" value={latestValue} wide />
        </div>
      </header>

      <section className="top-grid">
        <article className="panel control-panel">
          <div className="section-head">
            <div>
              <p className="section-label">Demo Control</p>
              <h2>控制</h2>
            </div>
            <span className={`status-badge ${dataMode}`}>{dataMode}</span>
          </div>
          <p className="status-copy">{modeMessage}</p>
          <div className="control-actions">
            <button className="primary-button" onClick={handleStartLiveReplay} type="button">
              开始实时回放
            </button>
            <button className="secondary-button" onClick={handleResetLiveReplay} type="button">
              重置回放
            </button>
            <label className="secondary-button upload-button">
              导入结果
              <input type="file" accept="application/json" onChange={handleImport} />
            </label>
            <button className="secondary-button" onClick={clearImport} type="button">
              预置样例
            </button>
          </div>
          <div className="status-strip">
            <div className="status-item">
              <span className={`live-dot ${liveState?.running ? 'running' : liveState?.completed ? 'done' : 'idle'}`} />
              <strong>{liveState?.running ? '运行中' : liveState?.completed ? '已完成' : '待机'}</strong>
            </div>
            <div className="status-item">
              <span>速率</span>
              <strong>{liveState?.performance.events_per_second.toFixed(2) ?? '0.00'} ev/s</strong>
            </div>
            <div className="status-item">
              <span>平均步耗时</span>
              <strong>{liveState?.performance.average_step_ms.toFixed(2) ?? '0.00'} ms</strong>
            </div>
          </div>
          <RuntimeStatGrid runtimeInfo={runtimeInfo} />
        </article>

        <article className="panel scenario-panel">
          <div className="section-head">
            <div>
              <p className="section-label">Application Scenarios</p>
              <h2>合同类型</h2>
            </div>
          </div>
          <div className="scenario-grid">
            {APPLICATION_PIPELINES.map((pipeline) => {
              const disabled = dataMode !== 'scenario' && !pipeline.liveCapable;
              const active = pipeline.id === displayPipeline.id;

              return (
                <button
                  key={pipeline.id}
                  type="button"
                  className={`scenario-card ${active ? 'active' : ''}`}
                  style={{ ['--scenario-accent' as string]: pipeline.accent }}
                  onClick={() => setSelectedPipelineId(pipeline.id)}
                  disabled={disabled}
                >
                  <div className="scenario-top">
                    <strong>{pipeline.label}</strong>
                    <span>{pipeline.liveCapable ? 'live' : 'prepared'}</span>
                  </div>
                  <p>{pipeline.summary}</p>
                  <div className="scenario-meta">
                    <span>{pipeline.runtimeContract}</span>
                    <span>{pipeline.outcomes[0]?.title}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </article>
      </section>

      <DataflowTrace
        rows={operatorTraceRows}
        currentEvent={currentEvent}
        activeRun={activeRun}
        runtimeInfo={runtimeInfo}
        liveRunning={dataMode === 'live' && Boolean(liveState?.running)}
      />

      <ExperimentPanel />

      <LlmServicePanel response={llmResponse} />

      <section className="main-grid">
        <article className="panel pipeline-panel">
          <div className="section-head">
            <div>
              <p className="section-label">Pipeline</p>
              <h2>{displayPipeline.label}</h2>
            </div>
            <span className="panel-note">
              {dataMode === 'live' ? `第 ${liveState?.current_step ?? 0}/${liveState?.total_steps ?? 0} 条事件` : '展示当前链路'}
            </span>
          </div>
          <div className="stage-list">
            {displayPipeline.operatorStages.map((stage, index) => {
              const status =
                activeStageIndex < 0
                  ? 'pending'
                  : index < activeStageIndex
                    ? 'done'
                    : index === activeStageIndex
                      ? 'active'
                      : dataMode === 'live' && liveState?.running
                        ? 'pending'
                        : 'done';

              return (
                <StageCard
                  key={stage.id}
                  index={index}
                  stage={stage}
                  status={status}
                  animationTick={animationTick}
                  liveRunning={dataMode === 'live' && Boolean(liveState?.running)}
                  runtimeContext={runtimeContext}
                />
              );
            })}
          </div>
        </article>

        <article className="panel monitor-panel">
          <div className="section-head">
            <div>
              <p className="section-label">Runtime View</p>
              <h2>当前事件</h2>
            </div>
            <span className="panel-note">{currentEvent?.event_id ?? '暂无事件'}</span>
          </div>

          <div className="current-event-card">
            <div className="current-event-head">
              <strong>{currentEvent?.event_id ?? 'waiting'}</strong>
              <span>{currentEvent ? formatSourceName(currentEvent.source) : 'no source'}</span>
            </div>
            <p>{currentEvent?.summary ?? '开始回放后，这里会显示当前处理的事件。'}</p>
            <div className="current-event-meta">
              <span>severity {currentEvent ? formatPercent(currentEvent.severity) : '0%'}</span>
              <span>
                {liveState?.current_response
                  ? `step ${liveState.current_response.step_duration_ms.toFixed(2)} ms`
                  : dataMode === 'live'
                    ? '等待后端返回当前步'
                    : '预置样例'}
              </span>
            </div>
            {currentEvent ? (
              <div className="tag-row">
                {currentEvent.tags.map((tag) => (
                  <span className="tag-pill" key={tag}>
                    {tag}
                  </span>
                ))}
              </div>
            ) : null}
          </div>

          <div className="feed-list">
            <div className="operator-delta-card">
              <div className="operator-delta-head">
                <strong>本步状态变化</strong>
                <span>{runtimeInfo?.mode.replace(/_/g, ' ') ?? (dataMode === 'live' ? 'waiting' : 'prepared')}</span>
              </div>
              <OperatorTraceTable rows={operatorTraceRows} />
            </div>
            {recentEvents.length > 0 ? (
              recentEvents.map((event) => (
                <div className="feed-item" key={event.event_id}>
                  <div>
                    <strong>{event.event_id}</strong>
                    <span>{formatSourceName(event.source)}</span>
                  </div>
                  <p>{event.summary}</p>
                </div>
              ))
            ) : (
              <div className="empty-box">开始回放后，这里会滚动显示最近进入窗口的事件。</div>
            )}
          </div>
        </article>
      </section>

      <section className="bottom-grid">
        <article className="panel snapshot-panel">
          <div className="section-head">
            <div>
              <p className="section-label">Snapshot</p>
              <h2>窗口状态</h2>
            </div>
            <span className="panel-note">{activeRun.final_snapshot?.generated_at ?? 'n/a'}</span>
          </div>

          <div className="snapshot-summary">
            {sourceEntries.map(([source, count]) => (
              <div className="source-chip" key={source}>
                <span>{formatSourceName(source)}</span>
                <strong>{count}</strong>
              </div>
            ))}
          </div>

          <div className="cluster-list">
            {(activeRun.final_snapshot?.hot_clusters ?? []).map((cluster) => (
              <ClusterCard cluster={cluster} key={cluster.cluster_id} />
            ))}
            {(activeRun.final_snapshot?.hot_clusters ?? []).length === 0 ? (
              <div className="empty-box">还没有可展示的窗口快照。</div>
            ) : null}
          </div>
        </article>

        <article className="panel output-panel">
          <div className="section-head">
            <div>
              <p className="section-label">Outputs</p>
              <h2>{displayPipeline.label} 输出</h2>
            </div>
            <span className="panel-note">{displayOutputs.length} items</span>
          </div>

          <div className="output-list">
            {displayOutputs.length > 0 ? (
              visibleOutputs.map((item) => (
                <OutputCard item={item} key={item.id} />
              ))
            ) : (
              <div className="empty-box">当前还没有输出。</div>
            )}
            {hiddenOutputCount > 0 ? (
              <div className="empty-box compact-box">
                {hiddenOutputCount} 条同类输出已折叠。
              </div>
            ) : null}
          </div>
        </article>
      </section>
    </div>
  );
}

function MetricCard({
  label,
  value,
  wide = false,
}: {
  label: string;
  value: string;
  wide?: boolean;
}) {
  return (
    <div className={`metric-card ${wide ? 'wide' : ''}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function StageCard({
  index,
  stage,
  status,
  animationTick,
  liveRunning,
  runtimeContext,
}: {
  index: number;
  stage: RuntimePipelineStage;
  status: 'pending' | 'active' | 'done';
  animationTick: number;
  liveRunning: boolean;
  runtimeContext: StageRuntimeContext;
}) {
  const runtimeSubstageIndex =
    status === 'pending'
      ? -1
      : status === 'done'
        ? (stage.runtimeOps?.length ?? 1) - 1
        : getAnimatedStageIndex(animationTick, stage.runtimeOps ?? []);

  const runtimeIndexByKey = new Map((stage.runtimeOps ?? []).map((runtimeOp, runtimeIndex) => [runtimeOp, runtimeIndex]));
  const graphRows = stage.runtimeGraph
    ? Array.from(new Set(stage.runtimeGraph.nodes.map((node) => node.row))).sort((left, right) => left - right)
    : [];

  return (
    <div className={`stage-card ${status}`}>
      <div className="stage-head">
        <div>
          <span className="stage-index">0{index + 1}</span>
          <strong>{stage.title}</strong>
        </div>
        <span className="stage-kind">{stage.kind}</span>
      </div>
      <p>{stage.detail}</p>
      {stage.runtimeGraph ? (
        <div className="runtime-graph">
          <p className="runtime-graph-note">{stage.runtimeGraph.note}</p>
          {graphRows.map((rowNumber, rowIndex) => {
            const rowNodes = stage.runtimeGraph?.nodes.filter((node) => node.row === rowNumber) ?? [];
            const rowNodeIds = new Set(rowNodes.map((node) => node.id));
            const outgoingEdges = stage.runtimeGraph?.edges.filter((edge) => rowNodeIds.has(edge.from)) ?? [];

            return (
              <div className="runtime-graph-block" key={rowNumber}>
                <div className="runtime-graph-row">
                  {rowNodes.map((node) => {
                    const runtimeIndex = runtimeIndexByKey.get(node.metricKey ?? node.title) ?? 0;
                    const runtimeStatus =
                      runtimeSubstageIndex < 0
                        ? 'pending'
                        : runtimeIndex < runtimeSubstageIndex
                          ? 'done'
                          : runtimeIndex === runtimeSubstageIndex
                            ? 'active'
                            : liveRunning
                              ? 'pending'
                              : 'done';

                    return (
                      <div className={`runtime-graph-node lane-${node.lane} ${runtimeStatus}`} key={node.id}>
                        <div className="runtime-substage-head">
                          <span className={`status-dot ${runtimeStatus}`} />
                          <span>0{runtimeIndex + 1}</span>
                        </div>
                        <strong>{node.title}</strong>
                        <p>{node.detail}</p>
                        <span className="runtime-node-metric">
                          {getRuntimeMetric(node.metricKey ?? node.title, runtimeContext)}
                        </span>
                      </div>
                    );
                  })}
                </div>
                {rowIndex < graphRows.length - 1 && outgoingEdges.length > 0 ? (
                  <div className="runtime-graph-flow" aria-label="Runtime graph flow labels">
                    {outgoingEdges.map((edge) => (
                      <span className="runtime-flow-chip" key={`${edge.from}-${edge.to}`}>
                        {edge.label}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : stage.runtimeOps?.length ? (
        <div className="runtime-pill-row">
          {stage.runtimeOps.map((runtimeOp) => (
            <span className="runtime-pill" key={runtimeOp}>
              {runtimeOp}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ClusterCard({ cluster }: { cluster: ClusterSnapshot }) {
  return (
    <div className={`cluster-card ${clusterTone(cluster)}`}>
      <div className="cluster-head">
        <div>
          <strong>{cluster.cluster_id}</strong>
          <span>{cluster.size} events</span>
        </div>
        <span>{formatPercent(cluster.average_severity)}</span>
      </div>
      <div className="cluster-members">
        {cluster.member_ids.map((member) => (
          <span className="member-pill" key={member}>
            {member}
          </span>
        ))}
      </div>
      <div className="tag-row compact">
        {cluster.top_tags.map((tag) => (
          <span className="tag-pill" key={tag}>
            {tag}
          </span>
        ))}
      </div>
    </div>
  );
}

function OutputCard({ item }: { item: DisplayOutput }) {
  return (
    <div className={`output-card ${item.tone}`}>
      <div className="output-head">
        <strong>{item.title}</strong>
        <span>{item.meta}</span>
      </div>
      <p>{item.summary}</p>
    </div>
  );
}

export default App;

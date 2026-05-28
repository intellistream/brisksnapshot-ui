import { useMemo, useState } from 'react';
import {
  activeWindowRecords,
  streamLeftRecords,
  streamRightRecords,
} from '../lib/demoTransforms';
import { formatCount, formatNumber, UNAVAILABLE } from '../lib/formatters';
import type { ClusterSnapshot, LiveCurrentResponse, RuntimeInfo } from '../types';

type RuntimeOperator = {
  id: string;
  label: string;
  metric: string;
  submetric?: string;
  detail: string;
  active: boolean;
};

type BoundaryDetail = {
  title: string;
  body: string;
  rows: Array<{ label: string; value: string | number | null | undefined }>;
};

type SageFlowZoomPipelineProps = {
  zoomed: boolean;
  runtimeInfo: RuntimeInfo | null;
  currentResponse: LiveCurrentResponse | null;
  currentCluster: ClusterSnapshot | null;
  pairDelta: number | null;
  showRuntimeCounters: boolean;
  onCollapse: () => void;
};

export function SageFlowZoomPipeline({
  zoomed,
  runtimeInfo,
  currentResponse,
  currentCluster,
  pairDelta,
  showRuntimeCounters,
  onCollapse,
}: SageFlowZoomPipelineProps) {
  const [selectedOperatorId, setSelectedOperatorId] = useState('similarity-join');
  const currentSide = currentResponse?.event.side ?? (currentResponse?.event.metadata?.stream_side as string | undefined);
  const currentEventId = currentResponse?.event.event_id;
  const laneCards = useMemo<RuntimeOperator[]>(
    () => [
      {
        id: 'left-append',
        label: 'Left Replay Lane',
        metric: `${formatCount(streamLeftRecords(runtimeInfo))} records`,
        submetric: currentSide === 'left' && currentEventId ? `latest source ${currentEventId}` : 'not latest source side',
        detail: 'Replay-side provenance for events marked left before they enter the semantic window.',
        active: currentSide === 'left',
      },
      {
        id: 'window-state',
        label: 'Semantic Window',
        metric: `${formatCount(activeWindowRecords(runtimeInfo))} retained records`,
        submetric: `configured capacity ${formatCount(runtimeInfo?.window_size)} records`,
        detail: 'Bounded semantic state retained by the runtime, not a count of window instances.',
        active: Boolean(currentResponse),
      },
      {
        id: 'right-append',
        label: 'Right Replay Lane',
        metric: `${formatCount(streamRightRecords(runtimeInfo))} records`,
        submetric: currentSide === 'right' && currentEventId ? `latest source ${currentEventId}` : 'not latest source side',
        detail: 'Replay-side provenance for events marked right before they enter the semantic window.',
        active: currentSide === 'right',
      },
    ],
    [currentEventId, currentResponse, currentSide, runtimeInfo],
  );

  const operators = useMemo<RuntimeOperator[]>(
    () => [
      {
        id: 'similarity-join',
        label: 'Similarity Join',
        metric: `${formatCount(currentResponse?.nearest_neighbors.length)} neighbors`,
        detail: 'Current event probes the semantic window for nearest evidence.',
        active: Boolean(currentResponse?.nearest_neighbors.length),
      },
      {
        id: 'pair-emission',
        label: 'Pair Emission',
        metric:
          typeof pairDelta === 'number'
            ? `${formatCount(runtimeInfo?.emitted_pairs)} total / +${formatCount(pairDelta)}`
            : `${formatCount(runtimeInfo?.emitted_pairs)} total`,
        detail: 'Emitted pairs are the runtime handoff boundary for evidence aggregation.',
        active: Boolean(pairDelta && pairDelta > 0),
      },
      {
        id: 'cluster-update',
        label: 'Cluster Update',
        metric: currentCluster ? `${currentCluster.cluster_id} / ${currentCluster.size} records` : UNAVAILABLE,
        detail: 'Pairs fold into evidence clusters with source breakdown and member ids.',
        active: Boolean(currentCluster),
      },
      {
        id: 'snapshot-export',
        label: 'Snapshot Export',
        metric: currentResponse?.snapshot_contract?.contract_id ?? currentResponse?.window_snapshot.latest_event_id ?? UNAVAILABLE,
        detail: 'The upper layer receives a bounded contract instead of raw window internals.',
        active: Boolean(currentResponse?.snapshot_contract),
      },
    ],
    [
      currentCluster,
      currentResponse,
      pairDelta,
      runtimeInfo,
    ],
  );

  const selectedOperator =
    [...laneCards, ...operators].find((operator) => operator.id === selectedOperatorId) ?? operators[0];
  const selectedDetail = buildBoundaryDetail({
    selectedOperator,
    currentCluster,
    currentEventId,
    currentResponse,
    currentSide,
    pairDelta,
    runtimeInfo,
    showRuntimeCounters,
  });

  return (
    <section className={`console-section runtime-section ${zoomed ? 'zoomed' : ''}`}>
      <div className="section-heading">
        <div>
          <p className="section-label">Semantic Runtime Zoom View</p>
          <h2>Visible Operator Boundary</h2>
        </div>
        {zoomed ? (
          <button className="secondary-button" onClick={onCollapse} type="button">
            Collapse to Global Pipeline
          </button>
        ) : (
          <span className="section-badge">runtime lens</span>
        )}
      </div>

      <div className="runtime-layout">
        <div className="runtime-lens" aria-label="Semantic runtime operator graph">
          <div className="runtime-legend">
            <span>
              <i className="legend-swatch active" aria-hidden="true" />
              green fill = touched by latest replay step
            </span>
            <span>
              <i className="legend-swatch selected" aria-hidden="true" />
              black outline = selected boundary
            </span>
          </div>

          <div className="runtime-lane-strip">
            {laneCards.map((operator) => (
              <button
                className={`lane-summary ${operator.active ? 'active' : ''} ${
                  selectedOperator.id === operator.id ? 'selected' : ''
                }`}
                key={operator.id}
                onClick={() => setSelectedOperatorId(operator.id)}
                type="button"
              >
                <span>{operator.label}</span>
                <strong>{operator.metric}</strong>
                {operator.submetric ? <em>{operator.submetric}</em> : null}
              </button>
            ))}
          </div>

          <div className="runtime-flow-rail">
            {operators.map((operator, index) => (
              <button
                className={`runtime-flow-node ${operator.active ? 'active' : ''} ${
                  selectedOperator.id === operator.id ? 'selected' : ''
                }`}
                key={operator.id}
                onClick={() => setSelectedOperatorId(operator.id)}
                type="button"
              >
                <span>{operator.label}</span>
                <strong>{operator.metric}</strong>
                {operator.submetric ? <em>{operator.submetric}</em> : null}
                {index < operators.length - 1 ? <i aria-hidden="true" /> : null}
              </button>
            ))}
          </div>
          <div className="boundary-detail-bar">
            <div className="boundary-detail-copy">
              <span className="inspector-kicker">selected boundary</span>
              <h3>{selectedDetail.title}</h3>
              <p>{selectedDetail.body}</p>
            </div>
            <div className="boundary-fact-row">
              {selectedDetail.rows.map((row) => (
                <Counter key={row.label} label={row.label} value={row.value} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function buildBoundaryDetail({
  selectedOperator,
  currentCluster,
  currentEventId,
  currentResponse,
  currentSide,
  pairDelta,
  runtimeInfo,
  showRuntimeCounters,
}: {
  selectedOperator: RuntimeOperator;
  currentCluster: ClusterSnapshot | null;
  currentEventId: string | undefined;
  currentResponse: LiveCurrentResponse | null;
  currentSide: string | undefined;
  pairDelta: number | null;
  runtimeInfo: RuntimeInfo | null;
  showRuntimeCounters: boolean;
}): BoundaryDetail {
  if (selectedOperator.id === 'left-append' || selectedOperator.id === 'right-append') {
    const side = selectedOperator.id === 'left-append' ? 'left' : 'right';
    const laneRecords = side === 'left' ? streamLeftRecords(runtimeInfo) : streamRightRecords(runtimeInfo);
    return {
      title: `${side === 'left' ? 'Left' : 'Right'} Replay Lane`,
      body:
        'This lane is the replay/source-side label for the latest public event. It is not a separate generator stage; it tells the console which side of the input stream produced the event before the semantic window is updated.',
      rows: [
        { label: 'latest_side', value: currentSide ?? UNAVAILABLE },
        { label: 'current_event', value: currentEventId ?? UNAVAILABLE },
        { label: `${side}_lane_records`, value: laneRecords },
      ],
    };
  }

  if (selectedOperator.id === 'window-state') {
    return {
      title: 'Semantic Window State',
      body:
        'This is the bounded retained evidence state. The number is records currently available for semantic comparison, while capacity is the selected window size.',
      rows: [
        { label: 'retained_records', value: activeWindowRecords(runtimeInfo) },
        { label: 'window_capacity', value: runtimeInfo?.window_size },
        { label: 'accepted_events', value: runtimeInfo?.accepted_events },
      ],
    };
  }

  if (selectedOperator.id === 'similarity-join') {
    return {
      title: 'Similarity Join Probe',
      body:
        'The current event probes retained window records and returns nearest neighbors. Method and threshold belong to this operator boundary and come from live runtime_info.',
      rows: [
        { label: 'join_method', value: runtimeInfo?.join_method },
        { label: 'threshold', value: runtimeInfo?.similarity_threshold },
        { label: 'neighbors', value: currentResponse?.nearest_neighbors.length },
        ...(showRuntimeCounters ? [{ label: 'parallelism', value: runtimeInfo?.parallelism }] : []),
      ],
    };
  }

  if (selectedOperator.id === 'pair-emission') {
    return {
      title: 'Pair Emission Boundary',
      body:
        'This is the handoff from runtime matching into evidence aggregation. It changes only when the join emits new semantic pairs.',
      rows: [
        { label: 'emitted_pairs', value: runtimeInfo?.emitted_pairs },
        { label: 'pair_delta', value: typeof pairDelta === 'number' ? pairDelta : UNAVAILABLE },
        ...(showRuntimeCounters ? [{ label: 'accepted_events', value: runtimeInfo?.accepted_events }] : []),
      ],
    };
  }

  if (selectedOperator.id === 'cluster-update') {
    return {
      title: 'Cluster Update',
      body:
        'Join pairs are folded into evidence clusters. This boundary explains what aggregate state changed before a contract is exported.',
      rows: [
        { label: 'cluster_id', value: currentCluster?.cluster_id },
        { label: 'cluster_size', value: currentCluster?.size },
        { label: 'source_classes', value: Object.keys(currentCluster?.source_breakdown ?? {}).length },
      ],
    };
  }

  return {
    title: 'Snapshot Export',
    body:
      'The runtime state is exported as a bounded contract for the upper AI pipeline. This is the traceable evidence handoff, not raw hidden context.',
    rows: [
      { label: 'contract_id', value: currentResponse?.snapshot_contract?.contract_id },
      { label: 'latest_event', value: currentResponse?.window_snapshot.latest_event_id },
      { label: 'evidence_ids', value: currentResponse?.snapshot_contract?.evidence_ids?.length },
    ],
  };
}

function Counter({ label, value }: { label: string; value: string | number | null | undefined }) {
  const displayValue =
    typeof value === 'number' ? formatNumber(value, Number.isInteger(value) ? 0 : 3) : value || UNAVAILABLE;

  return (
    <div className="counter-cell">
      <span>{label}</span>
      <strong>{displayValue}</strong>
    </div>
  );
}

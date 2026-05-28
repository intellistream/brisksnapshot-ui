import type {
  ClusterSnapshot,
  LlmServiceResponse,
  NearestNeighbor,
  RuntimeInfo,
  SageFlowDemoRunResult,
  SnapshotContract,
  VectorStreamEvent,
} from '../types';

export function findClusterForEvent(
  clusters: ClusterSnapshot[],
  eventId: string | undefined,
): ClusterSnapshot | null {
  if (!eventId) {
    return null;
  }
  return clusters.find((cluster) => cluster.member_ids.includes(eventId)) ?? null;
}

export function annotatePreparedEvents(
  events: VectorStreamEvent[],
  clusters: ClusterSnapshot[],
): VectorStreamEvent[] {
  return events.map((event) => ({
    ...event,
    side: event.metadata?.stream_side as string | undefined,
    cluster_id: findClusterForEvent(clusters, event.event_id)?.cluster_id,
  }));
}

export function buildPreparedContract(
  activeRun: SageFlowDemoRunResult,
  currentEvent: VectorStreamEvent | null,
  events: VectorStreamEvent[],
): SnapshotContract | null {
  const snapshot = activeRun.final_snapshot;
  if (!snapshot || !snapshot.hot_clusters.length) {
    return null;
  }

  const cluster =
    findClusterForEvent(snapshot.hot_clusters, currentEvent?.event_id) ?? snapshot.hot_clusters[0];
  const eventById = new Map(events.map((event) => [event.event_id, event]));
  const queryEvent = currentEvent ?? eventById.get(cluster.member_ids[0]);
  if (!queryEvent) {
    return null;
  }

  const neighbors: NearestNeighbor[] = cluster.member_ids
    .filter((eventId) => eventId !== queryEvent.event_id)
    .map((eventId) => {
      const neighborEvent = eventById.get(eventId);
      return {
        event_id: eventId,
        source: neighborEvent?.source ?? 'prepared',
        similarity: Number.NaN,
        summary: neighborEvent?.summary ?? 'Prepared fallback member from the evidence cluster.',
        relation: 'prepared_cluster_member',
        cluster_id: cluster.cluster_id,
      };
    });

  return {
    contract_id: `prepared-${cluster.cluster_id}`,
    contract_type: 'prepared_snapshot_fallback',
    latest_event_id: snapshot.latest_event_id,
    query_event: queryEvent,
    neighbors,
    cluster,
    runtime: null,
    evidence_ids: [queryEvent.event_id, ...neighbors.map((neighbor) => neighbor.event_id)],
  };
}

export function buildPreparedLlmResponse(contract: SnapshotContract | null): LlmServiceResponse {
  const cluster = contract?.cluster;
  const evidenceIds = contract?.evidence_ids ?? [];

  return {
    service: 'Prepared fallback',
    status: 'fallback output, not paper evidence',
    headline: cluster
      ? `${cluster.cluster_id}: ${cluster.size} bounded evidence records`
      : 'Waiting for a bounded evidence contract',
    response: cluster
      ? `${cluster.cluster_id} is a prepared fallback contract with ${cluster.size} member events. It is useful for UI continuity, but live backend output takes precedence for paper evidence.`
      : 'No prepared contract is available.',
    next_actions: ['Use live replay for paper evidence', 'Inspect contract JSON', 'Trace evidence ids back to events'],
    evidence_ids: evidenceIds,
    contract_type: contract?.contract_type ?? 'prepared_snapshot_fallback',
    contract: contract ?? undefined,
    template_fallback: true,
  };
}

export function contractEvidenceIds(
  contract: SnapshotContract | null | undefined,
  llmResponse: LlmServiceResponse | null | undefined,
): string[] {
  const fromContract = contract?.evidence_ids;
  if (fromContract?.length) {
    return fromContract;
  }
  if (llmResponse?.evidence_ids.length) {
    return llmResponse.evidence_ids;
  }
  const ids = [
    contract?.query_event?.event_id,
    ...(contract?.neighbors?.map((neighbor) => neighbor.event_id) ?? []),
  ].filter((value): value is string => Boolean(value));
  return Array.from(new Set(ids));
}

export function queueLeft(runtimeInfo: RuntimeInfo | null | undefined): number | undefined {
  return runtimeInfo?.queue_left_size ?? runtimeInfo?.queued_left_records;
}

export function queueRight(runtimeInfo: RuntimeInfo | null | undefined): number | undefined {
  return runtimeInfo?.queue_right_size ?? runtimeInfo?.queued_right_records;
}

export function retainedRecords(runtimeInfo: RuntimeInfo | null | undefined): number | undefined {
  const left = runtimeInfo?.retained_left_records;
  const right = runtimeInfo?.retained_right_records;
  if (typeof left !== 'number' && typeof right !== 'number') {
    return undefined;
  }
  return (left ?? 0) + (right ?? 0);
}

export function streamLeftRecords(runtimeInfo: RuntimeInfo | null | undefined): number | undefined {
  return runtimeInfo?.stream_left_records ?? runtimeInfo?.retained_left_records;
}

export function streamRightRecords(runtimeInfo: RuntimeInfo | null | undefined): number | undefined {
  return runtimeInfo?.stream_right_records ?? runtimeInfo?.retained_right_records;
}

export function activeWindowRecords(runtimeInfo: RuntimeInfo | null | undefined): number | undefined {
  return runtimeInfo?.active_window_records ?? retainedRecords(runtimeInfo);
}

export function sourceCoverage(clusters: ClusterSnapshot[]): number {
  const sources = new Set<string>();
  clusters.forEach((cluster) => {
    Object.keys(cluster.source_breakdown).forEach((source) => sources.add(source));
  });
  return sources.size;
}

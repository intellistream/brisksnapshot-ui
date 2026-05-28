import { useState } from 'react';
import { formatPercent, formatSourceName, severityClass, truncateMiddle, UNAVAILABLE } from '../lib/formatters';
import type { ClusterSnapshot, NearestNeighbor, VectorStreamEvent } from '../types';

type ClusterEvidencePanelProps = {
  clusters: ClusterSnapshot[];
  events: VectorStreamEvent[];
  nearestNeighbors: NearestNeighbor[];
  selectedEvidenceId: string | null;
  pinnedClusterId: string | null;
  onPinCluster: (clusterId: string | null) => void;
  onEvidenceClick: (eventId: string) => void;
};

export function ClusterEvidencePanel({
  clusters,
  events,
  nearestNeighbors,
  selectedEvidenceId,
  pinnedClusterId,
  onPinCluster,
  onEvidenceClick,
}: ClusterEvidencePanelProps) {
  const [expandedClusterIds, setExpandedClusterIds] = useState<Set<string>>(() => new Set());
  const eventById = new Map(events.map((event) => [event.event_id, event]));
  const displayedClusters = pinnedClusterId
    ? clusters.filter((cluster) => cluster.cluster_id === pinnedClusterId)
    : clusters;

  function toggleExpanded(clusterId: string) {
    setExpandedClusterIds((previous) => {
      const next = new Set(previous);
      if (next.has(clusterId)) {
        next.delete(clusterId);
      } else {
        next.add(clusterId);
      }
      return next;
    });
  }

  return (
    <section className="evidence-pane cluster-pane">
      <div className="pane-heading">
        <div>
          <p className="section-label">Cluster / Evidence View</p>
          <h3>Evidence Clusters</h3>
        </div>
        {pinnedClusterId ? (
          <button className="secondary-button small-button" onClick={() => onPinCluster(null)} type="button">
            Clear Pin
          </button>
        ) : (
          <span className="section-badge">{clusters.length} clusters</span>
        )}
      </div>

      <div className="cluster-grid">
        {displayedClusters.map((cluster) => {
          const totalSources = Object.values(cluster.source_breakdown).reduce((sum, value) => sum + value, 0);
          const representativeNeighbors = nearestNeighbors.filter((neighbor) =>
            cluster.member_ids.includes(neighbor.event_id),
          );
          const newestEvent =
            cluster.member_ids
              .map((memberId) => eventById.get(memberId))
              .filter((event): event is VectorStreamEvent => Boolean(event))
              .sort((left, right) => right.timestamp.localeCompare(left.timestamp))[0] ?? null;
          const expanded = expandedClusterIds.has(cluster.cluster_id);

          return (
            <article className={`cluster-tile ${severityClass(cluster.average_severity)}`} key={cluster.cluster_id}>
              <div className="cluster-tile-head">
                <div>
                  <strong>{cluster.cluster_id}</strong>
                  <span>{cluster.size} members</span>
                </div>
                <button className="text-button" onClick={() => onPinCluster(cluster.cluster_id)} type="button">
                  Pin
                </button>
              </div>
              <div className="cluster-metrics">
                <div>
                  <span>avg severity</span>
                  <strong>{formatPercent(cluster.average_severity, 1)}</strong>
                </div>
                <div>
                  <span>newest</span>
                  <strong title={newestEvent?.event_id}>{newestEvent ? truncateMiddle(newestEvent.event_id, 22) : UNAVAILABLE}</strong>
                </div>
              </div>

              <div className="source-stack" aria-label="source breakdown">
                {Object.entries(cluster.source_breakdown).map(([source, count]) => (
                  <span
                    key={source}
                    style={{ flexGrow: Math.max(count, 1), flexBasis: `${Math.max((count / Math.max(totalSources, 1)) * 100, 8)}%` }}
                    title={`${formatSourceName(source)}: ${count}`}
                  />
                ))}
              </div>
              <div className="chip-row">
                {Object.entries(cluster.source_breakdown).map(([source, count]) => (
                  <span className="source-chip" key={source}>
                    {formatSourceName(source)} {count}
                  </span>
                ))}
              </div>
              <div className="chip-row">
                {cluster.top_tags.map((tag) => (
                  <span className="tag-chip" key={tag}>
                    {tag}
                  </span>
                ))}
              </div>

              <button className="text-button expand-button" onClick={() => toggleExpanded(cluster.cluster_id)} type="button">
                {expanded ? 'Hide member ids' : 'Show member ids'}
              </button>
              {expanded ? (
                <div className="member-grid">
                  {cluster.member_ids.map((memberId) => (
                    <button
                      className={`member-chip ${memberId === selectedEvidenceId ? 'highlighted' : ''}`}
                      key={memberId}
                      onClick={() => onEvidenceClick(memberId)}
                      title={memberId}
                      type="button"
                    >
                      {truncateMiddle(memberId, 26)}
                    </button>
                  ))}
                </div>
              ) : null}

              <div className="representative-neighbors">
                <span>representative neighbors</span>
                <strong>
                  {representativeNeighbors.length
                    ? representativeNeighbors.map((neighbor) => truncateMiddle(neighbor.event_id, 18)).join(', ')
                    : UNAVAILABLE}
                </strong>
              </div>
            </article>
          );
        })}
        {displayedClusters.length === 0 ? <div className="empty-state">No evidence clusters available.</div> : null}
      </div>
    </section>
  );
}

import { formatPercent, formatSourceName, truncateMiddle, UNAVAILABLE } from '../lib/formatters';
import type { NearestNeighbor } from '../types';

type NeighborEvidencePanelProps = {
  neighbors: NearestNeighbor[];
  contractEvidenceIds: string[];
  selectedEvidenceId: string | null;
  onEvidenceClick: (eventId: string) => void;
};

export function NeighborEvidencePanel({
  neighbors,
  contractEvidenceIds,
  selectedEvidenceId,
  onEvidenceClick,
}: NeighborEvidencePanelProps) {
  const evidenceSet = new Set(contractEvidenceIds);

  return (
    <section className="evidence-pane neighbor-pane">
      <div className="pane-heading">
        <div>
          <p className="section-label">Neighbor Evidence View</p>
          <h3>Nearest / Cluster Evidence</h3>
        </div>
        <span className="section-badge">{neighbors.length} rows</span>
      </div>

      <div className="neighbor-list">
        {neighbors.map((neighbor) => {
          const included = evidenceSet.has(neighbor.event_id);
          return (
            <button
              className={`neighbor-row ${included ? 'included' : ''} ${
                selectedEvidenceId === neighbor.event_id ? 'highlighted' : ''
              }`}
              key={neighbor.event_id}
              onClick={() => onEvidenceClick(neighbor.event_id)}
              type="button"
            >
              <div>
                <strong title={neighbor.event_id}>{truncateMiddle(neighbor.event_id, 30)}</strong>
                <span>{formatSourceName(neighbor.source)}</span>
              </div>
              <div>
                <span>similarity</span>
                <strong>{formatPercent(neighbor.similarity, 2)}</strong>
              </div>
              <p>{neighbor.summary || UNAVAILABLE}</p>
              <em>
                {neighbor.relation ?? 'neighbor'}{neighbor.cluster_id ? ` · ${neighbor.cluster_id}` : ''} ·{' '}
                {included ? 'included in contract' : 'not in contract'}
              </em>
            </button>
          );
        })}
        {neighbors.length === 0 ? (
          <div className="empty-state">No nearest, contract, or cluster-member evidence is available yet.</div>
        ) : null}
      </div>
    </section>
  );
}

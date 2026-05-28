import { formatPercent, formatSourceName, severityClass, truncateMiddle, UNAVAILABLE } from '../lib/formatters';
import type { VectorStreamEvent } from '../types';

type EventStreamTableProps = {
  events: VectorStreamEvent[];
  currentEventId: string | null;
  selectedEvidenceId: string | null;
  sourceFilter: string;
  severityFilter: string;
  availableSources: string[];
  onSourceFilterChange: (value: string) => void;
  onSeverityFilterChange: (value: string) => void;
  onEvidenceClick: (eventId: string) => void;
};

export function EventStreamTable({
  events,
  currentEventId,
  selectedEvidenceId,
  sourceFilter,
  severityFilter,
  availableSources,
  onSourceFilterChange,
  onSeverityFilterChange,
  onEvidenceClick,
}: EventStreamTableProps) {
  const filteredEvents = events.filter((event) => {
    const sourceOk = sourceFilter === 'all' || event.source === sourceFilter;
    const severityOk =
      severityFilter === 'all' ||
      (severityFilter === 'critical' && event.severity >= 0.92) ||
      (severityFilter === 'high' && event.severity >= 0.78) ||
      (severityFilter === 'medium' && event.severity >= 0.65 && event.severity < 0.78);
    return sourceOk && severityOk;
  });

  return (
    <section className="evidence-pane event-stream-pane">
      <div className="pane-heading">
        <div>
          <p className="section-label">Event Stream Table</p>
          <h3>Window Inputs</h3>
        </div>
        <div className="filter-row">
          <label>
            <span>source</span>
            <select value={sourceFilter} onChange={(event) => onSourceFilterChange(event.target.value)}>
              <option value="all">all</option>
              {availableSources.map((source) => (
                <option key={source} value={source}>
                  {formatSourceName(source)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>severity</span>
            <select value={severityFilter} onChange={(event) => onSeverityFilterChange(event.target.value)}>
              <option value="all">all</option>
              <option value="critical">critical</option>
              <option value="high">high+</option>
              <option value="medium">medium+</option>
            </select>
          </label>
        </div>
      </div>

      <div className="event-table">
        <div className="event-row event-head">
          <span>event_id</span>
          <span>source</span>
          <span>severity</span>
          <span>timestamp</span>
          <span>tags</span>
          <span>side</span>
          <span>cluster</span>
        </div>
        {filteredEvents.map((event) => (
          <button
            className={`event-row ${event.event_id === currentEventId ? 'current' : ''} ${
              event.event_id === selectedEvidenceId ? 'highlighted' : ''
            }`}
            key={event.event_id}
            onClick={() => onEvidenceClick(event.event_id)}
            type="button"
          >
            <strong title={event.event_id}>{truncateMiddle(event.event_id, 30)}</strong>
            <span>{formatSourceName(event.source)}</span>
            <span className={`severity-pill ${severityClass(event.severity)}`}>{formatPercent(event.severity)}</span>
            <span>{event.timestamp || UNAVAILABLE}</span>
            <span>{event.tags.slice(0, 3).join(', ') || UNAVAILABLE}</span>
            <span>{event.side ?? (event.metadata?.stream_side as string | undefined) ?? UNAVAILABLE}</span>
            <span>{event.cluster_id ?? (event.metadata?.cluster_id as string | undefined) ?? UNAVAILABLE}</span>
          </button>
        ))}
        {filteredEvents.length === 0 ? (
          <div className="empty-state">No events match the current filters.</div>
        ) : null}
      </div>
    </section>
  );
}

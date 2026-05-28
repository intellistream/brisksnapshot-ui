import { formatCount, formatMs, UNAVAILABLE } from '../lib/formatters';

export type GlobalPipelineStage = {
  id: string;
  name: string;
  status: 'live' | 'prepared';
  metric: string;
  latencyMs?: number | null;
  active: boolean;
  complete: boolean;
  clickable?: boolean;
};

type SageGlobalPipelineProps = {
  stages: GlobalPipelineStage[];
  currentEventId: string | null;
  onRuntimeStageClick: () => void;
};

export function SageGlobalPipeline({
  stages,
  currentEventId,
  onRuntimeStageClick,
}: SageGlobalPipelineProps) {
  const runtimeStage = stages.find((stage) => stage.id === 'semantic-window-runtime');

  return (
    <section className="console-section global-pipeline-section">
      <div className="section-heading">
        <div>
          <p className="section-label">Global Pipeline View</p>
          <h2>End-to-End AI Pipeline</h2>
        </div>
        <span className="section-badge">{currentEventId ?? 'waiting for event'}</span>
      </div>

      <div className="pipeline-surface">
        <div className="orchestration-label">orchestration spine / control flow</div>
        <div className="pipeline-track">
          {stages.map((stage, index) => {
            const stageBody = (
              <>
                <div className="stage-number">{String(index + 1).padStart(2, '0')}</div>
                <strong>{stage.name}</strong>
                <dl>
                  <div>
                    <dt>source</dt>
                    <dd>{stage.status}</dd>
                  </div>
                  <div>
                    <dt>item</dt>
                    <dd>{stage.metric || UNAVAILABLE}</dd>
                  </div>
                  <div>
                    <dt>latency</dt>
                    <dd>{formatMs(stage.latencyMs)}</dd>
                  </div>
                </dl>
              </>
            );

            return (
              <div className="pipeline-stage-wrap" key={stage.id}>
                {stage.clickable ? (
                  <button
                    className={`pipeline-stage ${stage.active ? 'active' : ''} ${stage.complete ? 'complete' : ''}`}
                    onClick={onRuntimeStageClick}
                    type="button"
                  >
                    {stageBody}
                  </button>
                ) : (
                  <div className={`pipeline-stage ${stage.active ? 'active' : ''} ${stage.complete ? 'complete' : ''}`}>
                    {stageBody}
                  </div>
                )}
                {index < stages.length - 1 ? <div className="pipeline-arrow" aria-hidden="true" /> : null}
              </div>
            );
          })}
        </div>

        <div className="runtime-branch-lanes">
          <div className="branch-card">
            <span>left append lane</span>
            <strong>primary public events</strong>
          </div>
          <div className={`branch-card runtime-branch ${runtimeStage?.active ? 'active' : ''}`}>
            <span>stateful semantic window</span>
            <strong>{runtimeStage?.metric ?? UNAVAILABLE}</strong>
          </div>
          <div className="branch-card">
            <span>right append lane</span>
            <strong>context evidence events</strong>
          </div>
        </div>
      </div>

      <div className="pipeline-footnote">
        <span>{formatCount(stages.filter((stage) => stage.complete).length)} completed stages</span>
        <span>spine shows control order; branch lanes show concurrent runtime state</span>
      </div>
    </section>
  );
}

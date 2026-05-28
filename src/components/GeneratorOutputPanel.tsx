import { formatMs, hostOnly, truncateMiddle, UNAVAILABLE } from '../lib/formatters';
import type { LlmServiceResponse } from '../types';

type GeneratorOutputPanelProps = {
  response: LlmServiceResponse | null;
  fallbackActive: boolean;
  selectedEvidenceId: string | null;
  onEvidenceClick: (eventId: string) => void;
};

export function GeneratorOutputPanel({
  response,
  fallbackActive,
  selectedEvidenceId,
  onEvidenceClick,
}: GeneratorOutputPanelProps) {
  const answer = response?.answer || response?.response || response?.error || '';
  const fallback = fallbackActive || response?.template_fallback || response?.status === 'fallback output, not paper evidence';

  return (
    <section className="console-section generator-section">
      <div className="section-heading">
        <div>
          <p className="section-label">Generator Output</p>
          <h2>LLM Service Output</h2>
        </div>
        <span className={`section-badge ${fallback ? 'fallback' : ''}`}>
          {fallback ? 'fallback output, not paper evidence' : response?.status ?? UNAVAILABLE}
        </span>
      </div>

      <div className="generator-grid">
        <div className="generator-meta">
          <Field label="service/provider" value={response?.provider ?? response?.service} />
          <Field label="model" value={response?.model} />
          <Field label="base_url host" value={response?.base_url_host ?? hostOnly(response?.base_url)} />
          <Field label="status" value={response?.status} />
          <Field label="latency" value={formatMs(response?.latency_ms)} />
          <Field label="prompt_tokens" value={response?.prompt_tokens} />
          <Field label="completion_tokens" value={response?.completion_tokens} />
          <Field label="prompt_hash" value={response?.prompt_hash} />
        </div>

        <article className="generator-answer">
          <strong>{response?.headline ?? 'No generated answer available'}</strong>
          <p>{answer || UNAVAILABLE}</p>
          {response?.error ? <pre className="error-box">{response.error}</pre> : null}
        </article>

        <div className="generator-evidence">
          <span>evidence_ids</span>
          <div>
            {(response?.evidence_ids ?? []).map((id) => (
              <button
                className={`member-chip ${selectedEvidenceId === id ? 'highlighted' : ''}`}
                key={id}
                onClick={() => onEvidenceClick(id)}
                title={id}
                type="button"
              >
                {truncateMiddle(id, 28)}
              </button>
            ))}
            {response?.evidence_ids.length ? null : <strong>{UNAVAILABLE}</strong>}
          </div>
        </div>
      </div>
    </section>
  );
}

function Field({ label, value }: { label: string; value: string | number | null | undefined }) {
  const hasValue = value !== null && value !== undefined && value !== '';
  return (
    <div className="generator-field">
      <span>{label}</span>
      <strong title={String(value ?? '')}>{hasValue ? truncateMiddle(String(value), 34) : UNAVAILABLE}</strong>
    </div>
  );
}

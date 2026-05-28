import { useState } from 'react';
import { contractEvidenceIds } from '../lib/demoTransforms';
import { truncateMiddle, UNAVAILABLE } from '../lib/formatters';
import type { LlmServiceResponse, SnapshotContract } from '../types';

type ContractInspectorProps = {
  contract: SnapshotContract | null;
  llmResponse: LlmServiceResponse | null;
  selectedEvidenceId: string | null;
  onEvidenceClick: (eventId: string) => void;
};

export function ContractInspector({
  contract,
  llmResponse,
  selectedEvidenceId,
  onEvidenceClick,
}: ContractInspectorProps) {
  const [showRawJson, setShowRawJson] = useState(false);
  const evidenceIds = contractEvidenceIds(contract, llmResponse);

  return (
    <section className="console-section contract-section">
      <div className="section-heading">
        <div>
          <p className="section-label">Contract Inspector</p>
          <h2>Bounded Evidence Contract</h2>
        </div>
        <label className="toggle-chip">
          <input checked={showRawJson} onChange={(event) => setShowRawJson(event.target.checked)} type="checkbox" />
          Raw JSON
        </label>
      </div>

      {contract ? (
        <>
          <div className="contract-grid">
            <Field label="contract_id" value={contract.contract_id} />
            <Field label="contract_type" value={contract.contract_type} />
            <Field label="latest_event_id" value={contract.latest_event_id} />
            <Field label="query_event" value={contract.query_event?.event_id} />
            <Field label="cluster" value={contract.cluster?.cluster_id} />
            <Field label="runtime" value={contract.runtime?.mode} />
          </div>

          <div className="evidence-id-strip">
            <span>evidence_ids</span>
            <div>
              {evidenceIds.map((id) => (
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
              {evidenceIds.length === 0 ? <strong>{UNAVAILABLE}</strong> : null}
            </div>
          </div>

          {showRawJson ? <pre className="json-view">{JSON.stringify(contract, null, 2)}</pre> : null}
        </>
      ) : (
        <div className="empty-state">No contract available yet.</div>
      )}
    </section>
  );
}

function Field({ label, value }: { label: string; value: string | number | null | undefined }) {
  const hasValue = value !== null && value !== undefined && value !== '';
  return (
    <div className="contract-field">
      <span>{label}</span>
      <strong title={String(value ?? '')}>{hasValue ? truncateMiddle(String(value), 42) : UNAVAILABLE}</strong>
    </div>
  );
}

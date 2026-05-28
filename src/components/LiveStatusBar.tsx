import { LIVE_API_ROOT } from '../lib/liveApi';
import type { LiveDemoState, LlmModelOption, RuntimeControlConfig } from '../types';

export type ConsoleDataMode = 'live' | 'prepared';
export type BackendStatus = 'connected' | 'disconnected' | 'error';

type LiveStatusBarProps = {
  backendStatus: BackendStatus;
  mode: ConsoleDataMode;
  effectiveMode: ConsoleDataMode;
  fallbackActive: boolean;
  message: string;
  liveState: LiveDemoState | null;
  frameIntervalMs: number;
  runtimeConfig: RuntimeControlConfig;
  runtimeConfigOptions: {
    eventLimits: number[];
    joinMethods: string[];
    parallelism: number[];
    windowSizes: number[];
    recommendedThreshold: number | null;
    recommendedWindow: number | null;
    llmModelOptions: LlmModelOption[];
  };
  runtimeConfigLocked: boolean;
  autoFollow: boolean;
  zoomed: boolean;
  showRuntimeCounters: boolean;
  onModeChange: (mode: ConsoleDataMode) => void;
  onFrameIntervalChange: (value: number) => void;
  onRuntimeConfigChange: (patch: Partial<RuntimeControlConfig>) => void;
  onAutoFollowChange: (value: boolean) => void;
  onZoomChange: (value: boolean) => void;
  onRuntimeCountersChange: (value: boolean) => void;
  onStart: () => void;
  onReset: () => void;
  onStop: () => void;
};

export function LiveStatusBar({
  backendStatus,
  mode,
  effectiveMode,
  fallbackActive,
  message,
  liveState,
  frameIntervalMs,
  runtimeConfig,
  runtimeConfigOptions,
  runtimeConfigLocked,
  autoFollow,
  zoomed,
  showRuntimeCounters,
  onModeChange,
  onFrameIntervalChange,
  onRuntimeConfigChange,
  onAutoFollowChange,
  onZoomChange,
  onRuntimeCountersChange,
  onStart,
  onReset,
  onStop,
}: LiveStatusBarProps) {
  const replayState = liveState?.running ? 'running' : liveState?.completed ? 'completed' : 'idle';

  return (
    <header className="status-bar">
      <div className="console-title-block">
        <p className="eyebrow">BriskSnapshot</p>
        <h1>System Pipeline Console</h1>
        <p className="console-subtitle">
          Streams public vulnerability events into semantic window state, evidence contracts, and provider-agnostic
          generation with live runtime metrics.
        </p>
        <div className="status-line">
          <span className={`connection-dot ${backendStatus}`} />
          <span>{backendStatus === 'connected' ? 'live connected' : backendStatus}</span>
          <span>{LIVE_API_ROOT}</span>
          {fallbackActive ? <strong>prepared fallback active</strong> : null}
        </div>
      </div>

      <div className="status-controls" aria-label="Replay controls">
        <div className="segmented">
          <button
            className={mode === 'live' ? 'active' : ''}
            onClick={() => onModeChange('live')}
            type="button"
          >
            Live
          </button>
          <button
            className={mode === 'prepared' ? 'active' : ''}
            onClick={() => onModeChange('prepared')}
            type="button"
          >
            Prepared
          </button>
        </div>

        <button className="primary-button" onClick={onStart} type="button">
          Start Replay
        </button>
        <button className="secondary-button" onClick={onReset} type="button">
          Reset
        </button>
        <button className="secondary-button" onClick={onStop} type="button">
          Stop
        </button>
        <button className="secondary-button disabled" disabled title="backend endpoint unavailable" type="button">
          Step Once
        </button>
        <span className="control-note">backend endpoint unavailable</span>

        <label className="compact-control">
          <span>Speed</span>
          <select value={frameIntervalMs} onChange={(event) => onFrameIntervalChange(Number(event.target.value))}>
            <option value={450}>fast</option>
            <option value={900}>normal</option>
            <option value={1400}>slow</option>
          </select>
        </label>

        <label className="compact-control runtime-config-control">
          <span>Join</span>
          <select
            disabled={runtimeConfigLocked}
            value={runtimeConfig.join_method}
            onChange={(event) => onRuntimeConfigChange({ join_method: event.target.value })}
            title={runtimeConfigLocked ? 'Stop or reset replay before changing runtime config' : undefined}
          >
            {runtimeConfigOptions.joinMethods.map((method) => (
              <option key={method} value={method}>
                {method}
              </option>
            ))}
          </select>
        </label>

        <label className="compact-control runtime-config-control">
          <span>Data</span>
          <select
            disabled={runtimeConfigLocked}
            value={runtimeConfig.event_limit}
            onChange={(event) => onRuntimeConfigChange({ event_limit: Number(event.target.value) })}
            title={runtimeConfigLocked ? 'Stop or reset replay before changing runtime config' : undefined}
          >
            {runtimeConfigOptions.eventLimits.map((value) => (
              <option key={value} value={value}>
                {value} events
              </option>
            ))}
          </select>
        </label>

        <label className="compact-control runtime-config-control">
          <span>Parallel</span>
          <select
            disabled={runtimeConfigLocked}
            value={runtimeConfig.parallelism}
            onChange={(event) => onRuntimeConfigChange({ parallelism: Number(event.target.value) })}
            title={runtimeConfigLocked ? 'Stop or reset replay before changing runtime config' : undefined}
          >
            {runtimeConfigOptions.parallelism.map((value) => (
              <option key={value} value={value}>
                p={value}
              </option>
            ))}
          </select>
        </label>

        <label className="compact-control runtime-config-control">
          <span>
            Window
            {runtimeConfigOptions.recommendedWindow !== null ? ` rec ${runtimeConfigOptions.recommendedWindow}` : ''}
          </span>
          <select
            disabled={runtimeConfigLocked}
            value={runtimeConfig.window_size}
            onChange={(event) => onRuntimeConfigChange({ window_size: Number(event.target.value) })}
            title={runtimeConfigLocked ? 'Stop or reset replay before changing runtime config' : undefined}
          >
            {runtimeConfigOptions.windowSizes.map((value) => (
              <option key={value} value={value}>
                {value} records
              </option>
            ))}
          </select>
        </label>

        <label className="compact-control runtime-config-control threshold-control">
          <span>
            Threshold
            {runtimeConfigOptions.recommendedThreshold !== null
              ? ` rec ${runtimeConfigOptions.recommendedThreshold}`
              : ''}
          </span>
          <input
            disabled={runtimeConfigLocked}
            max={1}
            min={0.001}
            onChange={(event) => {
              const nextValue = Number(event.target.value);
              if (!Number.isNaN(nextValue)) {
                onRuntimeConfigChange({ similarity_threshold: nextValue });
              }
            }}
            step={0.001}
            title={runtimeConfigLocked ? 'Stop or reset replay before changing runtime config' : undefined}
            type="number"
            value={runtimeConfig.similarity_threshold}
          />
        </label>

        <label className="compact-control runtime-config-control llm-config-control">
          <span>LLM</span>
          <select
            disabled={runtimeConfigLocked || runtimeConfigOptions.llmModelOptions.length === 0}
            value={runtimeConfig.llm_model_id}
            onChange={(event) => onRuntimeConfigChange({ llm_model_id: event.target.value })}
            title={
              runtimeConfigLocked
                ? 'Stop or reset replay before changing runtime config'
                : runtimeConfigOptions.llmModelOptions.length === 0
                  ? 'No LLM service options returned by backend'
                  : undefined
            }
          >
            {runtimeConfigOptions.llmModelOptions.length === 0 ? (
              <option value="">unavailable</option>
            ) : null}
            {runtimeConfigOptions.llmModelOptions.map((option) => (
              <option
                disabled={!option.enabled}
                key={option.id}
                title={option.reason ?? undefined}
                value={option.id}
              >
                {option.label}
                {option.enabled ? '' : ' (unavailable)'}
              </option>
            ))}
          </select>
        </label>

        <label className="toggle-chip">
          <input
            checked={autoFollow}
            onChange={(event) => onAutoFollowChange(event.target.checked)}
            type="checkbox"
          />
          Auto-follow
        </label>
        <label className="toggle-chip">
          <input checked={zoomed} onChange={(event) => onZoomChange(event.target.checked)} type="checkbox" />
          Runtime zoom
        </label>
        <label className="toggle-chip">
          <input
            checked={showRuntimeCounters}
            onChange={(event) => onRuntimeCountersChange(event.target.checked)}
            type="checkbox"
          />
          Counters
        </label>
      </div>

      <div className="status-telemetry">
        <div>
          <span>mode</span>
          <strong>{effectiveMode}</strong>
        </div>
        <div>
          <span>replay</span>
          <strong>{replayState}</strong>
        </div>
        <div>
          <span>step</span>
          <strong>
            {liveState ? `${liveState.current_step}/${liveState.total_steps}` : 'unavailable'}
          </strong>
        </div>
        <div>
          <span>status</span>
          <strong>{message}</strong>
        </div>
        <div>
          <span>applied runtime</span>
          <strong>
            {liveState?.config?.event_limit ?? runtimeConfig.event_limit}
            {' events · '}
            {liveState?.runtime_info?.join_method ??
              liveState?.config?.join_method ??
              runtimeConfig.join_method}
            {' · p='}
            {liveState?.runtime_info?.parallelism ?? liveState?.config?.parallelism ?? runtimeConfig.parallelism}
            {' · t='}
            {liveState?.runtime_info?.similarity_threshold ??
              liveState?.config?.similarity_threshold ??
              runtimeConfig.similarity_threshold}
            {' · '}
            {liveState?.config?.llm_model ?? 'LLM unavailable'}
          </strong>
        </div>
      </div>
    </header>
  );
}

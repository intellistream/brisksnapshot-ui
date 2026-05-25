#!/usr/bin/env python3
"""Lightweight live backend for the BriskSnapshot UI demo.

This service replays the real vector-window service demo one event at a
time through the real InMemorySageFlowSnapshotAdapter, then exposes the latest
window snapshot and current step state over simple JSON endpoints.
"""

from __future__ import annotations

import json
import os
import sys
import threading
import time
from dataclasses import asdict, is_dataclass
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
WORKSPACE_ROOT = Path(os.environ.get("ICPP_DEMO_ROOT", ROOT.parent)).resolve()
SAGE_ROOT = Path(os.environ.get("SAGE_ROOT", WORKSPACE_ROOT / "SAGE" / "src")).resolve()
SAGE_EXAMPLES_ROOT = Path(os.environ.get("SAGE_EXAMPLES_ROOT", WORKSPACE_ROOT / "sage-examples" / "apps" / "src")).resolve()
SAGEFLOW_ROOT = Path(os.environ.get("SAGEFLOW_ROOT", WORKSPACE_ROOT / "sageFlow")).resolve()

for extra_path in (SAGE_ROOT, SAGE_EXAMPLES_ROOT, SAGEFLOW_ROOT):
    extra_path_str = str(extra_path)
    if extra_path.exists() and extra_path_str not in sys.path:
        sys.path.insert(0, extra_path_str)

from sage.apps.sageflow_service_demo.config import (
    apply_runtime_environment,
    load_demo_config,
    resolve_config_path,
)
from sage.apps.sageflow_service_demo.adapter import InMemorySageFlowSnapshotAdapter
from sage.apps.sageflow_service_demo.demo_data import (
    build_demo_summary,
    build_replay_order,
    build_snapshot_demo_sources,
    describe_demo_dataset,
)
from sage.apps.sageflow_service_demo.contracts import build_snapshot_contract, contract_evidence_ids
from sage.apps.sageflow_service_demo.dataset_builder import read_jsonl
from sage.apps.sageflow_service_demo.llm import generate_answer_from_contract
from sage.apps.sageflow_service_demo.operators import EmbedTextSignalStep, RealEmbeddingStep
from sage.apps.sageflow_service_demo.models import SageFlowServiceResponse


DEFAULT_DEMO_CONFIG = WORKSPACE_ROOT / "sage-examples" / "configs" / "icpp_demo_zhipu.json"
DEMO_CONFIG_PATH = Path(os.environ.get("BRISKSNAPSHOT_DEMO_CONFIG", DEFAULT_DEMO_CONFIG)).expanduser()
DEMO_CONFIG, _DEMO_CONFIG_RESOLVED_PATH = load_demo_config(DEMO_CONFIG_PATH) if DEMO_CONFIG_PATH.exists() else ({}, None)
apply_runtime_environment(DEMO_CONFIG)

_DEMO_CONFIG_PATHS = DEMO_CONFIG.get("paths") if isinstance(DEMO_CONFIG.get("paths"), dict) else {}
_DEMO_CONFIG_LIVE = DEMO_CONFIG.get("live_demo") if isinstance(DEMO_CONFIG.get("live_demo"), dict) else {}
_CONFIG_EVENTS_JSONL = resolve_config_path(_DEMO_CONFIG_PATHS.get("events"), _DEMO_CONFIG_RESOLVED_PATH)
_CONFIG_EMBEDDING_CACHE = resolve_config_path(_DEMO_CONFIG_PATHS.get("embedding_cache"), _DEMO_CONFIG_RESOLVED_PATH)
if _CONFIG_EVENTS_JSONL is not None:
    os.environ.setdefault("BRISKSNAPSHOT_LIVE_EVENTS_JSONL", str(_CONFIG_EVENTS_JSONL))
if _CONFIG_EMBEDDING_CACHE is not None:
    os.environ.setdefault("SAGEFLOW_DEMO_EMBEDDING_CACHE", str(_CONFIG_EMBEDDING_CACHE))
if _DEMO_CONFIG_LIVE.get("event_limit") is not None:
    os.environ.setdefault("BRISKSNAPSHOT_LIVE_EVENT_LIMIT", str(_DEMO_CONFIG_LIVE["event_limit"]))

DEFAULT_LIVE_DATASET = os.environ.get("BRISKSNAPSHOT_LIVE_DATASET", "medium")
LIVE_EVENTS_JSONL = os.environ.get("BRISKSNAPSHOT_LIVE_EVENTS_JSONL")


def _to_payload(value: Any) -> Any:
    if hasattr(value, "to_dict"):
        return value.to_dict()
    if is_dataclass(value):
        return asdict(value)
    if isinstance(value, dict):
        return {key: _to_payload(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_to_payload(item) for item in value]
    return value


def _derive_insights(response: SageFlowServiceResponse) -> list[dict[str, Any]]:
    cluster = response.active_cluster
    neighbor_ids = [item.event_id for item in response.nearest_neighbors]
    insights: list[dict[str, Any]] = []

    if cluster.size >= 3 and cluster.average_severity >= 0.70 and len(cluster.source_breakdown) >= 2:
        insights.append(
            {
                "insight_id": f"correlated-{response.event.event_id}",
                "insight_type": "correlated_vulnerability",
                "title": "Window runtime correlated cross-source evidence",
                "summary": (
                    f"{cluster.cluster_id} 已聚合 {cluster.size} 条相似事件，来源覆盖 "
                    f"{', '.join(sorted(cluster.source_breakdown))}，可直接作为 upper layer 的漏洞"
                    "快照合同输入给后续归因、修复建议或生成式解释节点。"
                ),
                "severity": "high",
                "related_event_id": response.event.event_id,
                "related_cluster_id": cluster.cluster_id,
                "supporting_neighbor_ids": neighbor_ids,
            }
        )

    if response.novelty_score >= 0.18 and response.event.severity >= 0.95:
        insights.append(
            {
                "insight_id": f"emerging-{response.event.event_id}",
                "insight_type": "emerging_pattern",
                "title": "Window runtime surfaced a high-risk emerging topic",
                "summary": (
                    f"事件 {response.event.event_id} 的新颖度为 {response.novelty_score:.2f}，尚未被现有"
                    "热点簇吸收，适合触发 upper layer 的优先级升级、补丁编排或 LLM 风险解释。"
                ),
                "severity": "critical",
                "related_event_id": response.event.event_id,
                "related_cluster_id": cluster.cluster_id,
                "supporting_neighbor_ids": neighbor_ids,
            }
        )

    return insights


def _insight_rank(insight_type: str) -> int:
    if insight_type == "correlated_vulnerability":
        return 2
    if insight_type == "emerging_pattern":
        return 1
    return 0


def _select_current_insights(insights: list[dict[str, Any]]) -> list[dict[str, Any]]:
    selected_by_event: dict[str, dict[str, Any]] = {}
    event_order: list[str] = []

    for insight in insights:
        event_id = insight.get("related_event_id")
        if not isinstance(event_id, str) or not event_id:
            continue

        previous = selected_by_event.get(event_id)
        if previous is None:
            event_order.append(event_id)
            selected_by_event[event_id] = insight
            continue

        if _insight_rank(str(insight.get("insight_type", ""))) >= _insight_rank(
            str(previous.get("insight_type", ""))
        ):
            selected_by_event[event_id] = insight

    return [selected_by_event[event_id] for event_id in event_order]


def _source_label(source: str) -> str:
    labels = {
        "nvd": "national vulnerability record",
        "vendor_advisory": "vendor advisory",
        "cisa_kev": "known-exploited warning",
        "cisa_alert": "public emergency alert",
        "research_blog": "research note",
    }
    return labels.get(source, source.replace("_", " "))


def _embedding_delta(event: Any) -> str:
    metadata = getattr(event, "metadata", {}) or {}
    cache_meta = metadata.get("embedding_cache_metadata") if isinstance(metadata, dict) else None
    if isinstance(cache_meta, dict) and cache_meta.get("model"):
        return f"model={cache_meta['model']}"
    if isinstance(metadata, dict) and metadata.get("embedding_cache"):
        return "cached real embedding"
    return f"source={event.source}"


def _build_llm_response(
    *,
    response: SageFlowServiceResponse | None,
    insights: list[dict[str, Any]],
    all_insights: list[dict[str, Any]],
) -> dict[str, Any] | None:
    if response is None:
        return None

    contract = build_snapshot_contract(response)
    answer = generate_answer_from_contract(
        contract,
        allow_template_fallback=os.environ.get("BRISKSNAPSHOT_ALLOW_TEMPLATE_LLM") == "1",
    )
    evidence_ids = contract_evidence_ids(contract)

    if insights:
        status = "new contract emitted"
    elif all_insights:
        status = "context refreshed"
    else:
        status = "waiting for enough evidence"
    if answer is not None:
        status = answer.status

    return {
        "service": "OpenAI-compatible LLM API",
        "status": status,
        "headline": answer.headline if answer is not None else f"{contract.contract_type}: {contract.cluster.cluster_id}",
        "response": answer.answer if answer is not None else "",
        "next_actions": [
            "Inspect the evidence contract.",
            "Verify cited event ids in the generated answer.",
            "Adjust the window or threshold and regenerate.",
        ],
        "evidence_ids": evidence_ids,
        "contract_type": contract.contract_type,
        "contract": contract.to_dict(),
        "model": answer.model if answer is not None else os.environ.get("SAGEFLOW_DEMO_LLM_MODEL", ""),
        "base_url": answer.base_url if answer is not None else os.environ.get("SAGEFLOW_DEMO_LLM_BASE_URL", ""),
        "latency_ms": answer.latency_ms if answer is not None else None,
        "prompt_hash": answer.prompt_hash if answer is not None else "",
        "prompt_tokens": answer.prompt_tokens if answer is not None else None,
        "completion_tokens": answer.completion_tokens if answer is not None else None,
        "error": (
            answer.error
            if answer is not None
            else "SAGEFLOW_DEMO_LLM_BASE_URL and SAGEFLOW_DEMO_LLM_MODEL are not configured"
        ),
    }


def _build_live_replay_steps(dataset: str) -> list[dict[str, Any]]:
    if LIVE_EVENTS_JSONL:
        embedder = RealEmbeddingStep()
        raw_events = read_jsonl(Path(LIVE_EVENTS_JSONL))
        limit = int(os.environ.get("BRISKSNAPSHOT_LIVE_EVENT_LIMIT", "48"))
        steps = []
        for index, raw_event in enumerate(raw_events[:limit]):
            steps.append(
                {
                    "event": embedder.execute(raw_event),
                    "side": "left" if index % 3 == 0 else "right",
                }
            )
        return steps

    embedder = EmbedTextSignalStep()
    primary_events, context_events = build_snapshot_demo_sources(dataset)
    source_by_id = {event.event_id: event for event in [*primary_events, *context_events]}
    side_by_id = {event.event_id: "left" for event in primary_events}
    side_by_id.update({event.event_id: "right" for event in context_events})

    ordered_ids = build_replay_order(dataset) or list(source_by_id)
    unknown_ids = [event_id for event_id in ordered_ids if event_id not in source_by_id]
    if unknown_ids:
        raise ValueError(f"Replay order references unknown events for dataset {dataset}: {unknown_ids}")

    steps: list[dict[str, Any]] = []
    for event_id in ordered_ids:
        raw_event = source_by_id[event_id]
        steps.append(
            {
                "event": embedder.execute(raw_event),
                "side": side_by_id[event_id],
            }
        )
    return steps


def _build_operator_trace(
    *,
    step_event: Any,
    side: str,
    response: SageFlowServiceResponse | None,
    runtime_info: dict[str, Any],
    step_ms: float,
) -> list[dict[str, Any]]:
    window_size = 0
    cluster_id = "no match"
    cluster_size = 0
    neighbor_count = 0
    emitted_count = 0
    source_count = 0
    if response is not None:
        window_size = response.window_snapshot.window_size
        cluster_id = response.active_cluster.cluster_id
        cluster_size = response.active_cluster.size
        neighbor_count = len(response.nearest_neighbors)
        source_count = len(response.active_cluster.source_breakdown)

    return [
        {
            "stage": "ingest",
            "label": "Source event",
            "before": side,
            "after": step_event.event_id,
            "delta": f"severity {step_event.severity:.2f} · {len(step_event.tags)} tags",
        },
        {
            "stage": "embed",
            "label": "Attach embedding",
            "before": "raw public advisory",
            "after": f"{len(step_event.embedding)}d vector",
            "delta": _embedding_delta(step_event),
        },
        {
            "stage": "join",
            "label": "Vector runtime join",
            "before": f"{runtime_info.get('retained_left_records', 0)} left / {runtime_info.get('retained_right_records', 0)} right",
            "after": f"{runtime_info.get('emitted_pairs', 0)} emitted pairs",
            "delta": f"{neighbor_count} current neighbors · {step_ms:.2f} ms",
        },
        {
            "stage": "snapshot",
            "label": "Window snapshot contract",
            "before": f"window={window_size}",
            "after": f"{cluster_id} · {cluster_size} events",
            "delta": f"{source_count} sources represented",
        },
        {
            "stage": "handoff",
            "label": "Application handoff",
            "before": "runtime state",
            "after": "snapshot/routing-ready JSON",
            "delta": f"{emitted_count} newly emitted insights",
        },
    ]


class LiveReplayController:
    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._thread: threading.Thread | None = None
        self._stop_event = threading.Event()
        self._dataset = DEFAULT_LIVE_DATASET
        self._events = _build_live_replay_steps(self._dataset)
        self._dataset_info = describe_demo_dataset(self._dataset)
        self._demo_summary = {"dataset": self._dataset, **build_demo_summary(self._dataset)}
        self._adapter: InMemorySageFlowSnapshotAdapter | None = None
        self._state = self._initial_state(frame_interval_ms=900)

    def _initial_state(self, *, frame_interval_ms: int) -> dict[str, Any]:
        return {
            "mode": "idle",
            "running": False,
            "completed": False,
            "frame_interval_ms": frame_interval_ms,
            "started_at_ms": None,
            "elapsed_ms": 0,
            "current_step": 0,
            "total_steps": len(self._events),
            "events": [],
            "insights": [],
            "run_result": {
                "processed_event_count": 0,
                "insight_count": 0,
                "insights": [],
                "final_snapshot": None,
            },
            "current_response": None,
            "operator_trace": [],
            "runtime_info": None,
            "llm_response": None,
            "snapshot_contract": None,
            "performance": {
                "events_per_second": 0.0,
                "average_step_ms": 0.0,
            },
            "demo_summary": self._demo_summary,
            "error": None,
        }

    def _detach_adapter_locked(self) -> InMemorySageFlowSnapshotAdapter | None:
        adapter = self._adapter
        self._adapter = None
        return adapter

    def _close_adapter(self, adapter: InMemorySageFlowSnapshotAdapter | None) -> None:
        if adapter is None:
            return
        threading.Thread(target=adapter.close, daemon=True).start()

    def reset(self, *, frame_interval_ms: int | None = None) -> dict[str, Any]:
        with self._lock:
            self._stop_event.set()
            thread = self._thread
            self._thread = None
            adapter = self._detach_adapter_locked()
        if thread is not None and thread.is_alive():
            thread.join(timeout=2.0)
        self._close_adapter(adapter)

        with self._lock:
            self._stop_event = threading.Event()
            interval = frame_interval_ms if frame_interval_ms is not None else int(self._state["frame_interval_ms"])
            self._state = self._initial_state(frame_interval_ms=max(interval, 100))
            return json.loads(json.dumps(self._state))

    def start(self, *, frame_interval_ms: int | None = None) -> dict[str, Any]:
        with self._lock:
            if frame_interval_ms is not None:
                self._state["frame_interval_ms"] = max(int(frame_interval_ms), 100)
            if self._thread is not None and self._thread.is_alive():
                return json.loads(json.dumps(self._state))

            if self._state["completed"]:
                self._close_adapter(self._detach_adapter_locked())
                self._state = self._initial_state(frame_interval_ms=int(self._state["frame_interval_ms"]))

            self._adapter = InMemorySageFlowSnapshotAdapter(
                window_size=int(self._dataset_info["recommended_window_size"]),
            )
            self._state["mode"] = "live"
            self._state["running"] = True
            self._state["error"] = None
            self._state["started_at_ms"] = time.time() * 1000

            self._thread = threading.Thread(target=self._replay_loop, daemon=True)
            self._thread.start()
            return json.loads(json.dumps(self._state))

    def stop(self) -> dict[str, Any]:
        with self._lock:
            self._stop_event.set()
            self._state["running"] = False
            self._state["mode"] = "idle"
            return json.loads(json.dumps(self._state))

    def get_state(self) -> dict[str, Any]:
        with self._lock:
            state = json.loads(json.dumps(self._state))
            started_at = self._state.get("started_at_ms")
            if started_at is not None and self._state["running"]:
                state["elapsed_ms"] = round(time.time() * 1000 - float(started_at), 1)
            return state

    def _replay_loop(self) -> None:
        try:
            self._run_replay_loop()
        except Exception as exc:
            adapter = None
            with self._lock:
                self._state["running"] = False
                self._state["mode"] = "error"
                self._state["error"] = f"{type(exc).__name__}: {exc}"
                adapter = self._detach_adapter_locked()
            self._close_adapter(adapter)

    def _run_replay_loop(self) -> None:
        for index, event in enumerate(self._events, start=1):
            if self._stop_event.is_set():
                break

            adapter = None
            with self._lock:
                adapter = self._adapter
            if adapter is None:
                break

            started = time.perf_counter()
            step_event = event["event"]
            response = adapter.process_dual_source_event(step_event, side=event["side"])
            step_ms = (time.perf_counter() - started) * 1000
            new_insights = _derive_insights(response) if response is not None else []
            runtime_info = adapter.runtime_info().to_dict()
            latest_snapshot = response.window_snapshot if response is not None else adapter.get_latest_snapshot()
            operator_trace = _build_operator_trace(
                step_event=step_event,
                side=str(event["side"]),
                response=response,
                runtime_info=runtime_info,
                step_ms=step_ms,
            )
            snapshot_contract = build_snapshot_contract(response).to_dict() if response is not None else None
            if operator_trace:
                operator_trace[-1]["delta"] = f"{len(new_insights)} newly emitted insights"

            with self._lock:
                all_insights = _select_current_insights([*self._state["insights"], *new_insights])
                llm_response = _build_llm_response(
                    response=response,
                    insights=new_insights,
                    all_insights=all_insights,
                )
                elapsed_ms = round(time.time() * 1000 - float(self._state["started_at_ms"]), 1)
                self._state["events"].append(_to_payload(step_event))
                self._state["insights"] = all_insights
                self._state["current_step"] = index
                self._state["elapsed_ms"] = elapsed_ms
                self._state["current_response"] = (
                    {
                        "event": _to_payload(response.event),
                        "active_cluster": _to_payload(response.active_cluster),
                        "novelty_score": response.novelty_score,
                        "nearest_neighbors": _to_payload(response.nearest_neighbors),
                        "window_snapshot": _to_payload(response.window_snapshot),
                        "emitted_insights": new_insights,
                        "step_duration_ms": round(step_ms, 3),
                        "runtime_info": runtime_info,
                        "operator_trace": operator_trace,
                        "snapshot_contract": snapshot_contract,
                        "llm_response": llm_response,
                    }
                    if response is not None
                    else None
                )
                self._state["operator_trace"] = operator_trace
                self._state["runtime_info"] = runtime_info
                self._state["snapshot_contract"] = snapshot_contract
                self._state["llm_response"] = llm_response
                self._state["run_result"] = {
                    "processed_event_count": index,
                    "insight_count": len(all_insights),
                    "insights": all_insights,
                    "final_snapshot": _to_payload(latest_snapshot),
                }
                self._state["performance"] = {
                    "events_per_second": round(index / max(elapsed_ms / 1000, 0.001), 2),
                    "average_step_ms": round(elapsed_ms / index, 2),
                }

            interval_seconds = float(self._state["frame_interval_ms"]) / 1000
            if index < len(self._events) and not self._stop_event.wait(interval_seconds):
                continue

        adapter = None
        with self._lock:
            self._state["running"] = False
            self._state["completed"] = self._state["current_step"] >= len(self._events)
            self._state["mode"] = "completed" if self._state["completed"] else "idle"
            adapter = self._detach_adapter_locked()
        self._close_adapter(adapter)


CONTROLLER = LiveReplayController()


class Handler(BaseHTTPRequestHandler):
    server_version = "BriskSnapshotLive/0.1"

    def do_OPTIONS(self) -> None:
        self.send_response(HTTPStatus.NO_CONTENT)
        self._send_cors_headers()
        self.end_headers()

    def do_GET(self) -> None:
        if self.path == "/health":
            self._send_json({"ok": True, "service": "brisksnapshot-live-demo"})
            return
        if self.path == "/api/live/state":
            self._send_json(CONTROLLER.get_state())
            return
        self._send_json({"error": "not found"}, status=HTTPStatus.NOT_FOUND)

    def do_POST(self) -> None:
        payload = self._read_json_payload()
        if self.path == "/api/live/start":
            state = CONTROLLER.start(frame_interval_ms=payload.get("frame_interval_ms"))
            self._send_json(state)
            return
        if self.path == "/api/live/reset":
            state = CONTROLLER.reset(frame_interval_ms=payload.get("frame_interval_ms"))
            self._send_json(state)
            return
        if self.path == "/api/live/stop":
            self._send_json(CONTROLLER.stop())
            return
        self._send_json({"error": "not found"}, status=HTTPStatus.NOT_FOUND)

    def log_message(self, format: str, *args: object) -> None:
        return None

    def _read_json_payload(self) -> dict[str, Any]:
        content_length = int(self.headers.get("Content-Length", "0") or 0)
        if content_length <= 0:
            return {}
        raw = self.rfile.read(content_length)
        if not raw:
            return {}
        try:
            payload = json.loads(raw.decode("utf-8"))
        except json.JSONDecodeError:
            return {}
        return payload if isinstance(payload, dict) else {}

    def _send_json(self, payload: dict[str, Any], *, status: HTTPStatus = HTTPStatus.OK) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self._send_cors_headers()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _send_cors_headers(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")


def main() -> None:
    port = int(os.environ.get("BRISKSNAPSHOT_LIVE_PORT", "8765"))
    host = os.environ.get("BRISKSNAPSHOT_LIVE_HOST", "0.0.0.0")
    server = ThreadingHTTPServer((host, port), Handler)
    print(f"BriskSnapshot live backend listening on http://{host}:{port}")
    try:
        server.serve_forever(poll_interval=0.2)
    except KeyboardInterrupt:
        pass
    finally:
        CONTROLLER.reset()
        server.server_close()


if __name__ == "__main__":
    main()

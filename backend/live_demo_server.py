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
import urllib.error
import urllib.parse
import urllib.request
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
    build_replay_order,
    build_snapshot_demo_sources,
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
_DEMO_CONFIG_EMBEDDING = DEMO_CONFIG.get("embedding") if isinstance(DEMO_CONFIG.get("embedding"), dict) else {}
_DEMO_CONFIG_LLM = DEMO_CONFIG.get("llm") if isinstance(DEMO_CONFIG.get("llm"), dict) else {}
_DEMO_CONFIG_EXPERIMENTS = DEMO_CONFIG.get("experiments") if isinstance(DEMO_CONFIG.get("experiments"), dict) else {}
_DEFAULT_EXPERIMENT_NAME = str(DEMO_CONFIG.get("default_experiment") or "")
_DEFAULT_EXPERIMENT = (
    _DEMO_CONFIG_EXPERIMENTS.get(_DEFAULT_EXPERIMENT_NAME)
    if _DEFAULT_EXPERIMENT_NAME and isinstance(_DEMO_CONFIG_EXPERIMENTS.get(_DEFAULT_EXPERIMENT_NAME), dict)
    else {}
)
_RUNTIME_EXPERIMENT_NAME = "runtime" if isinstance(_DEMO_CONFIG_EXPERIMENTS.get("runtime"), dict) else _DEFAULT_EXPERIMENT_NAME
_RUNTIME_EXPERIMENT = (
    _DEMO_CONFIG_EXPERIMENTS.get(_RUNTIME_EXPERIMENT_NAME)
    if _RUNTIME_EXPERIMENT_NAME and isinstance(_DEMO_CONFIG_EXPERIMENTS.get(_RUNTIME_EXPERIMENT_NAME), dict)
    else {}
)
_CONFIG_EVENTS_JSONL = resolve_config_path(_DEMO_CONFIG_PATHS.get("events"), _DEMO_CONFIG_RESOLVED_PATH)
_CONFIG_EMBEDDING_CACHE = resolve_config_path(_DEMO_CONFIG_PATHS.get("embedding_cache"), _DEMO_CONFIG_RESOLVED_PATH)
_RUNTIME_EXPERIMENT_PATHS = (
    _RUNTIME_EXPERIMENT.get("paths") if isinstance(_RUNTIME_EXPERIMENT.get("paths"), dict) else {}
)
_CONFIG_RUNTIME_EVENTS_JSONL = resolve_config_path(
    _RUNTIME_EXPERIMENT_PATHS.get("events"),
    _DEMO_CONFIG_RESOLVED_PATH,
)
_CONFIG_RUNTIME_EMBEDDING_CACHE = resolve_config_path(
    _RUNTIME_EXPERIMENT_PATHS.get("embedding_cache"),
    _DEMO_CONFIG_RESOLVED_PATH,
)
_CONFIG_EXPERIMENT_OUTPUT_DIR = resolve_config_path(
    _RUNTIME_EXPERIMENT.get("output_dir") if isinstance(_RUNTIME_EXPERIMENT, dict) else None,
    _DEMO_CONFIG_RESOLVED_PATH,
)
_CONFIG_EXPERIMENT_SUMMARY = (
    _CONFIG_EXPERIMENT_OUTPUT_DIR / "summary.json"
    if _CONFIG_EXPERIMENT_OUTPUT_DIR is not None
    else None
)
if _CONFIG_EVENTS_JSONL is not None:
    os.environ.setdefault("BRISKSNAPSHOT_LIVE_EVENTS_JSONL", str(_CONFIG_EVENTS_JSONL))
if _CONFIG_EMBEDDING_CACHE is not None:
    os.environ.setdefault("SAGEFLOW_DEMO_EMBEDDING_CACHE", str(_CONFIG_EMBEDDING_CACHE))
if _DEMO_CONFIG_LIVE.get("event_limit") is not None:
    os.environ.setdefault("BRISKSNAPSHOT_LIVE_EVENT_LIMIT", str(_DEMO_CONFIG_LIVE["event_limit"]))

DEFAULT_LIVE_DATASET = os.environ.get("BRISKSNAPSHOT_LIVE_DATASET", "medium")
LIVE_EVENTS_JSONL = os.environ.get("BRISKSNAPSHOT_LIVE_EVENTS_JSONL")
DEFAULT_EVENT_LIMIT = int(
    os.environ.get(
        "BRISKSNAPSHOT_LIVE_EVENT_LIMIT",
        str(_DEMO_CONFIG_LIVE.get("event_limit") or 48),
    )
)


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


def _path_or_none(path: Path | None) -> str | None:
    return str(path) if path is not None else None


def _elapsed_ms(started: float) -> float:
    return round((time.perf_counter() - started) * 1000, 3)


def _round_ms(value: float | None) -> float | None:
    return round(value, 3) if value is not None else None


def _line_count(path: Path | None) -> int:
    if path is None or not path.exists() or not path.is_file():
        return 0
    with path.open("r", encoding="utf-8") as handle:
        return sum(1 for line in handle if line.strip())


def _as_list(value: Any) -> list[Any]:
    if value is None:
        return []
    if isinstance(value, list):
        return value
    return [value]


def _runtime_experiment() -> dict[str, Any]:
    return _RUNTIME_EXPERIMENT if isinstance(_RUNTIME_EXPERIMENT, dict) else {}


def _dataset_sources() -> list[dict[str, Any]]:
    public_path = Path(LIVE_EVENTS_JSONL) if LIVE_EVENTS_JSONL else _CONFIG_EVENTS_JSONL
    sources: list[dict[str, Any]] = []
    if public_path is not None:
        sources.append(
            {
                "id": "public_100",
                "label": "public vulnerability sample",
                "events_path": public_path,
                "embedding_cache_path": _CONFIG_EMBEDDING_CACHE,
                "max_events": _line_count(public_path),
                "preferred_limits": [20, DEFAULT_EVENT_LIMIT, 100],
            }
        )
    if _CONFIG_RUNTIME_EVENTS_JSONL is not None:
        sources.append(
            {
                "id": "nvd_2024_q1_3k",
                "label": "NVD 2024-Q1 runtime evidence",
                "events_path": _CONFIG_RUNTIME_EVENTS_JSONL,
                "embedding_cache_path": _CONFIG_RUNTIME_EMBEDDING_CACHE,
                "max_events": _line_count(_CONFIG_RUNTIME_EVENTS_JSONL),
                "preferred_limits": [512, 1024, int(_RUNTIME_EXPERIMENT.get("limit") or 3000)],
            }
        )
    deduped: list[dict[str, Any]] = []
    seen_paths: set[str] = set()
    for source in sources:
        path_key = str(source["events_path"])
        if path_key not in seen_paths and int(source.get("max_events") or 0) > 0:
            deduped.append(source)
            seen_paths.add(path_key)
    return deduped


def _available_event_limits() -> list[int]:
    limits: set[int] = set()
    for source in _dataset_sources():
        max_events = int(source["max_events"])
        for limit in source["preferred_limits"]:
            value = min(max_events, int(limit))
            if value > 0:
                limits.add(value)
    if not limits:
        limits.add(DEFAULT_EVENT_LIMIT)
    return sorted(limits)


def _select_event_limit(value: Any) -> int:
    requested = _first_int([value], DEFAULT_EVENT_LIMIT)
    available = _available_event_limits()
    if requested in available:
        return requested
    larger_or_equal = [limit for limit in available if limit >= requested]
    return larger_or_equal[0] if larger_or_equal else available[-1]


def _select_dataset_source(event_limit: int) -> dict[str, Any]:
    sources = _dataset_sources()
    if not sources:
        return {
            "id": DEFAULT_LIVE_DATASET,
            "label": DEFAULT_LIVE_DATASET,
            "events_path": None,
            "embedding_cache_path": None,
            "max_events": event_limit,
            "preferred_limits": [event_limit],
        }
    for source in sources:
        if int(source["max_events"]) >= event_limit:
            return source
    return sources[-1]


def _window_options_for_event_limit(event_limit: int) -> list[int]:
    if event_limit <= 0:
        return [16]
    ratios = (0.25, 0.5, 1.0)
    floor = 8 if event_limit <= 32 else 16
    options = {min(event_limit, max(floor, int(round(event_limit * ratio)))) for ratio in ratios}
    if event_limit >= 3000:
        options.update({512, 1024})
    elif event_limit >= 1024:
        options.update({256, 512, 1024})
    elif event_limit >= 512:
        options.update({128, 256, 512})
    elif event_limit >= 100:
        options.update({32, 64})
    return sorted(option for option in options if 0 < option <= event_limit)


def _recommended_window_size(event_limit: int) -> int:
    options = _window_options_for_event_limit(event_limit)
    if event_limit >= 3000:
        return 1024
    if event_limit >= 512:
        return max(option for option in options if option <= min(event_limit, 512))
    return options[min(1, len(options) - 1)]


def _base_url_host(base_url: str | None) -> str | None:
    if not base_url:
        return None
    parsed = urllib.parse.urlparse(base_url)
    return parsed.netloc or parsed.path or base_url


def _option_id(prefix: str, provider: str, model: str) -> str:
    safe_provider = provider.replace(":", "_").replace("/", "_")
    safe_model = model.replace(":", "_").replace("/", "_")
    return f"{prefix}:{safe_provider}:{safe_model}"


_ZHIPU_CHAT_MODELS: tuple[tuple[str, str], ...] = (
    # Source: official BigModel chat/completions model enum, checked 2026-05-27.
    ("glm-4.7-flash", "lightweight"),
    ("glm-4.7-flashx", "lightweight"),
    ("glm-4.5-flash", "lightweight"),
    ("glm-4-flash-250414", "lightweight"),
    ("glm-4-flashx-250414", "lightweight"),
    ("glm-5.1", "flagship"),
    ("glm-5-turbo", "fast"),
    ("glm-5", "flagship"),
    ("glm-4.7", "flagship"),
    ("glm-4.6", "flagship"),
    ("glm-4.5-air", "balanced"),
    ("glm-4.5-airx", "fast"),
)


def _zhipu_api_key_env() -> str:
    return str(_DEMO_CONFIG_LLM.get("api_key_env") or "ZHIPU_API_KEY")


def _has_zhipu_api_key() -> bool:
    api_key_env = _zhipu_api_key_env()
    return bool(
        os.environ.get("SAGEFLOW_DEMO_LLM_API_KEY")
        or os.environ.get("OPENAI_API_KEY")
        or os.environ.get(api_key_env)
    )


def _zhipu_base_url() -> str:
    configured_provider = str(_DEMO_CONFIG_LLM.get("provider") or "").lower()
    configured_base_url = _DEMO_CONFIG_LLM.get("base_url") if configured_provider == "zhipu" else None
    return str(
        os.environ.get("BRISKSNAPSHOT_ZHIPU_LLM_BASE_URL")
        or configured_base_url
        or "https://open.bigmodel.cn/api/paas/v4"
    ).rstrip("/")


def _configured_llm_option() -> dict[str, Any] | None:
    base_url = os.environ.get("SAGEFLOW_DEMO_LLM_BASE_URL") or _DEMO_CONFIG_LLM.get("base_url")
    model = os.environ.get("SAGEFLOW_DEMO_LLM_MODEL") or _DEMO_CONFIG_LLM.get("model")
    provider = os.environ.get("SAGEFLOW_DEMO_LLM_PROVIDER") or _DEMO_CONFIG_LLM.get("provider") or "openai-compatible"
    if not base_url or not model:
        return None
    api_key_env = _zhipu_api_key_env() if str(provider).lower() in {"zhipu", "bigmodel", "zai", "z.ai"} else ""
    has_key = bool(
        os.environ.get("SAGEFLOW_DEMO_LLM_API_KEY")
        or os.environ.get("OPENAI_API_KEY")
        or (api_key_env and os.environ.get(api_key_env))
    )
    needs_key = str(provider).lower() in {"zhipu", "bigmodel", "zai", "z.ai", "openai"}
    return {
        "id": _option_id("configured", str(provider), str(model)),
        "label": f"{provider} / {model}",
        "provider": provider,
        "model": model,
        "base_url": base_url,
        "base_url_host": _base_url_host(str(base_url)),
        "enabled": bool(not needs_key or has_key),
        "reason": None if (not needs_key or has_key) else f"{api_key_env or 'API key'} unavailable",
        "api_key_env": api_key_env or None,
    }


def _zhipu_llm_options(*, skip_models: set[str] | None = None) -> list[dict[str, Any]]:
    skip_models = skip_models or set()
    api_key_env = _zhipu_api_key_env()
    has_key = _has_zhipu_api_key()
    base_url = _zhipu_base_url()
    options: list[dict[str, Any]] = []
    for model, profile in _ZHIPU_CHAT_MODELS:
        if model in skip_models:
            continue
        suffix = f" · {profile}" if profile else ""
        options.append(
            {
                "id": _option_id("zhipu", "zhipu", model),
                "label": f"zhipu / {model}{suffix}",
                "provider": "zhipu",
                "model": model,
                "base_url": base_url,
                "base_url_host": _base_url_host(base_url),
                "enabled": has_key,
                "reason": None if has_key else f"{api_key_env} unavailable",
                "api_key_env": api_key_env,
                "profile": profile,
            }
        )
    return options


def _local_llm_options() -> list[dict[str, Any]]:
    base_url = (
        os.environ.get("BRISKSNAPSHOT_LOCAL_LLM_BASE_URL")
        or os.environ.get("VLLM_BASE_URL")
        or "http://127.0.0.1:8000/v1"
    ).rstrip("/")
    configured_model = os.environ.get("BRISKSNAPSHOT_LOCAL_LLM_MODEL") or os.environ.get("VLLM_MODEL")
    discovered_models, unavailable_reason = _probe_openai_compatible_models(base_url)
    model_names = discovered_models or ([configured_model] if configured_model else ["local-openai-compatible"])
    options: list[dict[str, Any]] = []
    for model in model_names:
        enabled = bool(discovered_models and (configured_model is None or model == configured_model))
        options.append(
            {
                "id": _option_id("local", "openai-compatible", str(model)),
                "label": f"local OpenAI-compatible / {model}",
                "provider": "openai-compatible",
                "model": model,
                "base_url": base_url,
                "base_url_host": _base_url_host(base_url),
                "enabled": enabled,
                "reason": None if enabled else (unavailable_reason or "local /models endpoint unavailable"),
                "api_key_env": None,
            }
        )
    return options


def _probe_openai_compatible_models(base_url: str) -> tuple[list[str], str | None]:
    url = f"{base_url.rstrip('/')}/models"
    request = urllib.request.Request(url, headers={"Accept": "application/json"}, method="GET")
    try:
        with urllib.request.urlopen(request, timeout=0.2) as response:
            payload = json.loads(response.read().decode("utf-8"))
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, OSError) as exc:
        return [], f"{type(exc).__name__}: {exc}"
    data = payload.get("data") if isinstance(payload, dict) else None
    if not isinstance(data, list):
        return [], "models response has no data list"
    models = [str(item.get("id")) for item in data if isinstance(item, dict) and item.get("id")]
    return models, None if models else "models response is empty"


def _llm_model_options() -> list[dict[str, Any]]:
    options: list[dict[str, Any]] = []
    configured = _configured_llm_option()
    if configured is not None:
        options.append(configured)
    configured_models = {
        str(configured.get("model"))
        for configured in options
        if str(configured.get("provider", "")).lower() in {"zhipu", "bigmodel", "zai", "z.ai"}
    }
    options.extend(_zhipu_llm_options(skip_models=configured_models))
    options.extend(_local_llm_options())
    return options


def _public_llm_option(option: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": option.get("id"),
        "label": option.get("label"),
        "provider": option.get("provider"),
        "model": option.get("model"),
        "base_url_host": option.get("base_url_host"),
        "enabled": bool(option.get("enabled")),
        "reason": option.get("reason"),
    }


def _resolve_llm_option(
    model_id: Any | None,
    *,
    options: list[dict[str, Any]] | None = None,
) -> dict[str, Any] | None:
    options = options if options is not None else _llm_model_options()
    requested_id = str(model_id or "")
    for option in options:
        if option["id"] == requested_id and option.get("enabled"):
            return option
    for option in options:
        if option.get("enabled"):
            return option
    return options[0] if options else None


def _apply_llm_option(option: dict[str, Any] | None) -> None:
    if option is None or not option.get("enabled"):
        return
    os.environ["SAGEFLOW_DEMO_LLM_BASE_URL"] = str(option["base_url"])
    os.environ["SAGEFLOW_DEMO_LLM_MODEL"] = str(option["model"])
    os.environ["SAGEFLOW_DEMO_LLM_PROVIDER"] = str(option["provider"])
    api_key_env = option.get("api_key_env")
    if isinstance(api_key_env, str) and os.environ.get(api_key_env):
        os.environ["SAGEFLOW_DEMO_LLM_API_KEY"] = os.environ[api_key_env]


def _live_dataset_info(runtime_config: dict[str, Any]) -> dict[str, Any]:
    event_limit = int(runtime_config.get("event_limit") or DEFAULT_EVENT_LIMIT)
    source = _select_dataset_source(event_limit)
    return {
        "dataset_file": _path_or_none(source.get("events_path")),
        "dataset_label": source.get("label"),
        "dataset_profile": source.get("id"),
        "event_limit": event_limit,
        "source_event_count": source.get("max_events"),
        "recommended_window_size": _recommended_window_size(event_limit),
    }


def _first_string(values: list[Any], fallback: str) -> str:
    for value in values:
        if value is not None and str(value).strip():
            return str(value).strip()
    return fallback


def _first_int(values: list[Any], fallback: int) -> int:
    for value in values:
        try:
            return int(value)
        except (TypeError, ValueError):
            continue
    return fallback


def _first_float(values: list[Any], fallback: float) -> float:
    for value in values:
        try:
            return float(value)
        except (TypeError, ValueError):
            continue
    return fallback


def _normalize_join_method(value: Any) -> str:
    method = str(value or "").strip()
    aliases = {
        "cluster_join": "clustered_join",
        "clusterjoin": "clustered_join",
        "clusteredjoin": "clustered_join",
    }
    return aliases.get(method.lower(), method)


def _available_join_methods(runtime_experiment: dict[str, Any]) -> list[str]:
    configured = [
        _normalize_join_method(value)
        for value in _as_list(runtime_experiment.get("join_methods", runtime_experiment.get("join_method")))
        if str(value or "").strip()
    ]
    options = [*configured, "clustered_join", "bruteforce_lazy", "ivf", "hnsw"]
    deduped: list[str] = []
    for method in options:
        if method not in deduped:
            deduped.append(method)
    return deduped


def _default_runtime_config(dataset_info: dict[str, Any]) -> dict[str, Any]:
    runtime_experiment = _runtime_experiment()
    event_limit = _select_event_limit(DEFAULT_EVENT_LIMIT)
    join_methods = _available_join_methods(runtime_experiment)
    parallelism_options = [
        _first_int([value], 1)
        for value in _as_list(runtime_experiment.get("parallelism"))
        if value is not None
    ] or [1]
    experiment_window_options = [
        _first_int([value], 0)
        for value in _as_list(runtime_experiment.get("window_sizes"))
        if value is not None
    ]
    window_options = _window_options_for_event_limit(event_limit)
    if event_limit >= int(runtime_experiment.get("limit") or 0):
        window_options = sorted(set([*window_options, *experiment_window_options]))
    threshold_options = [
        _first_float([value], 0.0)
        for value in _as_list(runtime_experiment.get("similarity_thresholds"))
        if value is not None
    ]
    recommended_window_size = int(dataset_info.get("recommended_window_size") or 16)
    window_size = _recommended_window_size(event_limit) or _first_int(window_options, recommended_window_size)
    if window_size <= 0:
        window_size = recommended_window_size
    parallelism = _first_int(parallelism_options, 1)
    if parallelism <= 0:
        parallelism = 1
    threshold = _first_float(threshold_options, 0.985)
    if not 0.0 < threshold <= 1.0:
        threshold = 0.985
    source = _select_dataset_source(event_limit)
    llm_option = _resolve_llm_option(None)

    return {
        "join_method": _first_string(join_methods, "bruteforce_lazy"),
        "similarity_threshold": threshold,
        "window_size": window_size,
        "event_limit": event_limit,
        "dataset_profile": source.get("id"),
        "dataset_label": source.get("label"),
        "events_path": _path_or_none(source.get("events_path")),
        "embedding_cache_path": _path_or_none(source.get("embedding_cache_path")),
        "source_event_count": source.get("max_events"),
        "parallelism": parallelism,
        "queue_capacity": _first_int([runtime_experiment.get("queue_capacity")], 1024),
        "runtime_timestamp_mode": str(runtime_experiment.get("runtime_timestamp_mode") or "event_time"),
        "runtime_event_interval_ms": _first_int([runtime_experiment.get("runtime_event_interval_ms")], 10),
        "available_join_methods": join_methods,
        "available_parallelism": sorted(set(parallelism_options)),
        "available_window_sizes": sorted(set(window_options or [window_size])),
        "available_event_limits": _available_event_limits(),
        "recommended_similarity_threshold": threshold,
        "recommended_window_size": _recommended_window_size(event_limit),
        "runtime_config_source": _path_or_none(_DEMO_CONFIG_RESOLVED_PATH),
        "runtime_experiment": _RUNTIME_EXPERIMENT_NAME,
        "llm_model_id": llm_option["id"] if llm_option is not None else None,
    }


def _coerce_runtime_config(
    payload: Any,
    *,
    current: dict[str, Any],
    dataset_info: dict[str, Any],
) -> dict[str, Any]:
    result = dict(current)
    if not isinstance(payload, dict):
        return result

    event_limit_changed = False
    if "event_limit" in payload:
        event_limit = _select_event_limit(payload.get("event_limit"))
        result["event_limit"] = event_limit
        result["available_event_limits"] = _available_event_limits()
        result["available_window_sizes"] = _window_options_for_event_limit(event_limit)
        result["recommended_window_size"] = _recommended_window_size(event_limit)
        event_limit_changed = True

    if "join_method" in payload:
        method = _normalize_join_method(payload.get("join_method"))
        if method:
            result["join_method"] = method

    if "similarity_threshold" in payload:
        threshold = _first_float([payload.get("similarity_threshold")], float(result["similarity_threshold"]))
        if 0.0 < threshold <= 1.0:
            result["similarity_threshold"] = threshold

    if "window_size" in payload:
        window_size = _first_int([payload.get("window_size")], int(result["window_size"]))
        if window_size > 0:
            result["window_size"] = window_size
    elif event_limit_changed:
        result["window_size"] = result["recommended_window_size"]

    if "parallelism" in payload:
        parallelism = _first_int([payload.get("parallelism")], int(result["parallelism"]))
        if parallelism > 0:
            result["parallelism"] = parallelism

    if "queue_capacity" in payload:
        queue_capacity = _first_int([payload.get("queue_capacity")], int(result.get("queue_capacity") or 1024))
        if queue_capacity > 0:
            result["queue_capacity"] = queue_capacity

    if "runtime_timestamp_mode" in payload:
        mode = str(payload.get("runtime_timestamp_mode") or "")
        if mode in {"event_time", "sequence"}:
            result["runtime_timestamp_mode"] = mode

    if "runtime_event_interval_ms" in payload:
        interval_ms = _first_int(
            [payload.get("runtime_event_interval_ms")],
            int(result.get("runtime_event_interval_ms") or 10),
        )
        if interval_ms > 0:
            result["runtime_event_interval_ms"] = interval_ms

    if "llm_model_id" in payload:
        llm_option = _resolve_llm_option(payload.get("llm_model_id"))
        if llm_option is not None and llm_option.get("enabled"):
            result["llm_model_id"] = llm_option["id"]

    if not 0.0 < float(result["similarity_threshold"]) <= 1.0:
        result["similarity_threshold"] = _default_runtime_config(dataset_info)["similarity_threshold"]
    event_limit = int(result.get("event_limit") or DEFAULT_EVENT_LIMIT)
    result["available_event_limits"] = _available_event_limits()
    result["available_window_sizes"] = _window_options_for_event_limit(event_limit)
    result["recommended_window_size"] = _recommended_window_size(event_limit)
    result["window_size"] = min(int(result["window_size"]), event_limit)
    result.update(
        {
            "dataset_profile": _select_dataset_source(event_limit).get("id"),
            "dataset_label": _select_dataset_source(event_limit).get("label"),
            "events_path": _path_or_none(_select_dataset_source(event_limit).get("events_path")),
            "embedding_cache_path": _path_or_none(_select_dataset_source(event_limit).get("embedding_cache_path")),
            "source_event_count": _select_dataset_source(event_limit).get("max_events"),
        }
    )
    return result


def _build_live_config(
    *,
    dataset: str,
    dataset_info: dict[str, Any],
    runtime_config: dict[str, Any],
    adapter: InMemorySageFlowSnapshotAdapter | None = None,
) -> dict[str, Any]:
    internal_llm_options = _llm_model_options()
    llm_options = [_public_llm_option(option) for option in internal_llm_options]
    selected_llm = _resolve_llm_option(runtime_config.get("llm_model_id"), options=internal_llm_options)
    return {
        "dataset_id": runtime_config.get("dataset_profile") or dataset,
        "dataset_label": runtime_config.get("dataset_label") or dataset_info.get("dataset_label"),
        "dataset_path": dataset_info.get("dataset_file"),
        "events_path": runtime_config.get("events_path") or dataset_info.get("dataset_file"),
        "embedding_cache_path": runtime_config.get("embedding_cache_path"),
        "event_limit": runtime_config.get("event_limit"),
        "source_event_count": runtime_config.get("source_event_count"),
        "embedding_model": _DEMO_CONFIG_EMBEDDING.get("model"),
        "embedding_dim": None,
        "join_method": adapter.join_method if adapter is not None else runtime_config.get("join_method"),
        "similarity_threshold": (
            adapter.similarity_threshold if adapter is not None else runtime_config.get("similarity_threshold")
        ),
        "window_size": adapter.window_size if adapter is not None else runtime_config.get("window_size"),
        "parallelism": adapter.parallelism if adapter is not None else runtime_config.get("parallelism"),
        "available_join_methods": runtime_config.get("available_join_methods"),
        "available_parallelism": runtime_config.get("available_parallelism"),
        "available_window_sizes": runtime_config.get("available_window_sizes"),
        "available_event_limits": runtime_config.get("available_event_limits"),
        "recommended_similarity_threshold": runtime_config.get("recommended_similarity_threshold"),
        "recommended_window_size": runtime_config.get("recommended_window_size"),
        "runtime_config_source": runtime_config.get("runtime_config_source"),
        "runtime_experiment": runtime_config.get("runtime_experiment"),
        "llm_model_id": selected_llm.get("id") if selected_llm is not None else runtime_config.get("llm_model_id"),
        "llm_model_options": llm_options,
        "llm_provider": selected_llm.get("provider") if selected_llm is not None else None,
        "llm_model": selected_llm.get("model") if selected_llm is not None else None,
        "llm_base_url": selected_llm.get("base_url") if selected_llm is not None else None,
        "llm_base_url_host": selected_llm.get("base_url_host") if selected_llm is not None else None,
        "experiment_summary_path": _path_or_none(_CONFIG_EXPERIMENT_SUMMARY),
    }


def _runtime_info_with_aliases(
    payload: dict[str, Any],
    *,
    adapter: InMemorySageFlowSnapshotAdapter,
    accepted_events: int,
    uptime_ms: float | None,
    stream_left_records: int,
    stream_right_records: int,
    active_window_records: int | None,
) -> dict[str, Any]:
    result = dict(payload)
    result["accepted_events"] = accepted_events
    result["queue_left_size"] = result.get("queued_left_records")
    result["queue_right_size"] = result.get("queued_right_records")
    result["window_size"] = adapter.window_size
    result["join_method"] = result.get("join_method") or adapter.join_method
    result["similarity_threshold"] = result.get("similarity_threshold") or adapter.similarity_threshold
    result["parallelism"] = result.get("parallelism") or adapter.parallelism
    result["stream_left_records"] = stream_left_records
    result["stream_right_records"] = stream_right_records
    result["active_window_records"] = active_window_records
    result["graph_id"] = None
    result["uptime_ms"] = uptime_ms
    return result


def _stream_side_counts(events: list[dict[str, Any]], *, window_size: int) -> tuple[int, int]:
    window_events = events[-window_size:] if window_size > 0 else events
    left_count = 0
    right_count = 0
    for event in window_events:
        side = event.get("side")
        if side is None and isinstance(event.get("metadata"), dict):
            side = event["metadata"].get("stream_side")
        if side == "left":
            left_count += 1
        elif side == "right":
            right_count += 1
    return left_count, right_count


def _event_payload_with_runtime_annotations(
    event: Any,
    *,
    side: str,
    cluster_id: str | None,
) -> dict[str, Any]:
    payload = _to_payload(event)
    if not isinstance(payload, dict):
        return {"event_id": str(payload), "side": side, "cluster_id": cluster_id}
    payload["side"] = side
    if cluster_id is not None:
        payload["cluster_id"] = cluster_id
    metadata = payload.get("metadata")
    if not isinstance(metadata, dict):
        metadata = {}
    metadata["stream_side"] = side
    if cluster_id is not None:
        metadata["cluster_id"] = cluster_id
    payload["metadata"] = metadata
    return payload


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
    contract: Any | None,
    insights: list[dict[str, Any]],
    all_insights: list[dict[str, Any]],
    llm_option: dict[str, Any] | None,
) -> dict[str, Any] | None:
    if response is None or contract is None:
        return None

    answer = None
    unavailable_reason = None
    if llm_option is not None and llm_option.get("enabled"):
        _apply_llm_option(llm_option)
        answer = generate_answer_from_contract(
            contract,
            allow_template_fallback=os.environ.get("BRISKSNAPSHOT_ALLOW_TEMPLATE_LLM") == "1",
        )
    else:
        unavailable_reason = (
            str(llm_option.get("reason"))
            if isinstance(llm_option, dict) and llm_option.get("reason")
            else "No enabled LLM service option is available"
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
    elif unavailable_reason is not None:
        status = "unavailable"

    return {
        "service": "LLM service",
        "provider": (
            llm_option.get("provider")
            if isinstance(llm_option, dict)
            else os.environ.get("SAGEFLOW_DEMO_LLM_PROVIDER") or _DEMO_CONFIG_LLM.get("provider")
        ),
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
        "model": (
            answer.model
            if answer is not None
            else str(llm_option.get("model") if isinstance(llm_option, dict) else os.environ.get("SAGEFLOW_DEMO_LLM_MODEL", ""))
        ),
        "base_url": (
            answer.base_url
            if answer is not None
            else str(llm_option.get("base_url") if isinstance(llm_option, dict) else os.environ.get("SAGEFLOW_DEMO_LLM_BASE_URL", ""))
        ),
        "base_url_host": (
            _base_url_host(answer.base_url)
            if answer is not None
            else (llm_option.get("base_url_host") if isinstance(llm_option, dict) else None)
        ),
        "selected_model_id": llm_option.get("id") if isinstance(llm_option, dict) else None,
        "latency_ms": answer.latency_ms if answer is not None else None,
        "prompt_hash": answer.prompt_hash if answer is not None else "",
        "prompt_tokens": answer.prompt_tokens if answer is not None else None,
        "completion_tokens": answer.completion_tokens if answer is not None else None,
        "error": (
            answer.error
            if answer is not None
            else unavailable_reason
            or "SAGEFLOW_DEMO_LLM_BASE_URL and SAGEFLOW_DEMO_LLM_MODEL are not configured"
        ),
        "template_fallback": bool(answer is not None and answer.status == "template_fallback"),
    }


def _build_live_replay_steps(
    dataset: str,
    *,
    event_limit: int | None = None,
    events_path: str | None = None,
    embedding_cache_path: str | None = None,
) -> list[dict[str, Any]]:
    if events_path:
        if embedding_cache_path:
            os.environ["SAGEFLOW_DEMO_EMBEDDING_CACHE"] = embedding_cache_path
        embedder = RealEmbeddingStep()
        raw_events = read_jsonl(Path(events_path))
        limit = int(event_limit or len(raw_events))
        steps = []
        for index, raw_event in enumerate(raw_events[:limit]):
            normalize_started = time.perf_counter()
            payload = dict(raw_event)
            normalize_ms = _elapsed_ms(normalize_started)
            embed_started = time.perf_counter()
            embedded_event = embedder.execute(payload)
            embed_ms = _elapsed_ms(embed_started)
            steps.append(
                {
                    "event": embedded_event,
                    "side": "left" if index % 3 == 0 else "right",
                    "stage_latency_ms": {
                        "normalize": normalize_ms,
                        "embed": embed_ms,
                    },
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
        embed_started = time.perf_counter()
        embedded_event = embedder.execute(raw_event)
        steps.append(
            {
                "event": embedded_event,
                "side": side_by_id[event_id],
                "stage_latency_ms": {
                    "normalize": None,
                    "embed": _elapsed_ms(embed_started),
                },
            }
        )
    return steps


def _build_operator_trace(
    *,
    step_event: Any,
    side: str,
    response: SageFlowServiceResponse | None,
    runtime_info: dict[str, Any],
    stage_latency_ms: dict[str, float | None],
    emitted_insight_count: int,
) -> list[dict[str, Any]]:
    window_size = 0
    cluster_id = "no match"
    cluster_size = 0
    neighbor_count = 0
    emitted_count = emitted_insight_count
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
            "latency_ms": stage_latency_ms.get("ingest"),
        },
        {
            "stage": "normalize",
            "label": "Normalize schema",
            "before": "JSON event",
            "after": "VectorStreamEvent",
            "delta": "schema fields verified for replay",
            "latency_ms": stage_latency_ms.get("normalize"),
        },
        {
            "stage": "embed",
            "label": "Attach embedding",
            "before": "raw public advisory",
            "after": f"{len(step_event.embedding)}d vector",
            "delta": _embedding_delta(step_event),
            "latency_ms": stage_latency_ms.get("embed"),
        },
        {
            "stage": "join",
            "label": "Vector runtime join",
            "before": f"{runtime_info.get('retained_left_records', 0)} left / {runtime_info.get('retained_right_records', 0)} right",
            "after": f"{runtime_info.get('emitted_pairs', 0)} emitted pairs",
            "delta": f"{neighbor_count} current neighbors",
            "latency_ms": stage_latency_ms.get("join"),
        },
        {
            "stage": "snapshot",
            "label": "Window snapshot contract",
            "before": f"window={window_size}",
            "after": f"{cluster_id} · {cluster_size} events",
            "delta": f"{source_count} sources represented",
            "latency_ms": stage_latency_ms.get("snapshot"),
        },
        {
            "stage": "handoff",
            "label": "Application handoff",
            "before": "runtime state",
            "after": "snapshot/routing-ready JSON",
            "delta": f"{emitted_count} newly emitted insights",
            "latency_ms": stage_latency_ms.get("handoff"),
        },
    ]


def _summarize_replay_events(dataset_id: str, events: list[dict[str, Any]]) -> dict[str, Any]:
    event_payloads = [item.get("event") for item in events]
    sources = {getattr(event, "source", None) for event in event_payloads if event is not None}
    high_severity_events = sum(
        1
        for event in event_payloads
        if event is not None and float(getattr(event, "severity", 0.0) or 0.0) >= 0.70
    )
    return {
        "dataset": dataset_id,
        "event_count": len(events),
        "source_count": len([source for source in sources if source]),
        "high_severity_events": high_severity_events,
    }


class LiveReplayController:
    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._thread: threading.Thread | None = None
        self._stop_event = threading.Event()
        self._dataset = DEFAULT_LIVE_DATASET
        self._runtime_config = _default_runtime_config({"recommended_window_size": DEFAULT_EVENT_LIMIT})
        self._dataset_info = _live_dataset_info(self._runtime_config)
        self._events = _build_live_replay_steps(
            self._dataset,
            event_limit=int(self._runtime_config["event_limit"]),
            events_path=str(self._runtime_config.get("events_path") or ""),
            embedding_cache_path=str(self._runtime_config.get("embedding_cache_path") or ""),
        )
        self._demo_summary = _summarize_replay_events(str(self._runtime_config["dataset_profile"]), self._events)
        self._adapter: InMemorySageFlowSnapshotAdapter | None = None
        self._state = self._initial_state(frame_interval_ms=900)

    def _reload_events_locked(self) -> None:
        self._dataset_info = _live_dataset_info(self._runtime_config)
        self._events = _build_live_replay_steps(
            self._dataset,
            event_limit=int(self._runtime_config["event_limit"]),
            events_path=str(self._runtime_config.get("events_path") or ""),
            embedding_cache_path=str(self._runtime_config.get("embedding_cache_path") or ""),
        )
        self._demo_summary = _summarize_replay_events(str(self._runtime_config["dataset_profile"]), self._events)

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
            "config": _build_live_config(
                dataset=self._dataset,
                dataset_info=self._dataset_info,
                runtime_config=self._runtime_config,
            ),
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

    def reset(
        self,
        *,
        frame_interval_ms: int | None = None,
        runtime_config: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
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
            self._runtime_config = _coerce_runtime_config(
                runtime_config,
                current=self._runtime_config,
                dataset_info=self._dataset_info,
            )
            self._reload_events_locked()
            self._state = self._initial_state(frame_interval_ms=max(interval, 100))
            return json.loads(json.dumps(self._state))

    def start(
        self,
        *,
        frame_interval_ms: int | None = None,
        runtime_config: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        with self._lock:
            if frame_interval_ms is not None:
                self._state["frame_interval_ms"] = max(int(frame_interval_ms), 100)
            if self._thread is not None and self._thread.is_alive():
                return json.loads(json.dumps(self._state))
            self._runtime_config = _coerce_runtime_config(
                runtime_config,
                current=self._runtime_config,
                dataset_info=self._dataset_info,
            )
            self._reload_events_locked()
            self._close_adapter(self._detach_adapter_locked())
            self._state = self._initial_state(frame_interval_ms=int(self._state["frame_interval_ms"]))

            self._adapter = InMemorySageFlowSnapshotAdapter(
                window_size=int(self._runtime_config["window_size"]),
                similarity_threshold=float(self._runtime_config["similarity_threshold"]),
                queue_capacity=int(self._runtime_config.get("queue_capacity") or 1024),
                join_method=str(self._runtime_config["join_method"]),
                runtime_timestamp_mode=str(self._runtime_config.get("runtime_timestamp_mode") or "event_time"),
                runtime_event_interval_ms=int(self._runtime_config.get("runtime_event_interval_ms") or 10),
                parallelism=int(self._runtime_config["parallelism"]),
            )
            self._state["mode"] = "live"
            self._state["running"] = True
            self._state["error"] = None
            self._state["started_at_ms"] = time.time() * 1000
            self._state["config"] = _build_live_config(
                dataset=self._dataset,
                dataset_info=self._dataset_info,
                runtime_config=self._runtime_config,
                adapter=self._adapter,
            )

            self._thread = threading.Thread(
                target=self._replay_loop,
                args=(self._stop_event, list(self._events)),
                daemon=True,
            )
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
            self._state["config"] = _build_live_config(
                dataset=self._dataset,
                dataset_info=self._dataset_info,
                runtime_config=self._runtime_config,
                adapter=self._adapter,
            )
            state = json.loads(json.dumps(self._state))
            started_at = self._state.get("started_at_ms")
            if started_at is not None and self._state["running"]:
                state["elapsed_ms"] = round(time.time() * 1000 - float(started_at), 1)
            return state

    def _replay_loop(self, stop_event: threading.Event, events: list[dict[str, Any]]) -> None:
        try:
            self._run_replay_loop(stop_event, events)
        except Exception as exc:
            adapter = None
            with self._lock:
                if self._stop_event is not stop_event:
                    return
                self._state["running"] = False
                self._state["mode"] = "error"
                self._state["error"] = f"{type(exc).__name__}: {exc}"
                adapter = self._detach_adapter_locked()
            self._close_adapter(adapter)

    def _run_replay_loop(self, stop_event: threading.Event, events: list[dict[str, Any]]) -> None:
        for index, event in enumerate(events, start=1):
            if stop_event.is_set():
                break

            adapter = None
            with self._lock:
                if self._stop_event is not stop_event:
                    break
                adapter = self._adapter
            if adapter is None:
                break

            step_started = time.perf_counter()
            stage_latency_ms = dict(event.get("stage_latency_ms") or {})
            ingest_started = time.perf_counter()
            step_event = event["event"]
            side = str(event["side"])
            stage_latency_ms["ingest"] = _elapsed_ms(ingest_started)

            join_started = time.perf_counter()
            response = adapter.process_dual_source_event(step_event, side=side)
            stage_latency_ms["join"] = _elapsed_ms(join_started)

            handoff_started = time.perf_counter()
            new_insights = _derive_insights(response) if response is not None else []
            stage_latency_ms["handoff"] = _elapsed_ms(handoff_started)
            with self._lock:
                started_at_ms = self._state.get("started_at_ms")
            uptime_ms = (
                round(time.time() * 1000 - float(started_at_ms), 1)
                if started_at_ms is not None
                else None
            )
            runtime_info = adapter.runtime_info().to_dict()
            latest_snapshot = response.window_snapshot if response is not None else adapter.get_latest_snapshot()

            contract = None
            snapshot_contract = None
            if response is not None:
                snapshot_started = time.perf_counter()
                contract = build_snapshot_contract(response)
                snapshot_contract = contract.to_dict()
                stage_latency_ms["snapshot"] = _elapsed_ms(snapshot_started)
            else:
                stage_latency_ms["snapshot"] = None

            annotated_event = _event_payload_with_runtime_annotations(
                step_event,
                side=side,
                cluster_id=response.active_cluster.cluster_id if response is not None else None,
            )
            with self._lock:
                projected_events = [*self._state["events"], annotated_event]
            stream_left_records, stream_right_records = _stream_side_counts(
                projected_events,
                window_size=adapter.window_size,
            )
            active_window_records = latest_snapshot.window_size if latest_snapshot is not None else None
            runtime_info = _runtime_info_with_aliases(
                runtime_info,
                adapter=adapter,
                accepted_events=index,
                uptime_ms=uptime_ms,
                stream_left_records=stream_left_records,
                stream_right_records=stream_right_records,
                active_window_records=active_window_records,
            )
            operator_trace = _build_operator_trace(
                step_event=step_event,
                side=side,
                response=response,
                runtime_info=runtime_info,
                stage_latency_ms=stage_latency_ms,
                emitted_insight_count=len(new_insights),
            )

            with self._lock:
                if self._stop_event is not stop_event:
                    break
                all_insights = _select_current_insights([*self._state["insights"], *new_insights])
                llm_option = _resolve_llm_option(self._runtime_config.get("llm_model_id"))
            llm_response = _build_llm_response(
                response=response,
                contract=contract,
                insights=new_insights,
                all_insights=all_insights,
                llm_option=llm_option,
            )
            stage_latency_ms["llm"] = (
                _round_ms(llm_response.get("latency_ms"))
                if isinstance(llm_response, dict) and isinstance(llm_response.get("latency_ms"), (int, float))
                else None
            )
            step_ms = _elapsed_ms(step_started)
            if stop_event.is_set():
                break
            with self._lock:
                if stop_event.is_set() or self._stop_event is not stop_event:
                    break
                elapsed_ms = round(time.time() * 1000 - float(self._state["started_at_ms"]), 1)
                self._state["events"].append(annotated_event)
                self._state["insights"] = all_insights
                self._state["current_step"] = index
                self._state["elapsed_ms"] = elapsed_ms
                self._state["current_response"] = (
                    {
                        "event": _event_payload_with_runtime_annotations(
                            response.event,
                            side=str(event["side"]),
                            cluster_id=response.active_cluster.cluster_id,
                        ),
                        "active_cluster": _to_payload(response.active_cluster),
                        "novelty_score": response.novelty_score,
                        "nearest_neighbors": _to_payload(response.nearest_neighbors),
                        "window_snapshot": _to_payload(response.window_snapshot),
                        "emitted_insights": new_insights,
                        "step_duration_ms": step_ms,
                        "stage_latency_ms": stage_latency_ms,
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
            if index < len(events) and not stop_event.wait(interval_seconds):
                continue

        adapter = None
        with self._lock:
            if self._stop_event is not stop_event:
                return
            self._state["running"] = False
            self._state["completed"] = self._state["current_step"] >= len(events)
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
            state = CONTROLLER.start(
                frame_interval_ms=payload.get("frame_interval_ms"),
                runtime_config=payload.get("runtime_config") if isinstance(payload.get("runtime_config"), dict) else None,
            )
            self._send_json(state)
            return
        if self.path == "/api/live/reset":
            state = CONTROLLER.reset(
                frame_interval_ms=payload.get("frame_interval_ms"),
                runtime_config=payload.get("runtime_config") if isinstance(payload.get("runtime_config"), dict) else None,
            )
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

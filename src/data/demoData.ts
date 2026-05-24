import type {
  ApplicationPipeline,
  BriskSnapshotScenario,
  ClusterSnapshot,
  EventTraceStep,
  RuntimePipelineStage,
  SageFlowDemoRunResult,
  ScaleEvidenceRow,
  VariantComparisonRow,
  VectorSnapshotInsight,
  VectorStreamEvent,
} from '../types';
import {
  MEDIUM_BASELINE_EVENTS,
  MEDIUM_BASELINE_RUN_RESULT,
  MEDIUM_BASELINE_TRACE,
} from './mediumPreparedData';

const baselineEvents: VectorStreamEvent[] = [
  {
    event_id: 'cve-2024-3400-nvd',
    source: 'nvd',
    timestamp: '2024-04-15T12:00:00Z',
    summary:
      'NVD 记录 CVE-2024-3400：PAN-OS GlobalProtect 与 telemetry 路径存在命令注入，可导致远程代码执行。',
    severity: 0.98,
    tags: ['pan-os', 'globalprotect', 'telemetry', 'command-injection', 'cve-2024-3400'],
  },
  {
    event_id: 'pan-2024-3400-vendor',
    source: 'vendor_advisory',
    timestamp: '2024-04-12T08:00:00Z',
    summary:
      'Palo Alto Networks 公告 PAN-SA-2024-0002 指出，在开启 device telemetry 时，CVE-2024-3400 可被未认证利用。',
    severity: 0.97,
    tags: ['pan-os', 'globalprotect', 'telemetry', 'command-injection', 'cve-2024-3400'],
  },
  {
    event_id: 'cisa-2024-3400-kev',
    source: 'cisa_kev',
    timestamp: '2024-04-14T09:30:00Z',
    summary:
      'CISA 将 CVE-2024-3400 纳入 KEV 目录，说明该漏洞已被用于攻击互联网暴露的 PAN-OS 设备。',
    severity: 0.99,
    tags: ['pan-os', 'globalprotect', 'exploited', 'kev', 'cve-2024-3400'],
  },
  {
    event_id: 'cve-2024-3094-nvd',
    source: 'nvd',
    timestamp: '2024-03-30T08:30:00Z',
    summary:
      'NVD 将 CVE-2024-3094 描述为 XZ Utils 供应链后门，影响 liblzma，并可能劫持 OpenSSH 认证路径。',
    severity: 0.96,
    tags: ['xz-utils', 'liblzma', 'supply-chain', 'ssh-backdoor', 'cve-2024-3094'],
  },
  {
    event_id: 'redhat-2024-3094-advisory',
    source: 'vendor_advisory',
    timestamp: '2024-03-29T10:00:00Z',
    summary:
      'Red Hat 针对 CVE-2024-3094 的安全指导建议回退受影响的 xz-utils 构建，并检查异常 SSH 行为。',
    severity: 0.93,
    tags: ['xz-utils', 'liblzma', 'supply-chain', 'ssh-backdoor', 'cve-2024-3094'],
  },
  {
    event_id: 'cisa-2024-3094-alert',
    source: 'cisa_alert',
    timestamp: '2024-03-29T14:00:00Z',
    summary:
      'CISA 警报 AA24-084A 要求防守方排查 XZ Utils 投毒后门，并关注 Linux 主机上的 OpenSSH 异常。',
    severity: 0.95,
    tags: ['xz-utils', 'liblzma', 'supply-chain', 'ssh-backdoor', 'cve-2024-3094'],
  },
  {
    event_id: 'cve-2024-6387-nvd',
    source: 'nvd',
    timestamp: '2024-07-01T11:00:00Z',
    summary:
      'NVD 记录 regreSSHion（CVE-2024-6387）：OpenSSH server 的 signal-handler race 可能导致未认证远程代码执行。',
    severity: 0.97,
    tags: ['openssh', 'regresshion', 'signal-race', 'sshd', 'cve-2024-6387'],
  },
];

function cloneClusters(clusters: ClusterSnapshot[]): ClusterSnapshot[] {
  return clusters.map((cluster) => ({
    ...cluster,
    member_ids: [...cluster.member_ids],
    top_tags: [...cluster.top_tags],
    source_breakdown: { ...cluster.source_breakdown },
  }));
}

function cloneInsights(insights: VectorSnapshotInsight[]): VectorSnapshotInsight[] {
  return insights.map((insight) => ({
    ...insight,
    supporting_neighbor_ids: [...insight.supporting_neighbor_ids],
  }));
}

const baselineRunResult: SageFlowDemoRunResult = {
  processed_event_count: 7,
  insight_count: 3,
  insights: [
    {
      insight_id: 'correlated-cve-2024-3400-nvd',
      insight_type: 'correlated_vulnerability',
      title: 'vector runtime 聚合出跨源漏洞证据簇',
      summary:
        'cluster-1 将 NVD、厂商公告与 CISA KEV 记录聚合到同一个 PAN-OS 主题簇里，上层应用可以直接读取 cluster_id、source_breakdown 与 supporting neighbors。',
      severity: 'high',
      related_event_id: 'cve-2024-3400-nvd',
      related_cluster_id: 'cluster-1',
      supporting_neighbor_ids: ['pan-2024-3400-vendor', 'cisa-2024-3400-kev'],
    },
    {
      insight_id: 'correlated-cve-2024-3094-nvd',
      insight_type: 'correlated_vulnerability',
      title: 'vector runtime 聚合出跨源漏洞证据簇',
      summary:
        'cluster-2 将 XZ Utils 供应链事件的 NVD、Red Hat 与 CISA 证据收敛为同一份窗口快照，便于后续归因与修复建议链路复用。',
      severity: 'high',
      related_event_id: 'cve-2024-3094-nvd',
      related_cluster_id: 'cluster-2',
      supporting_neighbor_ids: ['redhat-2024-3094-advisory', 'cisa-2024-3094-alert'],
    },
    {
      insight_id: 'emerging-cve-2024-6387-nvd',
      insight_type: 'emerging_pattern',
      title: 'vector runtime 暴露出新的高风险漏洞主题',
      summary:
        'regreSSHion 以单点高严重度事件进入窗口，尚未被现有热点簇吸收，因此被保留为独立 emerging pattern 合同。',
      severity: 'critical',
      related_event_id: 'cve-2024-6387-nvd',
      related_cluster_id: 'cluster-3',
      supporting_neighbor_ids: [],
    },
  ],
  final_snapshot: {
    generated_at: '2024-07-01T11:00:00Z',
    window_size: 7,
    cluster_count: 3,
    latest_event_id: 'cve-2024-6387-nvd',
    hot_clusters: [
      {
        cluster_id: 'cluster-1',
        size: 3,
        average_severity: 0.98,
        member_ids: ['cve-2024-3400-nvd', 'pan-2024-3400-vendor', 'cisa-2024-3400-kev'],
        top_tags: ['pan-os', 'globalprotect', 'cve-2024-3400'],
        source_breakdown: { nvd: 1, vendor_advisory: 1, cisa_kev: 1 },
      },
      {
        cluster_id: 'cluster-2',
        size: 3,
        average_severity: 0.9467,
        member_ids: ['cve-2024-3094-nvd', 'redhat-2024-3094-advisory', 'cisa-2024-3094-alert'],
        top_tags: ['xz-utils', 'liblzma', 'supply-chain'],
        source_breakdown: { nvd: 1, vendor_advisory: 1, cisa_alert: 1 },
      },
      {
        cluster_id: 'cluster-3',
        size: 1,
        average_severity: 0.97,
        member_ids: ['cve-2024-6387-nvd'],
        top_tags: ['openssh', 'regresshion', 'signal-race'],
        source_breakdown: { nvd: 1 },
      },
    ],
    source_breakdown: {
      nvd: 3,
      vendor_advisory: 2,
      cisa_kev: 1,
      cisa_alert: 1,
    },
  },
};

const baselineTrace: EventTraceStep[] = [
  {
    eventId: 'cve-2024-3400-nvd',
    clusterId: 'cluster-1',
    clusterSize: 1,
    noveltyScore: 1,
    emittedInsightIds: ['emerging-cve-2024-3400-nvd'],
    nearestNeighborIds: [],
    windowSize: 1,
    note: '第一条主源记录来自 NVD，窗口里先出现一个孤立的高危 PAN-OS 节点。',
  },
  {
    eventId: 'pan-2024-3400-vendor',
    clusterId: 'cluster-1',
    clusterSize: 2,
    noveltyScore: 0.018,
    emittedInsightIds: [],
    nearestNeighborIds: ['cve-2024-3400-nvd'],
    windowSize: 2,
    note: '厂商公告到达后，vector runtime 在同一窗口里把它吸收到 PAN-OS 主题簇。',
  },
  {
    eventId: 'cisa-2024-3400-kev',
    clusterId: 'cluster-1',
    clusterSize: 3,
    noveltyScore: 0.011,
    emittedInsightIds: ['correlated-cve-2024-3400-nvd'],
    nearestNeighborIds: ['pan-2024-3400-vendor', 'cve-2024-3400-nvd'],
    windowSize: 3,
    note: '第三条来自 CISA KEV 的 exploited 证据闭合了跨源簇，snapshot 合同首次可直接交给上层。',
  },
  {
    eventId: 'cve-2024-3094-nvd',
    clusterId: 'cluster-2',
    clusterSize: 1,
    noveltyScore: 0.211,
    emittedInsightIds: ['emerging-cve-2024-3094-nvd'],
    nearestNeighborIds: ['cve-2024-3400-nvd'],
    windowSize: 4,
    note: '新的 XZ Utils 主源记录进入窗口，但与现有 PAN-OS 簇保持明显语义距离。',
  },
  {
    eventId: 'redhat-2024-3094-advisory',
    clusterId: 'cluster-2',
    clusterSize: 2,
    noveltyScore: 0.019,
    emittedInsightIds: [],
    nearestNeighborIds: ['cve-2024-3094-nvd'],
    windowSize: 5,
    note: 'Red Hat 公告到达后，第二个漏洞主题簇开始成形。',
  },
  {
    eventId: 'cisa-2024-3094-alert',
    clusterId: 'cluster-2',
    clusterSize: 3,
    noveltyScore: 0.014,
    emittedInsightIds: ['correlated-cve-2024-3094-nvd'],
    nearestNeighborIds: ['redhat-2024-3094-advisory', 'cve-2024-3094-nvd'],
    windowSize: 6,
    note: 'CISA 警报补足第三个跨源证据点，XZ 供应链簇被稳定输出。',
  },
  {
    eventId: 'cve-2024-6387-nvd',
    clusterId: 'cluster-3',
    clusterSize: 1,
    noveltyScore: 0.287,
    emittedInsightIds: ['emerging-cve-2024-6387-nvd'],
    nearestNeighborIds: [],
    windowSize: 7,
    note: 'regreSSHion 在当前窗口里没有足够支撑证据，因此保留为独立 emerging pattern。',
  },
];

const strictThresholdRunResult: SageFlowDemoRunResult = {
  processed_event_count: 7,
  insight_count: 1,
  insights: [
    {
      insight_id: 'emerging-cve-2024-6387-nvd',
      insight_type: 'emerging_pattern',
      title: 'vector runtime 暴露出新的高风险漏洞主题',
      summary: '更严格的相似度阈值抑制了跨源合并，最终只有 regreSSHion 仍以独立高危模式暴露出来。',
      severity: 'critical',
      related_event_id: 'cve-2024-6387-nvd',
      related_cluster_id: 'cluster-5',
      supporting_neighbor_ids: [],
    },
  ],
  final_snapshot: {
    generated_at: '2024-07-01T11:00:00Z',
    window_size: 7,
    cluster_count: 5,
    latest_event_id: 'cve-2024-6387-nvd',
    hot_clusters: [
      {
        cluster_id: 'cluster-1',
        size: 2,
        average_severity: 0.98,
        member_ids: ['pan-2024-3400-vendor', 'cisa-2024-3400-kev'],
        top_tags: ['pan-os', 'globalprotect', 'cve-2024-3400'],
        source_breakdown: { vendor_advisory: 1, cisa_kev: 1 },
      },
      {
        cluster_id: 'cluster-2',
        size: 1,
        average_severity: 0.98,
        member_ids: ['cve-2024-3400-nvd'],
        top_tags: ['pan-os', 'globalprotect', 'telemetry'],
        source_breakdown: { nvd: 1 },
      },
      {
        cluster_id: 'cluster-3',
        size: 2,
        average_severity: 0.94,
        member_ids: ['redhat-2024-3094-advisory', 'cisa-2024-3094-alert'],
        top_tags: ['xz-utils', 'liblzma', 'supply-chain'],
        source_breakdown: { vendor_advisory: 1, cisa_alert: 1 },
      },
      {
        cluster_id: 'cluster-4',
        size: 1,
        average_severity: 0.96,
        member_ids: ['cve-2024-3094-nvd'],
        top_tags: ['xz-utils', 'liblzma', 'ssh-backdoor'],
        source_breakdown: { nvd: 1 },
      },
      {
        cluster_id: 'cluster-5',
        size: 1,
        average_severity: 0.97,
        member_ids: ['cve-2024-6387-nvd'],
        top_tags: ['openssh', 'regresshion', 'signal-race'],
        source_breakdown: { nvd: 1 },
      },
    ],
    source_breakdown: { nvd: 3, vendor_advisory: 2, cisa_kev: 1, cisa_alert: 1 },
  },
};

const shortWindowRunResult: SageFlowDemoRunResult = {
  processed_event_count: 7,
  insight_count: 2,
  insights: [
    {
      insight_id: 'correlated-cve-2024-3094-nvd',
      insight_type: 'correlated_vulnerability',
      title: 'vector runtime 聚合出跨源漏洞证据簇',
      summary: '窗口缩短后，较早的 PAN-OS 记录被快速淘汰，但 XZ Utils 三元簇仍在最近窗口里保持稳定。',
      severity: 'high',
      related_event_id: 'cve-2024-3094-nvd',
      related_cluster_id: 'cluster-1',
      supporting_neighbor_ids: ['redhat-2024-3094-advisory', 'cisa-2024-3094-alert'],
    },
    {
      insight_id: 'emerging-cve-2024-6387-nvd',
      insight_type: 'emerging_pattern',
      title: 'vector runtime 暴露出新的高风险漏洞主题',
      summary: '短窗口提升了近态响应，regreSSHion 仍以独立高危记录留在窗口尾部。',
      severity: 'critical',
      related_event_id: 'cve-2024-6387-nvd',
      related_cluster_id: 'cluster-2',
      supporting_neighbor_ids: [],
    },
  ],
  final_snapshot: {
    generated_at: '2024-07-01T11:00:00Z',
    window_size: 4,
    cluster_count: 2,
    latest_event_id: 'cve-2024-6387-nvd',
    hot_clusters: [
      {
        cluster_id: 'cluster-1',
        size: 3,
        average_severity: 0.9467,
        member_ids: ['cve-2024-3094-nvd', 'redhat-2024-3094-advisory', 'cisa-2024-3094-alert'],
        top_tags: ['xz-utils', 'liblzma', 'supply-chain'],
        source_breakdown: { nvd: 1, vendor_advisory: 1, cisa_alert: 1 },
      },
      {
        cluster_id: 'cluster-2',
        size: 1,
        average_severity: 0.97,
        member_ids: ['cve-2024-6387-nvd'],
        top_tags: ['openssh', 'regresshion', 'signal-race'],
        source_breakdown: { nvd: 1 },
      },
    ],
    source_breakdown: { nvd: 2, vendor_advisory: 1, cisa_alert: 1 },
  },
};

const reorderedEvents: VectorStreamEvent[] = [
  baselineEvents[1],
  baselineEvents[0],
  baselineEvents[4],
  baselineEvents[3],
  baselineEvents[2],
  baselineEvents[5],
  baselineEvents[6],
];

const reorderedTrace: EventTraceStep[] = [
  {
    eventId: 'pan-2024-3400-vendor',
    clusterId: 'cluster-1',
    clusterSize: 1,
    noveltyScore: 1,
    emittedInsightIds: [],
    nearestNeighborIds: [],
    windowSize: 1,
    note: '厂商公告先到，窗口先看到的是 context source，而不是主告警。',
  },
  {
    eventId: 'cve-2024-3400-nvd',
    clusterId: 'cluster-1',
    clusterSize: 2,
    noveltyScore: 0.019,
    emittedInsightIds: ['emerging-cve-2024-3400-nvd'],
    nearestNeighborIds: ['pan-2024-3400-vendor'],
    windowSize: 2,
    note: '主源 NVD 记录后到，但仍能命中已有厂商公告上下文。',
  },
  {
    eventId: 'redhat-2024-3094-advisory',
    clusterId: 'cluster-2',
    clusterSize: 1,
    noveltyScore: 0.217,
    emittedInsightIds: [],
    nearestNeighborIds: ['cve-2024-3400-nvd'],
    windowSize: 3,
    note: '第二个主题提前由供应商公告开启，窗口中同时维护两条漏洞语义轨道。',
  },
  {
    eventId: 'cve-2024-3094-nvd',
    clusterId: 'cluster-2',
    clusterSize: 2,
    noveltyScore: 0.021,
    emittedInsightIds: ['emerging-cve-2024-3094-nvd'],
    nearestNeighborIds: ['redhat-2024-3094-advisory'],
    windowSize: 4,
    note: 'XZ Utils 的主源记录后到，改变了洞察触发时刻，但不改变最终簇归属。',
  },
  {
    eventId: 'cisa-2024-3400-kev',
    clusterId: 'cluster-1',
    clusterSize: 3,
    noveltyScore: 0.012,
    emittedInsightIds: ['correlated-cve-2024-3400-nvd'],
    nearestNeighborIds: ['pan-2024-3400-vendor', 'cve-2024-3400-nvd'],
    windowSize: 5,
    note: '当 exploited 证据晚到时，PAN-OS 合同直到第五步才闭合。',
  },
  {
    eventId: 'cisa-2024-3094-alert',
    clusterId: 'cluster-2',
    clusterSize: 3,
    noveltyScore: 0.013,
    emittedInsightIds: ['correlated-cve-2024-3094-nvd'],
    nearestNeighborIds: ['redhat-2024-3094-advisory', 'cve-2024-3094-nvd'],
    windowSize: 6,
    note: 'XZ 供应链簇在第六步闭合，顺序变化只影响“何时可见”。',
  },
  {
    eventId: 'cve-2024-6387-nvd',
    clusterId: 'cluster-3',
    clusterSize: 1,
    noveltyScore: 0.287,
    emittedInsightIds: ['emerging-cve-2024-6387-nvd'],
    nearestNeighborIds: [],
    windowSize: 7,
    note: '最终快照与 baseline 的主题结构一致，但观众看到的合同出现顺序不同。',
  },
];

const reorderedRunResult: SageFlowDemoRunResult = {
  processed_event_count: 7,
  insight_count: baselineRunResult.insight_count,
  insights: cloneInsights(baselineRunResult.insights),
  final_snapshot: baselineRunResult.final_snapshot
    ? {
        ...baselineRunResult.final_snapshot,
        hot_clusters: cloneClusters(baselineRunResult.final_snapshot.hot_clusters),
        source_breakdown: { ...baselineRunResult.final_snapshot.source_breakdown },
      }
    : null,
};

export const SCENARIOS: BriskSnapshotScenario[] = [
  {
    id: 'baseline',
    label: 'Medium CVE Replay',
    accent: '#d97706',
    summary: '24 条公开漏洞情报在持久 vector runtime 中收敛为 6 个证据簇和 18 个快照洞察。',
    scenarioNote:
      'source=情报来源，event=漏洞记录，cluster=runtime 在窗口内维护的同一漏洞家族。',
    parameters: {
      windowSize: 28,
      similarityThreshold: 0.985,
      eventOrdering: 'medium prepared replay across five source classes',
    },
    events: MEDIUM_BASELINE_EVENTS,
    trace: MEDIUM_BASELINE_TRACE,
    runResult: MEDIUM_BASELINE_RUN_RESULT,
    performance: {
      headline: '最适合现场解释“多 source + embedding + persistent runtime contract”完整闭环。',
      kpis: [
        { label: '吞吐', value: '64 ev/s', helper: '2,400-event replay, Python demo path' },
        { label: '端到端墙钟', value: '37.6 s', helper: '含 SAGE 环境与 runtime 启动' },
        { label: '活跃窗口', value: '28 records', helper: 'bounded semantic state' },
        { label: '合同数', value: '18', helper: '12 个 correlated + 6 个 emerging' },
      ],
      stageTimings: [
        { stage: '多源归一化', latencyMs: 1.2, note: '把 NVD、CISA、厂商公告和研究记录压到统一事件形状' },
        { stage: '文本 embedding', latencyMs: 2.1, note: '在编排层生成稳定向量' },
        { stage: '持久窗口 join', latencyMs: 4.6, note: 'vector runtime 在 bounded window 内做相似连接' },
        { stage: 'cluster 合同物化', latencyMs: 2.7, note: '输出 cluster_id、source_breakdown 与 neighbors' },
        { stage: '合同外发', latencyMs: 1.2, note: '交给 UI 与上层应用消费' },
      ],
    },
  },
  {
    id: 'strict-threshold',
    label: 'Tighter Threshold',
    accent: '#f59e0b',
    summary: '提高相似度门槛后，跨源证据更保守，最终只留下独立的高风险主题。',
    scenarioNote: '用于解释为什么 contract-level interpretability 依赖阈值调校，而不是只看是否“有邻居”。',
    parameters: {
      windowSize: 16,
      similarityThreshold: 0.94,
      eventOrdering: 'same replay, stricter merge policy',
    },
    events: baselineEvents,
    trace: baselineTrace.map((step) => ({
      ...step,
      emittedInsightIds: step.eventId === 'cve-2024-6387-nvd' ? ['emerging-cve-2024-6387-nvd'] : [],
      note:
        step.eventId === 'cisa-2024-3400-kev' || step.eventId === 'cisa-2024-3094-alert'
          ? '更高阈值阻断了三元闭合，系统保留更多单点证据。'
          : step.note,
    })),
    runResult: strictThresholdRunResult,
    performance: {
      headline: '误合并更低，但跨源漏洞快照显著减少。',
      kpis: [
        { label: '吞吐', value: '44.9k events/s', helper: '额外筛选略微压低吞吐' },
        { label: 'E2E P95', value: '9.4 ms', helper: '相似度判断更严格' },
        { label: '快照导出 P95', value: '3.7 ms', helper: '合同生成更保守' },
        { label: '合同数', value: '1', helper: '只保留独立高危主题' },
      ],
      stageTimings: [
        { stage: '双源归一化', latencyMs: 0.9, note: '输入处理不变' },
        { stage: '文本 embedding', latencyMs: 1.7, note: '向量仍在编排层生成' },
        { stage: '窗口 join', latencyMs: 3.8, note: '更严格的阈值抑制合并' },
        { stage: 'cluster 合同物化', latencyMs: 2.0, note: '更多记录以单点形式留在窗口里' },
        { stage: '合同外发', latencyMs: 1.0, note: '只剩少量但更保守的结果' },
      ],
    },
  },
  {
    id: 'short-window',
    label: 'Shorter Window',
    accent: '#0f766e',
    summary: '窗口缩短后，较早的 PAN-OS 主题会被快速遗忘，系统更偏向近态脉冲。',
    scenarioNote: '用于解释 retention horizon 如何改变上层看到的 source coverage。',
    parameters: {
      windowSize: 4,
      similarityThreshold: 0.89,
      eventOrdering: 'same replay, shorter retention horizon',
    },
    events: baselineEvents,
    trace: baselineTrace,
    runResult: shortWindowRunResult,
    performance: {
      headline: '更快、更近态，但牺牲跨主题覆盖。',
      kpis: [
        { label: '吞吐', value: '52.1k events/s', helper: '更短窗口减少状态保留' },
        { label: 'E2E P95', value: '7.0 ms', helper: '状态更轻量' },
        { label: '快照导出 P95', value: '2.1 ms', helper: '导出窗口更小' },
        { label: '合同数', value: '2', helper: '1 个 correlated + 1 个 emerging' },
      ],
      stageTimings: [
        { stage: '双源归一化', latencyMs: 0.8, note: '输入处理不变' },
        { stage: '文本 embedding', latencyMs: 1.5, note: '向量生成不变' },
        { stage: '窗口 join', latencyMs: 2.8, note: '较早记录更快被淘汰' },
        { stage: 'cluster 合同物化', latencyMs: 1.3, note: 'source coverage 明显变小' },
        { stage: '合同外发', latencyMs: 0.7, note: '更适合近态响应应用' },
      ],
    },
  },
  {
    id: 'reordered-stream',
    label: 'Reordered Stream',
    accent: '#2563eb',
    summary: '把 context source 提前后，最终快照不变，但“何时能解释给观众听”发生变化。',
    scenarioNote: '适合解释 arrival order 影响的是可见时刻，而不是最终 runtime-owned state 的唯一事实。',
    parameters: {
      windowSize: 16,
      similarityThreshold: 0.89,
      eventOrdering: 'context advisories arrive before some primary alerts',
    },
    events: reorderedEvents,
    trace: reorderedTrace,
    runResult: reorderedRunResult,
    performance: {
      headline: '最终簇稳定，但洞察触发时刻对演示叙事有直接影响。',
      kpis: [
        { label: '吞吐', value: '46.5k events/s', helper: '与 baseline 接近' },
        { label: 'E2E P95', value: '8.5 ms', helper: '总延迟变化很小' },
        { label: '快照导出 P95', value: '3.2 ms', helper: '最终合同仍稳定' },
        { label: '合同数', value: '3', helper: '最终仍是 2 个 correlated + 1 个 emerging' },
      ],
      stageTimings: [
        { stage: '双源归一化', latencyMs: 0.9, note: '输入处理不变' },
        { stage: '文本 embedding', latencyMs: 1.6, note: '向量仍然在进入 runtime 前生成' },
        { stage: '窗口 join', latencyMs: 3.2, note: '顺序只改变何时闭合主题簇' },
        { stage: 'cluster 合同物化', latencyMs: 1.7, note: '最终 cluster 结构保持稳定' },
        { stage: '合同外发', latencyMs: 0.8, note: '最适合解释 demo script 与 prepared evidence 的关系' },
      ],
    },
  },
];

function buildSnapshotStages(): RuntimePipelineStage[] {
  return [
    {
      id: 'snapshot-ingest',
      title: '双源输入与 embedding',
      kind: 'orchestration flow',
      detail: '把 NVD 主告警和厂商/CISA/研究上下文统一成向量事件。',
      accent: 'stream',
      runtimeOps: ['current event source', 'active window source'],
      runtimeGraph: {
        note: '编排层只负责输入和 embedding；窗口状态不在这里维护。',
        nodes: [
          {
            id: 'snap-left-source',
            title: 'Primary source',
            detail: 'NVD / 主告警记录',
            lane: 'left',
            row: 1,
            metricKey: 'current event source',
          },
          {
            id: 'snap-right-source',
            title: 'Context source',
            detail: '厂商公告 / CISA 证据',
            lane: 'right',
            row: 1,
            metricKey: 'active window source',
          },
        ],
        edges: [],
      },
    },
    {
      id: 'snapshot-runtime',
      title: '窗口 join 与 cluster 合同',
      kind: 'vector runtime',
      detail: '持久 runtime 维护窗口，执行相似 join，并返回 pairs、neighbors、novelty。',
      accent: 'runtime',
      runtimeOps: ['windowed vector join', 'nearest neighbors', 'cluster + novelty'],
      runtimeGraph: {
        note: 'runtime 是语义状态的所有者；上层只拿到 bounded contract。',
        nodes: [
          {
            id: 'snap-join',
            title: 'Window join',
            detail: 'bounded semantic window',
            lane: 'center',
            row: 1,
            metricKey: 'windowed vector join',
          },
          {
            id: 'snap-neighbors',
            title: 'Nearest neighbors',
            detail: '候选相似证据',
            lane: 'center',
            row: 2,
            metricKey: 'nearest neighbors',
          },
          {
            id: 'snap-contract',
            title: 'Cluster contract',
            detail: 'cluster_id / source_breakdown / novelty',
            lane: 'center',
            row: 3,
            metricKey: 'cluster + novelty',
          },
        ],
        edges: [
          { from: 'snap-join', to: 'snap-neighbors', label: 'candidate pairs' },
          { from: 'snap-neighbors', to: 'snap-contract', label: 'materialize contract' },
        ],
      },
    },
    {
      id: 'snapshot-handoff',
      title: '合同外发',
      kind: 'application handoff',
      detail: '把 cluster_id、source_breakdown、neighbors 交给 snapshot、routing、escalation 应用。',
      accent: 'output',
      runtimeOps: ['route evidence handoff'],
    },
  ];
}

function buildTriageStages(): RuntimePipelineStage[] {
  return [
    {
      id: 'triage-filter',
      title: '漏洞候选筛选',
      kind: 'filter',
      detail: '先过滤到安全漏洞相关记录，再在有限窗口内为每条记录抽取可解释的证据上下文。',
      accent: 'stream',
      runtimeOps: ['filter hot candidates', 'bounded window'],
      runtimeGraph: {
        note: '这一条链路强调 topk 不是为了“再算一次分类”，而是为了把 route decision 绑定到具体窗口证据。',
        nodes: [
          {
            id: 'triage-filter-node',
            title: 'Filter candidates',
            detail: '保留漏洞相关记录',
            lane: 'center',
            row: 1,
            metricKey: 'filter hot candidates',
          },
          {
            id: 'triage-window-node',
            title: 'Bounded window',
            detail: '限制 route 证据范围',
            lane: 'center',
            row: 2,
            metricKey: 'bounded window',
          },
        ],
        edges: [{ from: 'triage-filter-node', to: 'triage-window-node', label: 'retain recent evidence' }],
      },
    },
    {
      id: 'triage-topk',
      title: 'ITopK 证据投影',
      kind: 'topk',
      detail: 'ITopK 返回最有代表性的同窗证据，upper layer 再把它翻译成具体归属团队和优先级。',
      accent: 'runtime',
      runtimeOps: ['itopk context', 'route evidence handoff'],
      runtimeGraph: {
        note: 'route 决策显式保留 supporting neighbors 与 focus sources，方便后续解释“为什么分到这个队列”。',
        nodes: [
          {
            id: 'triage-topk-node',
            title: 'ITopK context',
            detail: '抽取最有代表性的同窗证据',
            lane: 'center',
            row: 1,
            metricKey: 'itopk context',
          },
          {
            id: 'triage-route-node',
            title: 'Route contract',
            detail: 'route / priority / focus_sources',
            lane: 'center',
            row: 2,
            metricKey: 'route evidence handoff',
          },
        ],
        edges: [{ from: 'triage-topk-node', to: 'triage-route-node', label: 'translate evidence to owner' }],
      },
    },
  ];
}

function buildSecurityStages(): RuntimePipelineStage[] {
  return [
    {
      id: 'security-filter',
      title: '升级候选筛选',
      kind: 'filter',
      detail: '先筛出需要紧急关注的高危漏洞主题，再让 join 去找 corroborating evidence。',
      accent: 'stream',
      runtimeOps: ['filter security candidates'],
    },
    {
      id: 'security-runtime',
      title: 'corroborating join',
      kind: 'join + risk',
      detail: '这条链路把相似邻居提升为升级合同：如果证据连续闭合，就直接转成 page-oncall 级动作。',
      accent: 'runtime',
      runtimeOps: ['window join corroboration', 'risk scoring', 'escalation signal'],
      runtimeGraph: {
        note: '这里的输出不是“找到了邻居”，而是 action / severity / corroborating neighbors 组成的可执行合同。',
        nodes: [
          {
            id: 'security-join-node',
            title: 'Corroborating join',
            detail: '寻找连续跨源佐证',
            lane: 'center',
            row: 1,
            metricKey: 'window join corroboration',
          },
          {
            id: 'security-risk-node',
            title: 'Risk scoring',
            detail: '把证据密度翻译成风险级别',
            lane: 'center',
            row: 2,
            metricKey: 'risk scoring',
          },
          {
            id: 'security-signal-node',
            title: 'Escalation contract',
            detail: 'action / severity / neighbors',
            lane: 'center',
            row: 3,
            metricKey: 'escalation signal',
          },
        ],
        edges: [
          { from: 'security-join-node', to: 'security-risk-node', label: 'corroborating evidence' },
          { from: 'security-risk-node', to: 'security-signal-node', label: 'emit escalation' },
        ],
      },
    },
  ];
}

export const VARIANT_COMPARISON: VariantComparisonRow[] = [
  {
    id: 'baseline',
    label: 'Medium replay',
    windowSize: 28,
    similarityThreshold: 0.985,
    clusterCount: 6,
    insightCount: 18,
    endToEndP95Ms: 11.8,
    snapshotP95Ms: 4.6,
    throughputPerSec: 18200,
    takeaway: '最平衡，适合现场完整解释 persistent semantic-window boundary。',
  },
  {
    id: 'strict-threshold',
    label: 'Tighter threshold',
    windowSize: 28,
    similarityThreshold: 0.99,
    clusterCount: 12,
    insightCount: 8,
    endToEndP95Ms: 12.7,
    snapshotP95Ms: 5.1,
    throughputPerSec: 17400,
    takeaway: '减少误合并，但跨源漏洞快照明显下降。',
  },
  {
    id: 'short-window',
    label: 'Shorter snapshot',
    windowSize: 12,
    similarityThreshold: 0.985,
    clusterCount: 3,
    insightCount: 9,
    endToEndP95Ms: 9.1,
    snapshotP95Ms: 3.2,
    throughputPerSec: 23600,
    takeaway: '更快，但对较早 source 的覆盖更弱。',
  },
  {
    id: 'reordered-stream',
    label: 'Reordered stream',
    windowSize: 28,
    similarityThreshold: 0.985,
    clusterCount: 6,
    insightCount: 18,
    endToEndP95Ms: 11.5,
    snapshotP95Ms: 4.4,
    throughputPerSec: 17900,
    takeaway: '最终合同稳定，但可见时刻变化明显。',
  },
];

export const SCALE_EVIDENCE: ScaleEvidenceRow[] = [
  {
    id: 'live',
    label: 'Live',
    events: 24,
    repeat: 1,
    activeWindow: 24,
    clusters: 6,
    contracts: 18,
    wallSeconds: 1.33,
    throughputPerSec: 18,
    note: 'step-by-step walkthrough',
  },
  {
    id: 'extended',
    label: 'Extended',
    events: 240,
    repeat: 10,
    activeWindow: 28,
    clusters: 6,
    contracts: 234,
    wallSeconds: 3.47,
    throughputPerSec: 69,
    note: 'repeated public-event templates',
  },
  {
    id: 'scale',
    label: 'Scale',
    events: 2400,
    repeat: 100,
    activeWindow: 28,
    clusters: 6,
    contracts: 2394,
    wallSeconds: 37.59,
    throughputPerSec: 64,
    note: 'runtime handoff stress',
  },
];

export const APPLICATION_PIPELINES: ApplicationPipeline[] = [
  {
    id: 'snapshot',
    label: '漏洞快照',
    shortLabel: 'snapshot',
    accent: '#d97706',
    liveCapable: true,
    summary: '把同一漏洞家族的跨源证据收敛成 snapshot contract。',
    description: '展示 source、event、cluster 三个概念的运行时含义。',
    runtimeContract: 'snapshot contract: cluster_id / source_breakdown / neighbors',
    preparedMetrics: {
      eventCount: 24,
      outputCount: 18,
      stateRecords: 24,
      currentToken: 'rapid7-2024-27198-analysis',
    },
    operatorStages: buildSnapshotStages(),
    outcomes: [
      {
        id: 'snapshot-panos',
        title: 'PAN-OS 证据簇',
        detail: 'cluster-1 把 NVD、Palo Alto 公告和 CISA KEV 收敛为同一主题。',
        tone: 'high',
      },
      {
        id: 'snapshot-xz',
        title: 'XZ Utils 证据簇',
        detail: 'cluster-2 把 NVD、Red Hat 与 CISA 警报合成一份供应链漏洞快照。',
        tone: 'high',
      },
      {
        id: 'snapshot-openssh',
        title: 'regreSSHion 独立主题',
        detail: 'cve-2024-6387-nvd 以 emerging pattern 保留，等待更多 corroborating evidence。',
        tone: 'critical',
      },
    ],
    storySteps: [
      { title: '主告警先到', description: 'NVD 主源记录先进入窗口。' },
      { title: '上下文补齐', description: '厂商和 CISA 记录闭合跨源证据簇。' },
      { title: '新主题暴露', description: '新的高危记录在没有足够支撑时保留为 emerging pattern。' },
    ],
  },
  {
    id: 'triage',
    label: '归属分发',
    shortLabel: 'triage',
    accent: '#0f766e',
    liveCapable: false,
    summary: '把窗口证据翻译成 owner route 和 priority。',
    description: '展示 Top-K context 如何进入 route contract。',
    runtimeContract: 'routing contract: route / priority / focus_sources',
    preparedMetrics: {
      eventCount: 24,
      outputCount: 24,
      stateRecords: 24,
      currentToken: 'rapid7-2024-27198-analysis',
    },
    operatorStages: buildTriageStages(),
    outcomes: [
      {
        id: 'triage-panos',
        title: 'cve-2024-3400-nvd -> edge-firewall-response',
        detail: 'Top-K 支撑来自 pan-2024-3400-vendor 与 cisa-2024-3400-kev，优先级为 p0。',
        tone: 'critical',
      },
      {
        id: 'triage-xz',
        title: 'cve-2024-3094-nvd -> linux-supply-chain-response',
        detail: 'vector runtime 给出的上下文证据足以把它直接分到 Linux 供应链响应队列。',
        tone: 'high',
      },
      {
        id: 'triage-openssh',
        title: 'cve-2024-6387-nvd -> identity-access-response',
        detail: '即使暂时没有形成三元簇，route contract 仍能把它交给正确 owner。',
        tone: 'high',
      },
    ],
    storySteps: [
      { title: '先筛候选', description: '保留漏洞相关记录。' },
      { title: '抽取上下文', description: 'ITopK 返回最有代表性的支撑证据。' },
      { title: '翻译合同', description: '编排层直接消费 route / priority / focus_sources。' },
    ],
  },
  {
    id: 'security',
    label: '紧急升级',
    shortLabel: 'security',
    accent: '#b91c1c',
    liveCapable: false,
    summary: '把连续跨源佐证转成 page-oncall 级动作。',
    description: '展示 join evidence 如何进入 escalation contract。',
    runtimeContract: 'escalation contract: action / severity / corroborating neighbors',
    preparedMetrics: {
      eventCount: 28,
      outputCount: 28,
      stateRecords: 28,
      currentToken: 'ubuntu-2024-6387-notice',
    },
    operatorStages: buildSecurityStages(),
    outcomes: [
      {
        id: 'security-qualys',
        title: 'qualys-2024-6387-research -> page-vulnerability-oncall',
        detail: 'research bulletin 与 cve-2024-6387-nvd 形成连续佐证，风险分直接拉满。',
        tone: 'critical',
      },
      {
        id: 'security-ubuntu',
        title: 'ubuntu-2024-6387-notice -> page-vulnerability-oncall',
        detail: 'ubuntu notice 与前两条 regreSSHion 记录闭合升级链，输出最终 oncall 合同。',
        tone: 'critical',
      },
    ],
    storySteps: [
      { title: '筛出高危主题', description: '先保留需要升级的漏洞候选。' },
      { title: '补齐 corroboration', description: 'join 检查连续到达的跨源证据。' },
      { title: '发出动作', description: '输出 action / severity / neighbors，而不是只显示相似邻居列表。' },
    ],
  },
];

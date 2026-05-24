# BriskSnapshot UI

独立的前端演示仓库，用来展示 BriskSnapshot 的功能链路和性能视图。

## 内容

- 功能展示：事件流、实时窗口快照、热点簇、洞察结果
- 性能展示：吞吐、端到端时延、快照导出、阶段耗时、变体对比
- 数据模式：内置一份来自当前 demo 的真实样例，同时支持导入外部 JSON 结果

## 启动

```bash
npm install
npm run dev
```

默认地址：`http://localhost:4173`

## 真实实时 demo

这个仓库现在支持直接接到真实的 SageFlow demo，而不是只看内置假数据。高标准提交路径应使用真实公开数据集、真实 embedding cache 和 OpenAI-compatible LLM API。

先启动实时后端：

```bash
cd /root/brisksnapshot-ui
python backend/live_demo_server.py
```

或者：

```bash
npm run backend
```

再启动前端：

```bash
cd /root/brisksnapshot-ui
npm run dev -- --host 0.0.0.0 --port 4173
```

进入页面后点击“开始实时回放”，UI 会通过真实的 `InMemorySageFlowSnapshotAdapter`
逐条处理 `sage-examples` 里的 `medium` demo 数据集，并实时更新当前窗口快照、热点簇、最新事件、
SageFlow runtime graph 统计和每步 operator delta。

后端默认监听 `http://127.0.0.1:8765`，可通过环境变量覆盖：

```bash
BRISKSNAPSHOT_LIVE_DATASET=medium BRISKSNAPSHOT_LIVE_PORT=8765 npm run backend
```

使用真实公开数据集和 OpenAI-compatible LLM API 时，配置如下。当前 demo 推荐智谱
GLM，LLM 延迟和 token 用量会在 UI 中单独展示，不混入 SageFlow runtime 指标：

```bash
PYTHONPATH=/path/to/SAGE/src:/path/to/sage-examples/apps/src:/path/to/sageFlow/build/lib \
SAGEFLOW_ROOT=/path/to/sageFlow \
BRISKSNAPSHOT_LIVE_EVENTS_JSONL=/path/to/sage-examples/data/icpp_demo/vuln_public_100/events.jsonl \
SAGEFLOW_DEMO_EMBEDDING_CACHE=/path/to/sage-examples/data/icpp_demo/vuln_public_100/embeddings.jsonl \
SAGEFLOW_DEMO_LLM_BASE_URL=https://open.bigmodel.cn/api/paas/v4 \
SAGEFLOW_DEMO_LLM_MODEL=glm-4.5 \
SAGEFLOW_DEMO_LLM_PROVIDER=zhipu \
SAGEFLOW_DEMO_LLM_API_KEY=<your-api-key> \
python backend/live_demo_server.py
```

如果未配置 `SAGEFLOW_DEMO_LLM_BASE_URL` 和 `SAGEFLOW_DEMO_LLM_MODEL`，UI 会显示明确的未配置状态，不会把 prepared 文本伪装成真实模型输出。`BRISKSNAPSHOT_ALLOW_TEMPLATE_LLM=1` 只允许用于本地断网测试，不能用于论文实验结果。

## 构建

```bash
npm run build
```

## 导入真实结果

先在现有示例仓库导出 demo 结果：

```bash
cd /root/sage-examples
PYTHONPATH=/root/SAGE/src:/root/sage-examples/apps/src:/root/sageFlow \
python examples/run_sageflow_service_demo.py --json > /tmp/brisksnapshot-run.json
```

然后在 UI 页面中点击“导入运行结果”，选择上面的 JSON 文件。导入后，功能面板会切换为真实运行数据；性能面板继续展示预置的对比场景。

## 目录

- `src/App.tsx`: 主页面
- `src/data/demoData.ts`: 样例事件、场景和性能数据
- `src/types.ts`: 前端数据契约
- `src/styles.css`: 视觉系统和布局
- `backend/live_demo_server.py`: 真实实时回放后端

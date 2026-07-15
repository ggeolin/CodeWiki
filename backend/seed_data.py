"""
Seed content for a demo wiki. "Flowbase" is a fictional visual workflow
builder, used purely so the app has realistic, multi-section markdown to
render and chat about out of the box.
"""

PAGES = [
    {
        "slug": "overview",
        "title": "Overview",
        "section": "Introduction",
        "order_index": 0,
        "content": """# Overview

Flowbase is a visual workflow builder for composing AI agents out of small,
reusable nodes. You drag nodes onto a canvas, wire their inputs and outputs
together, and Flowbase compiles the graph into a runnable pipeline.

## Why Flowbase

Most agent frameworks force you to choose between two extremes: a rigid
no-code canvas that can't express real logic, or a bare SDK where every
project reinvents the same scaffolding. Flowbase sits in between:

- **Nodes are just Python classes.** Anything you can write, you can drop
  onto the canvas.
- **The graph is the source of truth.** No hidden state, no magic config
  files — the `.flow.json` graph and the node source are all you need to
  reproduce a run.
- **Runs are inspectable.** Every node execution is logged with its inputs,
  outputs, and timing, so debugging a pipeline looks like reading a stack
  trace, not guessing.

## Core pieces

| Piece | Responsibility |
|---|---|
| `flowbase.core` | Graph model, validation, and the execution engine |
| `flowbase.nodes` | Built-in node library (LLM calls, HTTP, transforms) |
| `flowbase.studio` | The visual editor (this app talks to a similar API) |
| `flowbase.cli` | `flowbase run`, `flowbase deploy`, `flowbase test` |

## Where to go next

- New to the project? Start with **Getting Started**.
- Want to know how a run actually executes? Read **Architecture**.
- Wiring nodes together? See **Data Flow**.
""",
    },
    {
        "slug": "getting-started",
        "title": "Getting Started",
        "section": "Introduction",
        "order_index": 1,
        "content": """# Getting Started

This page gets a Flowbase pipeline running locally in about five minutes.

## Install

```bash
pip install flowbase
flowbase init my-first-flow
cd my-first-flow
```

`flowbase init` scaffolds a project with a single example graph at
`flows/hello.flow.json` and a matching node in `nodes/hello.py`.

## Run it

```bash
flowbase run flows/hello.flow.json
```

You should see structured log output for each node as it executes,
finishing with the final output of the graph printed to stdout.

## Project layout

```
my-first-flow/
├── flows/
│   └── hello.flow.json     # the graph definition
├── nodes/
│   └── hello.py            # custom node implementations
├── flowbase.config.yaml    # runtime + provider config
└── tests/
    └── test_hello.py
```

## Next steps

1. Open `flows/hello.flow.json` in Flowbase Studio to see the graph
   visually.
2. Add a second node and connect it — see **Data Flow** for how edges
   carry typed values between nodes.
3. Read **Configuration** to point nodes at your own model provider.
""",
    },
    {
        "slug": "architecture",
        "title": "Architecture",
        "section": "Core Concepts",
        "order_index": 2,
        "content": """# Architecture

Flowbase has three layers: the **graph model**, the **execution engine**,
and the **node runtime**. Each is intentionally small.

## Graph model

A flow is a directed acyclic graph serialized as JSON. Each node has a
stable `id`, a `type` (which node class implements it), and a map of
`inputs` that either hold literal values or references to another node's
output:

```json
{
  "id": "summarize_1",
  "type": "llm.complete",
  "inputs": {
    "prompt": { "ref": "fetch_1.output" },
    "model": "claude-sonnet-5"
  }
}
```

The graph is validated before execution: Flowbase checks for cycles,
missing references, and type mismatches between a node's declared output
type and the input type it's wired into.

## Execution engine

The engine topologically sorts the graph and executes nodes whose
dependencies are satisfied, in parallel where possible. It's a thin
scheduler on top of `asyncio` — there's no external queue or worker pool
for local runs, though the same graph can be handed to a distributed
executor for production workloads.

```python
class Engine:
    async def run(self, graph: Graph, inputs: dict) -> RunResult:
        ready = graph.entry_nodes()
        while ready:
            batch = [self._execute(n, graph) for n in ready]
            results = await asyncio.gather(*batch)
            ready = graph.next_ready(results)
        return graph.collect_outputs()
```

## Node runtime

A node is a class with a `run(self, **inputs) -> dict` method. The
runtime wraps every call with timing, retry policy (configurable per
node), and structured logging, so a node author only has to write the
logic itself — not the plumbing around it.

## How this differs from a task queue

It's tempting to think of a flow as a task queue, but the key difference
is that edges carry **typed data**, not just a "done" signal. A node
downstream of a failed dependency is skipped rather than run with `None`,
and the engine surfaces *which* upstream node failed and why.
""",
    },
    {
        "slug": "data-flow",
        "title": "Data Flow",
        "section": "Core Concepts",
        "order_index": 3,
        "content": """# Data Flow

This page covers how values move between nodes once a graph starts
executing.

## Edges are typed

Every node declares the types it accepts and produces using a small
type system (`Text`, `Number`, `Json`, `FileRef`, `List[T]`). When you
connect two nodes in the Studio canvas, Flowbase checks the types are
compatible before the edge is allowed to exist — this catches most wiring
mistakes at design time instead of at runtime.

## Fan-out and fan-in

A single output can feed multiple downstream nodes (fan-out), and a node
can wait on multiple upstream outputs (fan-in):

```
        ┌─────────────┐
        │ fetch_docs  │
        └──────┬──────┘
        ┌──────┴──────┐
        ▼             ▼
 ┌─────────────┐ ┌─────────────┐
 │ summarize   │ │ extract_tags│
 └──────┬──────┘ └──────┬──────┘
        └───────┬───────┘
                ▼
        ┌───────────────┐
        │ merge_result  │
        └───────────────┘
```

`merge_result` won't run until both `summarize` and `extract_tags` have
finished, and it receives both outputs as separate named inputs.

## Streaming values

Some node types — chiefly `llm.complete` — can stream partial output as
it's generated rather than waiting for the full result. Downstream nodes
opt in to streaming by declaring `accepts_stream=True`; otherwise the
engine buffers the stream and delivers the final value once it completes.

## Error propagation

If a node raises, the engine marks it and every node that depends on it
(directly or transitively) as `skipped`, and the run result includes the
original exception with the node id that raised it. Nodes not on that
dependency path continue executing normally.
""",
    },
    {
        "slug": "api-reference",
        "title": "API Reference",
        "section": "Reference",
        "order_index": 4,
        "content": """# API Reference

Selected classes from `flowbase.core`. This is not exhaustive — see the
generated API docs for the full surface.

## `Graph`

```python
class Graph:
    def add_node(self, node: NodeSpec) -> None: ...
    def connect(self, from_ref: str, to_ref: str) -> None: ...
    def validate(self) -> list[ValidationError]: ...
    def entry_nodes(self) -> list[NodeSpec]: ...
```

## `Node`

Base class every node implementation subclasses.

```python
class Node:
    input_schema: dict[str, Type]
    output_schema: dict[str, Type]

    async def run(self, **inputs) -> dict:
        raise NotImplementedError
```

## `Engine.run`

```python
async def run(
    self,
    graph: Graph,
    inputs: dict,
    *,
    timeout: float | None = None,
    on_node_complete: Callable[[NodeResult], None] | None = None,
) -> RunResult:
    ...
```

Returns a `RunResult` with `.outputs`, `.node_results` (per-node timing
and status), and `.errors`.

## `RunResult`

| Field | Type | Description |
|---|---|---|
| `outputs` | `dict` | Final graph outputs, keyed by output node id |
| `node_results` | `list[NodeResult]` | Per-node status, timing, and output |
| `errors` | `list[RunError]` | Any errors raised during execution |
| `duration_ms` | `float` | Total wall-clock time for the run |
""",
    },
    {
        "slug": "configuration",
        "title": "Configuration",
        "section": "Reference",
        "order_index": 5,
        "content": """# Configuration

Runtime configuration lives in `flowbase.config.yaml` at the project
root. Values can be overridden with environment variables prefixed
`FLOWBASE_`.

```yaml
provider:
  default_model: claude-sonnet-5
  timeout_seconds: 30
  max_retries: 2

execution:
  max_parallel_nodes: 8
  log_level: info

storage:
  backend: sqlite       # sqlite | postgres
  path: ./flowbase.db
```

## Provider credentials

Flowbase never stores API keys in the config file. Set them as
environment variables and reference the variable name in config:

```bash
export ANTHROPIC_API_KEY=sk-ant-...
```

## Per-node overrides

Any node can override global config in the graph definition itself:

```json
{
  "id": "fast_summary",
  "type": "llm.complete",
  "config": { "timeout_seconds": 10, "max_retries": 0 }
}
```

## Environments

`flowbase.config.yaml` supports environment-specific blocks that get
merged over the defaults:

```yaml
environments:
  production:
    execution:
      max_parallel_nodes: 32
    storage:
      backend: postgres
```

Select an environment with `flowbase run --env production`.
""",
    },
    {
        "slug": "deployment",
        "title": "Deployment",
        "section": "Guides",
        "order_index": 6,
        "content": """# Deployment

Flows developed locally can be deployed as a standalone service with
`flowbase deploy`.

## Building a deployable image

```bash
flowbase deploy build --flow flows/pipeline.flow.json
```

This produces a container image with the graph, its node code, and a
minimal HTTP server that exposes the graph as `POST /run`.

## Running behind a queue

For high-throughput workloads, point the deployed service at a queue
instead of exposing it directly:

```yaml
deploy:
  trigger: queue
  queue:
    backend: sqs
    url: https://sqs.us-east-1.amazonaws.com/...
```

Each queue message becomes one graph execution, and results are written
to the configured storage backend rather than returned synchronously.

## Health and observability

The deployed server exposes `/healthz` and emits per-node timing as
OpenTelemetry spans if `execution.otel_enabled` is set. This makes it
possible to see, in a normal tracing UI, exactly which node in a flow is
slow.

## Rolling back

Every `flowbase deploy build` tags the image with the graph's content
hash, so redeploying a previous version is just re-pointing the service
at an earlier image tag — no rebuild required.
""",
    },
    {
        "slug": "contributing",
        "title": "Contributing",
        "section": "Guides",
        "order_index": 7,
        "content": """# Contributing

Contributions to Flowbase are welcome. This page covers the local setup
and expectations for a pull request.

## Local setup

```bash
git clone https://github.com/example/flowbase.git
cd flowbase
pip install -e ".[dev]"
pytest
```

## Before opening a PR

- Run `ruff check .` and `ruff format .` — CI will fail on lint errors.
- Add a test for new node types under `tests/nodes/`.
- If you're changing the graph schema, update the JSON schema in
  `flowbase/core/schema.py` and regenerate the docs with
  `flowbase docs generate`.

## Writing a new built-in node

New node types live under `flowbase/nodes/`. At minimum:

```python
from flowbase.core import Node, Text

class Uppercase(Node):
    input_schema = {"text": Text}
    output_schema = {"result": Text}

    async def run(self, text: str) -> dict:
        return {"result": text.upper()}
```

Register it in `flowbase/nodes/__init__.py` so it's discoverable by the
Studio's node palette.

## Release process

Maintainers cut releases from `main` using `flowbase release cut`, which
bumps the version, generates a changelog from merged PR titles, and
publishes to PyPI via CI.
""",
    },
    {
        "slug": "faq",
        "title": "FAQ",
        "section": "Guides",
        "order_index": 8,
        "content": """# FAQ

**Does Flowbase require a specific model provider?**

No. Model access is abstracted behind `flowbase.providers`, with built-in
adapters for several providers. Nodes declare a model name, not a
provider, so switching providers is a config change.

**Can a flow call another flow?**

Yes, via the `flow.invoke` node type, which runs a sub-flow and exposes
its outputs as this node's outputs. Sub-flows are useful for reusing a
common sequence (like a retrieval step) across multiple top-level flows.

**How is this different from a plain Python script?**

A script also "connects steps," but a Flowbase graph is inspectable and
partially re-runnable: you can re-run a single failed node with its
original inputs without re-executing the whole pipeline, and the Studio
can render the graph without executing it.

**Is the visual editor required?**

No — `.flow.json` files can be hand-written or generated. The editor is a
convenience for wiring and debugging, not a requirement for running
flows.

**What happens if two nodes write to the same output name?**

Graph validation rejects this at load time with a `DuplicateOutputError`
naming both conflicting node ids.
""",
    },
]

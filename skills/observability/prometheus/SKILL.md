---
name: prometheus
description: >-
  Query Prometheus metrics, alerts, and targets via the HTTP API.
  Supports instant queries, range queries, active alert listing, and target health checks.
---

# Prometheus Queries

Use this skill to query Prometheus for metrics data, check firing alerts, and verify target health.

**Prerequisites:** A credential with `service: prometheus` must be configured. Use `credential_list` with `service: "prometheus"` to verify.

## Available Scripts

### query.sh — Instant PromQL query
Returns the current value of a PromQL expression.

```
run_skill prometheus query.sh --query "up"
run_skill prometheus query.sh --query "node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes" --credential my-prom
```

### query-range.sh — Range PromQL query
Returns a time series over a time range. Defaults: last 1h, 60s step.

```
run_skill prometheus query-range.sh --query "rate(container_cpu_usage_seconds_total[5m])" --start "1h"
run_skill prometheus query-range.sh --query "histogram_quantile(0.99, rate(http_request_duration_seconds_bucket[5m]))" --start "2025-01-01T00:00:00Z" --end "2025-01-01T01:00:00Z" --step 30s
```

### alerts.sh — Active alerts
Lists currently firing or pending alerts.

```
run_skill prometheus alerts.sh
run_skill prometheus alerts.sh --state firing
```

### targets.sh — Target health
Lists scrape targets and their health status.

```
run_skill prometheus targets.sh
```

## Common PromQL Patterns

**CPU:**
- `rate(container_cpu_usage_seconds_total{namespace="X"}[5m])` — container CPU rate
- `100 - (avg by(instance)(irate(node_cpu_seconds_total{mode="idle"}[5m])) * 100)` — node CPU %

**Memory:**
- `container_memory_working_set_bytes{namespace="X"}` — container memory
- `node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes` — node memory available ratio

**Network:**
- `rate(node_network_receive_bytes_total[5m])` — network receive rate
- `rate(node_network_transmit_bytes_total[5m])` — network transmit rate

**GPU (DCGM):**
- `DCGM_FI_DEV_GPU_UTIL` — GPU utilization
- `DCGM_FI_DEV_FB_USED` — GPU memory used
- `DCGM_FI_DEV_XID_ERRORS` — GPU XID errors

**Error rates:**
- `sum(rate(http_requests_total{code=~"5.."}[5m])) / sum(rate(http_requests_total[5m]))` — HTTP 5xx ratio
- `rate(kube_pod_container_status_restarts_total[15m]) > 0` — pod restart rate

**Latency:**
- `histogram_quantile(0.99, sum(rate(http_request_duration_seconds_bucket[5m])) by (le))` — P99 latency

type MetricKey =
  | 'wsConnectionsTotal'
  | 'wsConnectionsActive'
  | 'wsMessagesIn'
  | 'wsMessagesOut'
  | 'wsErrors'
  | 'httpRequests'
  | 'httpErrors';

const metrics: Record<MetricKey, number> = {
  wsConnectionsTotal: 0,
  wsConnectionsActive: 0,
  wsMessagesIn: 0,
  wsMessagesOut: 0,
  wsErrors: 0,
  httpRequests: 0,
  httpErrors: 0,
};

export const incMetric = (key: MetricKey, delta = 1) => {
  metrics[key] = (metrics[key] ?? 0) + delta;
};

export const snapshotMetrics = () => ({
  ...metrics,
  ts: Date.now(),
});

export type CredentialType = 'ssh_password' | 'ssh_key' | 'kubeconfig' | 'api_token' | 'api_basic_auth';

export interface Credential {
  id: string;
  name: string;
  type: CredentialType;
  description: string | null;
  configSummary: string;
  configJson: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export const CREDENTIAL_TYPE_LABELS: Record<CredentialType, string> = {
  ssh_password: 'SSH Password',
  ssh_key: 'SSH Key',
  kubeconfig: 'Kubeconfig',
  api_token: 'API Token',
  api_basic_auth: 'API Basic Auth',
};

export const CREDENTIAL_TYPE_OPTIONS: { value: CredentialType; label: string }[] = [
  { value: 'ssh_password', label: 'SSH Password' },
  { value: 'ssh_key', label: 'SSH Key' },
  { value: 'kubeconfig', label: 'Kubeconfig' },
  { value: 'api_token', label: 'API Token' },
  { value: 'api_basic_auth', label: 'API Basic Auth' },
];

export const CREDENTIAL_SERVICE_OPTIONS = [
  { value: 'prometheus', label: 'Prometheus' },
  { value: 'elasticsearch', label: 'Elasticsearch' },
  { value: 'grafana', label: 'Grafana' },
  { value: 'argocd', label: 'ArgoCD' },
  { value: 'github', label: 'GitHub' },
  { value: 'datadog', label: 'Datadog' },
] as const;

export type CredentialService = typeof CREDENTIAL_SERVICE_OPTIONS[number]['value'];

export const SERVICE_URL_PLACEHOLDERS: Partial<Record<CredentialService, string>> = {
  prometheus: 'https://prometheus.example.com',
  elasticsearch: 'https://elasticsearch.example.com:9200',
  grafana: 'https://grafana.example.com',
  argocd: 'https://argocd.example.com',
  github: 'https://api.github.com',
  datadog: 'https://api.datadoghq.com',
};

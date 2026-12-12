import { Api, type Capability } from '../../shared/api';

export interface ApiHealth {
  status: 'ok';
  database: {
    provider: 'firestore';
    mode: 'cloud' | 'emulator';
    projectId: string;
    namespace: string;
  };
  version: string;
}

export function getCapabilities(api: Api) {
  return api.request<Capability[]>('/v1/capabilities');
}

export function getApiHealth(api: Api) {
  return api.request<ApiHealth>('/health');
}

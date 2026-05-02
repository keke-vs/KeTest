import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
});

// 自动带上 token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// 401 时跳回登录
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  },
);

// ── Auth ──
export const authAPI = {
  login: (username: string, password: string) =>
    api.post('/auth/login', new URLSearchParams({ username, password })),
  register: (username: string, email: string, password: string) =>
    api.post('/auth/register', { username, email, password }),
  me: () => api.get('/auth/me'),
};

// ── Projects ──
export const projectAPI = {
  list: () => api.get('/projects'),
  get: (id: number) => api.get(`/projects/${id}`),
  create: (data: { name: string; description?: string }) => api.post('/projects', data),
  update: (id: number, data: { name?: string; description?: string }) =>
    api.put(`/projects/${id}`, data),
  delete: (id: number) => api.delete(`/projects/${id}`),
};

// ── Test Cases ──
export const testCaseAPI = {
  list: (projectId?: number, page = 1, pageSize = 20) =>
    api.get('/test-cases', { params: { project_id: projectId, page, page_size: pageSize } }),
  get: (id: number) => api.get(`/test-cases/${id}`),
  create: (data: {
    project_id: number; title: string; description?: string;
    steps?: string; expected_result?: string;
  }) => api.post('/test-cases', data),
  update: (id: number, data: Record<string, unknown>) => api.put(`/test-cases/${id}`, data),
  delete: (id: number) => api.delete(`/test-cases/${id}`),
  saveScript: (id: number, scriptContent: string) =>
    api.put(`/test-cases/${id}/script`, { script_content: scriptContent }),
  // Import / Export
  exportExcel: (projectId: number) =>
    api.get('/test-cases/export', {
      params: { project_id: projectId },
      responseType: 'blob',
    }),
  importExcel: (projectId: number, file: File) => {
    const formData = new FormData();
    formData.append('project_id', String(projectId));
    formData.append('file', file);
    return api.post('/test-cases/import', formData);
  },
};

// ── Test Runs ──
export const testRunAPI = {
  list: (projectId?: number) =>
    api.get('/test-runs', { params: { project_id: projectId } }),
  get: (id: number) => api.get(`/test-runs/${id}`),
  create: (projectId: number) => api.post('/test-runs', { project_id: projectId }),
  start: (id: number) => api.post(`/test-runs/${id}/start`),
  execute: (id: number) => api.post(`/test-runs/${id}/execute`),
};

// ── Stats ──
export const statsAPI = {
  summary: () => api.get('/stats/summary'),
};

// ── AI ──
export const aiAPI = {
  generate: (requirement: string) =>
    api.post('/ai/generate', { requirement }),
  generateAndSave: (requirement: string, projectId: number) =>
    api.post('/ai/generate-and-save', { requirement, project_id: projectId }),
  review: (testCases: any[], requirement = '') =>
    api.post('/ai/review', { test_cases: testCases, requirement }),
  reviewProject: (projectId: number) =>
    api.post(`/ai/review-project/${projectId}`),
  summarize: (projectId: number) =>
    api.post(`/ai/summarize/${projectId}`),
  saveIteration: (projectId: number, data: {
    prompt_adjustments: string[];
    review_criteria_adjustments: string[];
    lessons_learned: string[];
    action_items: { priority: string; item: string; target: string }[];
  }) => api.post(`/ai/iterate/${projectId}`, data),
  getIteration: (projectId: number) =>
    api.get(`/ai/iterate/${projectId}`),
  deleteIteration: (projectId: number) =>
    api.delete(`/ai/iterate/${projectId}`),
};

// ── Test Reports ──
export const reportAPI = {
  upload: (projectId: number, file: File) => {
    const formData = new FormData();
    formData.append('project_id', String(projectId));
    formData.append('file', file);
    return api.post('/test-reports/upload', formData);
  },
  list: (projectId: number) =>
    api.get('/test-reports', { params: { project_id: projectId } }),
  get: (reportId: number) =>
    api.get(`/test-reports/${reportId}`),
  delete: (reportId: number) =>
    api.delete(`/test-reports/${reportId}`),
};

export default api;

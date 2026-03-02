const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

class ApiClient {
  private token: string | null = null;

  setToken(token: string | null) {
    this.token = token;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<{ data: T; status: number }> {
    const url = `${API_BASE_URL}${endpoint}`;
    
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (this.token) {
      (headers as Record<string, string>)['Authorization'] = `Bearer ${this.token}`;
    }

    const response = await fetch(url, {
      ...options,
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Request failed');
    }

    return { data, status: response.status };
  }

  get<T>(endpoint: string): Promise<{ data: T; status: number }> {
    return this.request<T>(endpoint, { method: 'GET' });
  }

  post<T>(endpoint: string, body?: any): Promise<{ data: T; status: number }> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  put<T>(endpoint: string, body?: any): Promise<{ data: T; status: number }> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  delete<T>(endpoint: string): Promise<{ data: T; status: number }> {
    return this.request<T>(endpoint, { method: 'DELETE' });
  }
}

export const apiClient = new ApiClient();

// 项目 API
export const projectApi = {
  list: () => apiClient.get('/api/projects'),
  get: (id: string) => apiClient.get(`/api/projects/${id}`),
  create: (data: any) => apiClient.post('/api/projects', data),
  update: (id: string, data: any) => apiClient.put(`/api/projects/${id}`, data),
  delete: (id: string) => apiClient.delete(`/api/projects/${id}`),
};

// 页面 API
export const pageApi = {
  list: (projectId: string) => apiClient.get(`/api/projects/${projectId}/pages`),
  get: (id: string) => apiClient.get(`/api/pages/${id}`),
  create: (projectId: string, data: any) => apiClient.post(`/api/projects/${projectId}/pages`, data),
  update: (id: string, data: any) => apiClient.put(`/api/pages/${id}`, data),
  delete: (id: string) => apiClient.delete(`/api/pages/${id}`),
};

// 组件 API
export const componentApi = {
  list: (pageId: string) => apiClient.get(`/api/pages/${pageId}/components`),
  create: (pageId: string, data: any) => apiClient.post(`/api/pages/${pageId}/components`, data),
  update: (id: string, data: any) => apiClient.put(`/api/components/${id}`, data),
  delete: (id: string) => apiClient.delete(`/api/components/${id}`),
};

// 数据源 API
export const dataSourceApi = {
  list: () => apiClient.get('/api/data-sources'),
  get: (id: string) => apiClient.get(`/api/data-sources/${id}`),
  create: (data: any) => apiClient.post('/api/data-sources', data),
  update: (id: string, data: any) => apiClient.put(`/api/data-sources/${id}`, data),
  delete: (id: string) => apiClient.delete(`/api/data-sources/${id}`),
  test: (id: string) => apiClient.post(`/api/data-sources/${id}/test`, {}),
  connect: (id: string) => apiClient.post(`/api/data-sources/${id}/connect`, {}),
};

// 模板 API
export const templateApi = {
  list: () => apiClient.get('/api/templates'),
  get: (id: string) => apiClient.get(`/api/templates/${id}`),
  create: (data: any) => apiClient.post('/api/templates', data),
  apply: (id: string) => apiClient.post(`/api/templates/${id}/apply`, {}),
};

// 发布 API
export const publishApi = {
  preview: (config: any) => apiClient.post('/api/publish/preview', { pageConfig: config }),
  publish: (data: any) => apiClient.post('/api/publish/publish', data),
  list: (pageId?: string) => apiClient.get(`/api/publish?pageId=${pageId || ''}`),
};

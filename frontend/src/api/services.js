import API from './axios'

// ==================== AUTH ====================
export const authAPI = {
  register: (data) => API.post('/auth/register', data),
  login: (data) => API.post('/auth/login', data),
  me: () => API.get('/auth/me'),
  logout: (data) => API.post('/auth/logout', data),
  refresh: (data) => API.post('/auth/refresh', data),
  logoutAll: () => API.post('/auth/logout-all'),
}

// ==================== COMPANIES ====================
export const companiesAPI = {
  getAll: () => API.get('/companies'),
  getOne: (id) => API.get(`/companies/${id}`),
  create: (data) => API.post('/companies', data),
  search: (keyword) => API.get(`/companies/search?keyword=${keyword}`),
}

// ==================== PRODUCTS ====================
export const productsAPI = {
  getAll: (params) => API.get('/products', { params }),
  getOne: (id) => API.get(`/products/${id}`),
  create: (data) => API.post('/products', data),
  update: (id, data) => API.put(`/products/${id}`, data),
  delete: (id) => API.delete(`/products/${id}`),
}

// ==================== SALES ====================
export const salesAPI = {
  record: (data) => API.post('/sales', data),
  history: (params) => API.get('/sales/history', { params }),
}

// ==================== ANALYTICS ====================
export const analyticsAPI = {
  overview: (days) => API.get('/analytics/overview', { params: { days } }),
  company: (id, days) => API.get(`/analytics/company/${id}`, { params: { days } }),
  compare: (days) => API.get('/analytics/compare', { params: { days } }),
  forecast: (productId, days) => API.get(`/analytics/forecast/${productId}`, { params: { forecast_days: days } }),
  forecastAll: (days) => API.get('/analytics/forecast-all', { params: { forecast_days: days } }),
  reorderSuggestions: () => API.get('/analytics/reorder-suggestions'),
  profitAnalysis: (days) => API.get('/analytics/profit-analysis', { params: { days } }),
}
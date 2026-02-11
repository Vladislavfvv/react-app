import axios from 'axios';

const API_BASE_URL = 'http://localhost:9090';

// Создаем экземпляр axios с базовой конфигурацией
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Интерцептор для добавления токена к запросам
api.interceptors.request.use(
  (config) => {
    // Не добавляем токен к публичным эндпоинтам (регистрация, вход)
    const publicEndpoints = ['/auth/v1/register', '/auth/v1/login', '/auth/v1/refresh'];
    const isPublicEndpoint = publicEndpoints.some(endpoint => config.url?.includes(endpoint));
    
    if (!isPublicEndpoint) {
      const token = localStorage.getItem('accessToken');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
        console.log(`[API] Добавлен токен к запросу: ${config.method?.toUpperCase()} ${config.url}`);
      } else {
        console.warn(`[API] Токен отсутствует для запроса: ${config.method?.toUpperCase()} ${config.url}`);
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Интерцептор для обработки ошибок
api.interceptors.response.use(
  (response) => {
    console.log(`[API] Успешный ответ: ${response.config.method?.toUpperCase()} ${response.config.url}`, response.status);
    return response;
  },
  async (error) => {
    console.error(`[API] Ошибка запроса: ${error.config?.method?.toUpperCase()} ${error.config?.url}`, {
      status: error.response?.status,
      statusText: error.response?.statusText,
      data: error.response?.data,
    });
    
    if (error.response?.status === 401) {
      // Токен истек или невалиден
      // Не перенаправляем на /login для публичных эндпоинтов
      const publicEndpoints = ['/auth/v1/register', '/auth/v1/login', '/auth/v1/refresh'];
      const isPublicEndpoint = publicEndpoints.some(endpoint => error.config?.url?.includes(endpoint));
      
      if (!isPublicEndpoint) {
        console.warn('[API] Токен истек или невалиден, очищаем токены и перенаправляем на логин');
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        // Используем setTimeout для предотвращения множественных перенаправлений
        setTimeout(() => {
          if (window.location.pathname !== '/login') {
            window.location.href = '/login';
          }
        }, 100);
      }
    }
    return Promise.reject(error);
  }
);

// API для аутентификации
export const authAPI = {
  register: (data) => api.post('/auth/v1/register', data),
  login: (data) => api.post('/auth/v1/login', data),
  refreshToken: (refreshToken) => api.post('/auth/v1/refresh', { refreshToken }),
};

// API для пользователей
export const userAPI = {
  getSelf: () => api.get('/api/v1/users/self'),
  getAllUsers: (page = 0, size = 5) => api.get('/api/v1/users', { params: { page, size } }),
  createUser: (data) => api.post('/api/v1/users/createUser', data),
  updateUser: (data) => api.put('/api/v1/users/me', data),
  addCard: (cardData) => {
    // Получаем текущего пользователя, добавляем карту и обновляем
    return api.get('/api/v1/users/self').then((response) => {
      const user = response.data;
      const cards = user.cards || [];
      cards.push(cardData);
      return api.put('/api/v1/users/me', { cards });
    });
  },
};

// API для товаров
export const itemAPI = {
  getAll: () => api.get('/api/v1/items'),
  getById: (id) => api.get(`/api/v1/items/${id}`),
  create: (data) => api.post('/api/v1/items', data),
};

// API для заказов
export const orderAPI = {
  create: (data) => api.post('/api/v1/orders', data),
  getMyOrders: () => api.get('/api/v1/orders/my'),
  getAllOrders: () => api.get('/api/v1/orders'), // Для администратора - все заказы
  getById: (id) => api.get(`/api/v1/orders/${id}`),
  getByStatuses: (statuses) => api.get('/api/v1/orders/statuses', { params: { statuses } }),
  update: (id, data) => api.put(`/api/v1/orders/${id}`, data),
  delete: (id) => api.delete(`/api/v1/orders/${id}`),
};

// API для платежей
export const paymentAPI = {
  create: (orderId, userId, paymentAmount) => api.post('/api/v1/payments', { 
    orderId: String(orderId), 
    userId: String(userId), 
    paymentAmount: paymentAmount 
  }),
  getMyPayments: () => api.get('/api/v1/payments/my-payments'),
  getAllPayments: () => api.get('/api/v1/payments'), // Для администратора - все платежи
  getPaymentsByUserId: (userId) => api.get(`/api/v1/payments/user/${userId}`), // Платежи конкретного пользователя
  getPaymentsByOrderId: (orderId) => api.get(`/api/v1/payments/order/${orderId}`),
};

export default api;


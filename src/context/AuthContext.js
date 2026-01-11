import React, { createContext, useState, useContext, useEffect } from 'react';
import { authAPI } from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Проверяем наличие токена при загрузке
    const token = localStorage.getItem('accessToken');
    if (token) {
      // Можно добавить проверку валидности токена
      setUser({ token });
    }
    setLoading(false);
  }, []);

  const login = async (loginData) => {
    try {
      const response = await authAPI.login(loginData);
      const { accessToken, refreshToken } = response.data;
      localStorage.setItem('accessToken', accessToken);
      localStorage.setItem('refreshToken', refreshToken);
      setUser({ token: accessToken });
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.message || 'Ошибка входа',
      };
    }
  };

  const register = async (registerData) => {
    try {
      console.log('Registering with data:', registerData);
      const response = await authAPI.register(registerData);
      console.log('Register response:', response);
      console.log('Response data:', response.data);
      
      // Gateway возвращает RegisterResponse с полями tokens и user
      const responseData = response.data;
      
      // Проверяем разные форматы ответа
      let accessToken, refreshToken;
      
      if (responseData.tokens) {
        // Формат Gateway: { tokens: { accessToken, refreshToken }, user: {...}, message: "..." }
        if (responseData.tokens.accessToken) {
          accessToken = responseData.tokens.accessToken;
          refreshToken = responseData.tokens.refreshToken;
        } else {
          // Если tokens есть, но токенов нет - возможно, нужно сначала войти
          throw new Error(responseData.message || 'Регистрация прошла успешно, но токены не получены. Пожалуйста, войдите в систему.');
        }
      } else if (responseData.accessToken) {
        // Прямой формат: { accessToken, refreshToken }
        accessToken = responseData.accessToken;
        refreshToken = responseData.refreshToken;
      } else {
        // Если tokens = null, значит регистрация прошла, но нужно войти отдельно
        if (responseData.message && responseData.message.includes('Credentials registered')) {
          throw new Error('Регистрация прошла успешно. Пожалуйста, войдите в систему.');
        }
        throw new Error(responseData.message || 'Неожиданный формат ответа от сервера');
      }
      
      if (!accessToken) {
        throw new Error('Токен не получен от сервера');
      }
      
      localStorage.setItem('accessToken', accessToken);
      localStorage.setItem('refreshToken', refreshToken);
      setUser({ token: accessToken });
      return { success: true };
    } catch (error) {
      console.error('Register error:', error);
      console.error('Error response:', error.response);
      console.error('Error response data:', error.response?.data);
      
      // Более детальная обработка ошибок
      let errorMessage = 'Ошибка регистрации';
      
      if (error.response) {
        // Сервер вернул ответ с ошибкой
        const data = error.response.data;
        console.error('Error data:', data);
        
        if (data.message) {
          errorMessage = data.message;
        } else if (data.error) {
          errorMessage = data.error;
        } else if (typeof data === 'string') {
          errorMessage = data;
        } else if (Array.isArray(data)) {
          // Массив ошибок валидации
          errorMessage = data.map(err => err.message || err).join(', ');
        } else if (data.status && data.message) {
          // Стандартный формат Spring Boot ошибок
          errorMessage = data.message;
        } else {
          errorMessage = `Ошибка: ${error.response.status} ${error.response.statusText}`;
        }
      } else if (error.request) {
        // Запрос был отправлен, но ответа не получено
        // Это может быть CORS ошибка или сервер недоступен
        if (error.code === 'ERR_NETWORK' || error.message?.includes('Network Error')) {
          errorMessage = 'Ошибка сети. Возможно, проблема с CORS. Проверьте настройки Gateway для разрешения запросов с localhost:3000';
        } else {
          errorMessage = 'Не удалось подключиться к серверу. Проверьте, что Gateway запущен на порту 9090 и настроен CORS';
        }
      } else {
        // Ошибка при настройке запроса
        errorMessage = error.message || 'Ошибка при отправке запроса';
      }
      
      return {
        success: false,
        error: errorMessage,
      };
    }
  };

  const logout = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    setUser(null);
  };

  const isAuthenticated = () => {
    return !!localStorage.getItem('accessToken');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        register,
        logout,
        isAuthenticated,
        loading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};


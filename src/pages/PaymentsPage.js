import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Paper,
  Typography,
  Box,
  Button,
  Alert,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  CircularProgress,
  Chip,
} from '@mui/material';
import {
  Payment as PaymentIcon,
  ArrowBack as ArrowBackIcon,
} from '@mui/icons-material';
import { useAuth } from '../context/AuthContext';
import { paymentAPI, userAPI } from '../services/api';

// Функция для декодирования JWT токена и извлечения роли
const decodeJWT = (token) => {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(atob(base64).split('').map(function(c) {
      return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));
    return JSON.parse(jsonPayload);
  } catch (error) {
    console.error('Ошибка декодирования JWT:', error);
    return null;
  }
};

// Функция для получения роли из токена
const getRoleFromToken = () => {
  const token = localStorage.getItem('accessToken');
  if (!token) return null;
  const decoded = decodeJWT(token);
  return decoded?.role || null;
};

const PaymentsPage = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [userRole, setUserRole] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!isAuthenticated()) {
      navigate('/login');
      return;
    }
    // Извлекаем роль из токена
    const role = getRoleFromToken();
    setUserRole(role);
    const admin = role && (role === 'ROLE_ADMIN' || role === 'ADMIN');
    setIsAdmin(admin);
    
    // Загружаем данные пользователя для получения userId
    loadUserData(admin);
  }, [navigate, isAuthenticated]);

  const loadUserData = async (admin) => {
    try {
      const response = await userAPI.getSelf();
      setCurrentUser(response.data);
      // После загрузки пользователя загружаем платежи
      await loadPayments(response.data, admin);
    } catch (error) {
      console.error('Ошибка загрузки данных пользователя:', error);
      setError('Ошибка загрузки данных пользователя');
      setLoading(false);
    }
  };

  const loadPayments = async (userData, admin) => {
    try {
      setLoading(true);
      setError('');
      
      let response;
      if (admin) {
        // Для администратора - загружаем все платежи
        response = await paymentAPI.getAllPayments();
      } else {
        // Для обычного пользователя - загружаем его платежи по userId
        // userId может быть в разных форматах (email или ID)
        const userId = userData.id || userData.email || userData.userId;
        if (!userId) {
          setError('Не удалось определить ID пользователя');
          setLoading(false);
          return;
        }
        response = await paymentAPI.getPaymentsByUserId(String(userId));
      }
      
      const paymentsData = Array.isArray(response.data) 
        ? response.data 
        : (response.data?.payments || response.data || []);
      setPayments(paymentsData);
    } catch (error) {
      console.error('Ошибка загрузки платежей:', error);
      setError('Ошибка загрузки платежей');
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status) => {
    switch (status?.toUpperCase()) {
      case 'SUCCESS':
        return 'success';
      case 'FAILED':
        return 'error';
      case 'PENDING':
        return 'warning';
      default:
        return 'default';
    }
  };

  const getStatusLabel = (status) => {
    switch (status?.toUpperCase()) {
      case 'SUCCESS':
        return 'Успешно';
      case 'FAILED':
        return 'Ошибка';
      case 'PENDING':
        return 'В обработке';
      default:
        return status || 'Неизвестно';
    }
  };

  if (loading) {
    return (
      <Container>
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
          <CircularProgress />
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg">
      <Box sx={{ marginTop: 4, marginBottom: 4 }}>
        <Paper elevation={3} sx={{ padding: 4 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              <PaymentIcon sx={{ fontSize: 40, color: 'primary.main', mr: 2 }} />
              <Typography variant="h4">
                {isAdmin ? 'Все платежи' : 'Мои платежи'}
              </Typography>
            </Box>
            <Button
              variant="outlined"
              startIcon={<ArrowBackIcon />}
              onClick={() => navigate('/profile')}
            >
              Назад к профилю
            </Button>
          </Box>

          {error && (
            <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
              {error}
            </Alert>
          )}

          {payments.length === 0 ? (
            <Typography variant="body1" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
              Платежи не найдены
            </Typography>
          ) : (
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell><strong>ID</strong></TableCell>
                    {isAdmin && <TableCell><strong>Пользователь</strong></TableCell>}
                    <TableCell><strong>Заказ</strong></TableCell>
                    <TableCell><strong>Сумма</strong></TableCell>
                    <TableCell><strong>Статус</strong></TableCell>
                    <TableCell><strong>Дата</strong></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {payments.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell>{payment.id}</TableCell>
                      {isAdmin && (
                        <TableCell>{payment.userId || '-'}</TableCell>
                      )}
                      <TableCell>{payment.orderId || '-'}</TableCell>
                      <TableCell>
                        {payment.paymentAmount 
                          ? `${parseFloat(payment.paymentAmount).toFixed(2)} ₽` 
                          : '-'}
                      </TableCell>
                      <TableCell>
                        <Chip 
                          label={getStatusLabel(payment.status)} 
                          color={getStatusColor(payment.status)}
                          size="small"
                        />
                      </TableCell>
                      <TableCell>
                        {payment.timestamp 
                          ? new Date(payment.timestamp).toLocaleString('ru-RU')
                          : '-'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Paper>
      </Box>
    </Container>
  );
};

export default PaymentsPage;

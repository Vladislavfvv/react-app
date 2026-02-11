import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Paper,
  Typography,
  Box,
  Card,
  CardContent,
  Button,
  Alert,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  Tab,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import {
  ShoppingBag as ShoppingBagIcon,
  Add as AddIcon,
  Logout as LogoutIcon,
  Payment as PaymentIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Person as PersonIcon,
  ArrowBack as ArrowBackIcon,
} from '@mui/icons-material';
import { useAuth } from '../context/AuthContext';
import { orderAPI, paymentAPI, userAPI, itemAPI } from '../services/api';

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

const OrdersPage = () => {
  const navigate = useNavigate();
  const { logout, isAuthenticated } = useAuth();
  const [orders, setOrders] = useState([]);
  const [payments, setPayments] = useState({}); // { orderId: [payments] }
  const [userCards, setUserCards] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [items, setItems] = useState([]); // Список всех товаров для расчета суммы
  const [userRole, setUserRole] = useState(null); // Роль пользователя
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [tabValue, setTabValue] = useState(0); // 0: все, 1: NEW, 2: SUCCESS, 3: FAILED
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [selectedCardId, setSelectedCardId] = useState('');
  const [paymentLoading, setPaymentLoading] = useState(false);

  const loadItems = async () => {
    try {
      // Проверяем наличие токена перед запросом
      const token = localStorage.getItem('accessToken');
      if (!token) {
        console.warn('Токен отсутствует, пропускаем загрузку товаров');
        setItems([]);
        return;
      }
      
      const response = await itemAPI.getAll();
      const itemsData = Array.isArray(response.data) 
        ? response.data 
        : (response.data?.items || response.data || []);
      setItems(itemsData);
      console.log('Загружено товаров:', itemsData.length);
    } catch (error) {
      console.error('Ошибка загрузки товаров:', error);
      console.error('Детали ошибки товаров:', {
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
      });
      // Не устанавливаем ошибку для товаров, так как это не критично для отображения заказов
      setItems([]);
    }
  };

  const loadUserCards = async () => {
    try {
      const response = await userAPI.getSelf();
      setCurrentUser(response.data);
      const cards = response.data?.cards || [];
      setUserCards(cards);
    } catch (error) {
      console.error('Ошибка загрузки карт пользователя:', error);
      setUserCards([]);
    }
  };

  const loadOrders = async () => {
    try {
      setLoading(true);
      setError(''); // Очищаем предыдущие ошибки
      
      // Проверяем наличие токена перед запросом
      const token = localStorage.getItem('accessToken');
      if (!token) {
        console.error('Токен отсутствует, перенаправление на страницу входа');
        setError('Требуется авторизация. Пожалуйста, войдите в систему.');
        navigate('/login');
        return;
      }
      
      // Определяем роль пользователя
      const role = getRoleFromToken();
      const isAdmin = role && (role === 'ROLE_ADMIN' || role === 'ADMIN');
      
      // ВАЖНО: Статусы SUCCESS и FAILED определяются на фронтенде на основе платежей,
      // а не хранятся в БД заказов. Статус NEW тоже определяется на фронтенде (нет платежей = NEW).
      // Для админа загружаем все заказы, для обычного пользователя - только свои
      let response;
      if (isAdmin) {
        console.log('Загрузка всех заказов для администратора');
        response = await orderAPI.getAllOrders();
      } else {
        console.log('Загрузка заказов текущего пользователя');
        response = await orderAPI.getMyOrders();
      }
      
      console.log('Ответ от сервера:', response);
      console.log('Данные ответа:', response.data);
      
      // response.data может быть массивом или объектом с полем orders
      const ordersData = Array.isArray(response.data) 
        ? response.data 
        : (response.data?.orders || response.data || []);
      
      console.log('Обработанные заказы:', ordersData);
      console.log('Количество заказов:', ordersData.length);
      
      if (ordersData.length > 0) {
        console.log('Загруженные заказы (первые 3):', ordersData.slice(0, 3));
      }
      
      setOrders(ordersData);
      
      // Загружаем платежи для каждого заказа
      const paymentsMap = {};
      for (const orderItem of ordersData) {
        const order = orderItem.order || orderItem;
        const orderId = order.id || orderItem.id;
        if (orderId) {
          try {
            const paymentsResponse = await paymentAPI.getPaymentsByOrderId(orderId);
            // Обрабатываем разные форматы ответа
            let paymentsData = [];
            if (Array.isArray(paymentsResponse.data)) {
              paymentsData = paymentsResponse.data;
            } else if (paymentsResponse.data && typeof paymentsResponse.data === 'object') {
              // Если ответ - объект, пытаемся извлечь массив
              paymentsData = paymentsResponse.data.payments || paymentsResponse.data.data || [];
            }
            paymentsMap[orderId] = paymentsData;
            // Логируем для отладки
            console.log(`[DEBUG] Заказ #${orderId}: загружено платежей: ${paymentsData.length}`, {
              response: paymentsResponse,
              paymentsData: paymentsData,
              isArray: Array.isArray(paymentsData),
              paymentStatuses: paymentsData.map(p => ({
                id: p.id,
                status: p.status,
                paymentStatus: p.paymentStatus,
                orderId: p.orderId,
                fullPayment: p
              }))
            });
          } catch (error) {
            // Если платежей нет (404 или другая ошибка), это нормально - заказ еще не оплачен
            // Устанавливаем пустой массив для нового заказа
            paymentsMap[orderId] = [];
            console.log(`[DEBUG] Заказ #${orderId}: платежей нет (ошибка: ${error.response?.status || error.message})`, {
              error: error,
              status: error.response?.status,
              data: error.response?.data
            });
          }
        }
      }
      setPayments(paymentsMap);
    } catch (error) {
      console.error('Ошибка загрузки заказов:', error);
      console.error('Детали ошибки:', {
        message: error.message,
        response: error.response,
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
      });
      
      if (error.response?.status === 401) {
        setError('Сессия истекла. Пожалуйста, войдите в систему снова.');
        setTimeout(() => {
          logout();
          navigate('/login');
        }, 2000);
      } else if (error.response?.status === 400) {
        const errorMessage = error.response?.data?.message || error.response?.data?.error || 'Неверный запрос к серверу';
        // Если ошибка связана с отсутствием пользователя в user-service, показываем пустой список вместо ошибки
        // Пользователь может синхронизировать профиль позже
        if (errorMessage.includes('User ID not found') || errorMessage.includes('not found for email')) {
          console.warn('Пользователь не найден в user-service. Показываем пустой список заказов. Пользователь может синхронизировать профиль через страницу профиля.');
          setOrders([]);
          setPayments({});
          setError(''); // Не показываем ошибку, так как это нормальная ситуация для несинхронизированных пользователей
        } else {
          setError(`Ошибка запроса: ${errorMessage}. Проверьте, что вы авторизованы.`);
          console.error('400 Bad Request детали:', error.response?.data);
        }
      } else if (error.response?.status === 403) {
        setError('Доступ запрещен. У вас нет прав для просмотра заказов.');
      } else {
        setError(`Ошибка загрузки заказов: ${error.response?.data?.message || error.message || 'Неизвестная ошибка'}`);
      }
    } finally {
      setLoading(false);
    }
  };

  const loadData = async () => {
    await Promise.all([loadOrders(), loadUserCards(), loadItems()]);
  };

  useEffect(() => {
    if (!isAuthenticated()) {
      navigate('/login');
      return;
    }
    // Извлекаем роль из токена
    const role = getRoleFromToken();
    setUserRole(role);
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate, isAuthenticated, tabValue]); // loadData вызывается при изменении tabValue

  const isOrderPaid = (orderId) => {
    const orderPayments = payments[orderId] || [];
    if (orderPayments.length === 0) {
      return false; // Если платежей нет, заказ не оплачен
    }
    // Проверяем статус оплаты (может быть строкой или объектом)
    const hasSuccessPayment = orderPayments.some(payment => {
      const status = payment.status || payment.paymentStatus;
      // Проверяем разные варианты статуса
      return status === 'SUCCESS' || status === 'Success' || status === 'SUCCESSFUL' || status === 'Successful';
    });
    return hasSuccessPayment;
  };

  // Вычисляет статус заказа на основе платежей
  const calculateOrderStatus = (orderId) => {
    const orderPayments = payments[orderId];
    const paymentsArray = Array.isArray(orderPayments) ? orderPayments : [];
    
    // Если платежей нет (undefined, null, или пустой массив) -> NEW
    if (orderPayments === undefined || orderPayments === null || !Array.isArray(orderPayments) || paymentsArray.length === 0) {
      return 'NEW';
    }
    
    // Есть платежи - проверяем их статусы
    const paymentStatuses = paymentsArray.map(p => p.status || p.paymentStatus);
    
    // Проверяем, есть ли хотя бы один успешный платеж
    const hasSuccessPayment = paymentStatuses.some(status => 
      status === 'SUCCESS' || status === 'Success' || status === 'SUCCESSFUL' || status === 'Successful'
    );
    
    // Проверяем, все ли платежи неуспешные
    const allFailed = paymentStatuses.length > 0 && paymentStatuses.every(status => 
      status === 'FAILED' || status === 'Failed' || status === 'FAILURE' || status === 'Failure'
    );
    
    if (hasSuccessPayment) {
      return 'SUCCESS';
    } else if (allFailed) {
      return 'FAILED';
    } else {
      // Смешанные статусы или неизвестные статусы - используем статус последнего платежа
      const lastPaymentStatus = paymentStatuses[paymentStatuses.length - 1];
      return lastPaymentStatus === 'SUCCESS' || lastPaymentStatus === 'Success' ? 'SUCCESS' : 'FAILED';
    }
  };

  // Фильтрует заказы на основе выбранной вкладки
  const getFilteredOrders = () => {
    if (tabValue === 0) {
      // Вкладка "Все" - показываем все заказы
      return orders;
    } else if (tabValue === 1) {
      // Вкладка "Новые" - показываем заказы без платежей ИЛИ со статусом NEW из БД
      return orders.filter(orderItem => {
        const order = orderItem.order || orderItem;
        const orderId = order.id || orderItem.id;
        const backendStatus = order.status || orderItem.status;
        const calculatedStatus = calculateOrderStatus(orderId);
        
        // Заказ считается "новым" если:
        // 1. Статус из БД = NEW (заказ создан, но еще не оплачен), ИЛИ
        // 2. Вычисленный статус на основе платежей = NEW (нет платежей)
        // Это обеспечивает совместимость с предыдущей логикой и правильную работу фильтрации
        return backendStatus === 'NEW' || calculatedStatus === 'NEW';
      });
    } else if (tabValue === 2) {
      // Вкладка "Успешные" - только заказы со статусом SUCCESS
      return orders.filter(orderItem => {
        const order = orderItem.order || orderItem;
        const orderId = order.id || orderItem.id;
        return calculateOrderStatus(orderId) === 'SUCCESS';
      });
    } else if (tabValue === 3) {
      // Вкладка "Ошибки" - только заказы со статусом FAILED
      return orders.filter(orderItem => {
        const order = orderItem.order || orderItem;
        const orderId = order.id || orderItem.id;
        return calculateOrderStatus(orderId) === 'FAILED';
      });
    }
    return orders;
  };

  const handleOpenPaymentDialog = (orderId) => {
    setSelectedOrderId(orderId);
    if (userCards.length > 0) {
      setSelectedCardId(userCards[0].id || '');
    }
    setPaymentDialogOpen(true);
  };

  const handleClosePaymentDialog = () => {
    setPaymentDialogOpen(false);
    setSelectedOrderId(null);
    setSelectedCardId('');
  };

  const handlePayment = async () => {
    if (!selectedOrderId) {
      setError('Заказ не выбран');
      return;
    }

    if (!selectedCardId) {
      setError('Выберите карту для оплаты');
      return;
    }

    if (!currentUser || !currentUser.id) {
      setError('Пользователь не найден');
      return;
    }

    try {
      setPaymentLoading(true);
      setError('');
      setSuccess('');
      
      // Находим заказ для расчета суммы
      const orderItem = orders.find(o => {
        const order = o.order || o;
        return (order.id || o.id) === selectedOrderId;
      });
      
      if (!orderItem) {
        setError('Заказ не найден');
        return;
      }
      
      const order = orderItem.order || orderItem;
      const paymentAmount = calculateTotal(order);
      
      if (paymentAmount <= 0) {
        setError('Сумма заказа должна быть больше нуля');
        return;
      }
      
      // Создаем платеж через payment-service
      // payment-service обрабатывает платеж и автоматически обновляет статус заказа
      const paymentResponse = await paymentAPI.create(selectedOrderId, currentUser.id, paymentAmount);
      
      // payment-service обрабатывает платеж и обновляет статус заказа
      // Проверяем статус платежа из ответа
      const paymentStatus = paymentResponse?.data?.status || paymentResponse?.data?.paymentStatus;
      
      if (paymentStatus === 'SUCCESS' || paymentStatus === 'Success' || paymentStatus === 'SUCCESSFUL') {
        setSuccess('Оплата выполнена успешно!');
      } else {
        setSuccess('Платеж обработан. Статус заказа обновлен.');
      }
      
      handleClosePaymentDialog();
      
      // Перезагружаем данные для получения обновленного статуса заказа
      await loadData();
    } catch (error) {
      setError(error.response?.data?.message || 'Ошибка оплаты');
    } finally {
      setPaymentLoading(false);
    }
  };

  const handleDeleteOrder = async (orderId) => {
    if (!window.confirm('Вы уверены, что хотите удалить этот заказ?')) {
      return;
    }

    try {
      setError('');
      setSuccess('');
      await orderAPI.delete(orderId); 
      setSuccess('Заказ успешно удален'); 
      // Перезагружаем данные
      await loadData();
    } catch (error) {
      // Обрабатываем ошибку 403 (Forbidden) - доступ запрещен
      if (error.response?.status === 403) {
        setError('Доступ запрещен. Удалять заказы могут только администраторы или владельцы заказа.');
      } else {
        setError(error.response?.data?.message || 'Ошибка удаления заказа');
      }
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'NEW':
        return 'primary';
      case 'PROCESSING':
        return 'warning';
      case 'CANCELED':
        return 'default';
      case 'COMPLETED':
        return 'success';
      case 'SUCCESS':
        return 'success';
      case 'FAILED':
        return 'error';
      default:
        return 'default';
    }
  };

  const getStatusLabel = (status) => {
    switch (status) {
      case 'NEW':
        return 'Новый';
      case 'PROCESSING':
        return 'В обработке';
      case 'CANCELED':
        return 'Отменен';
      case 'COMPLETED':
        return 'Завершен';
      case 'SUCCESS':
        return 'Успешно';
      case 'FAILED':
        return 'Ошибка';
      default:
        return status;
    }
  };

  const calculateTotal = (order) => {
    // OrderDto содержит itemDtoList с OrderItemDto (itemId, quantity)
    // Нужно получить цену из items по itemId
    const orderItems = order.itemDtoList || order.items || [];
    if (!orderItems || orderItems.length === 0) return 0;
    
    return orderItems.reduce((sum, orderItem) => {
      // Находим товар по itemId
      const item = items.find(i => i.id === orderItem.itemId);
      if (!item) return sum;
      
      const price = parseFloat(item.price || 0);
      const quantity = parseFloat(orderItem.quantity || 0);
      return sum + (price * quantity);
    }, 0);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (loading) {
    return (
      <Container>
        <Box sx={{ textAlign: 'center', mt: 4 }}>
          <Typography>Загрузка...</Typography>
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
              <ShoppingBagIcon sx={{ fontSize: 40, color: 'primary.main', mr: 2 }} />
              <Typography variant="h4">
                {userRole && (userRole === 'ROLE_ADMIN' || userRole === 'ADMIN') ? 'Все заказы' : 'Мои заказы'}
              </Typography>
            </Box>
            <Box>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={() => navigate('/create-order')}
                sx={{ mr: 2 }}
              >
                Создать заказ
              </Button>
              <Button
                variant="outlined"
                startIcon={<ArrowBackIcon />}
                onClick={() => navigate('/profile')}
                sx={{ mr: 2 }}
              >
                Назад к профилю
              </Button>
              <Button
                variant="outlined"
                color="error"
                startIcon={<LogoutIcon />}
                onClick={handleLogout}
              >
                Выйти
              </Button>
            </Box>
          </Box>

          {error && (
            <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
              {error}
            </Alert>
          )}

          {success && (
            <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess('')}>
              {success}
            </Alert>
          )}

          <Tabs value={tabValue} onChange={(e, newValue) => setTabValue(newValue)} sx={{ mb: 3 }}>
            <Tab label="Все" />
            <Tab label="Новые" />
            <Tab label="Успешные" />
            <Tab label="Ошибки" />
          </Tabs>

          {(() => {
            const filteredOrders = getFilteredOrders();
            return filteredOrders.length === 0 ? (
              <Card variant="outlined">
                <CardContent>
                  <Typography variant="body2" color="text.secondary" align="center">
                    Нет заказов
                  </Typography>
                </CardContent>
              </Card>
            ) : (
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>Номер заказа</TableCell>
                      {userRole && (userRole === 'ROLE_ADMIN' || userRole === 'ADMIN') && (
                        <TableCell>Пользователь</TableCell>
                      )}
                      <TableCell>Дата заказа</TableCell>
                      <TableCell align="right">Сумма</TableCell>
                      <TableCell>Статус</TableCell>
                      <TableCell align="right">Действия</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredOrders.map((orderItem) => {
                    // orderItem может быть объектом OrderWithUserDto с полем order или напрямую содержать данные заказа
                    const order = orderItem.order || orderItem;
                    const orderId = order.id || orderItem.id;
                    const createdAt = order.creationDate || order.createdAt || orderItem.creationDate || orderItem.createdAt || order.created_at || orderItem.created_at;
                    const total = calculateTotal(order);
                    // ВАЖНО: Статус заказа определяется ТОЛЬКО на основе платежей, а не из статуса бэкенда
                    // Используем функцию calculateOrderStatus для единообразного определения статуса
                    const orderStatus = calculateOrderStatus(orderId);
                    
                    // Проверяем, является ли текущий пользователь админом
                    const isAdmin = userRole && (userRole === 'ROLE_ADMIN' || userRole === 'ADMIN');
                    
                    // Определяем владельца заказа из OrderWithUserDto
                    // Структура: orderItem = { order: {...}, user: { email: "...", ... } }
                    const orderOwner = orderItem.user;
                    const orderOwnerEmail = orderOwner?.email;
                    const currentUserEmail = currentUser?.email;
                    
                    // Заказ принадлежит текущему пользователю, если email совпадает
                    // Если информации о владельце нет, считаем что это свой заказ (так как getMyOrders возвращает только свои заказы)
                    const isOwnOrder = orderOwnerEmail && currentUserEmail 
                      ? currentUserEmail.toLowerCase() === orderOwnerEmail.toLowerCase()
                      : true; // Если нет данных о владельце, но заказ получен через getMyOrders - это свой заказ
                    
                    // Можно удалить только новые заказы (без платежей) и только свои (или если админ)
                    const isNewOrder = orderStatus === 'NEW';
                    const canDelete = isNewOrder && (isOwnOrder || isAdmin);
                    
                    return (
                      <TableRow key={orderId}>
                        <TableCell>
                          <Typography variant="body1" fontWeight="bold">
                            #{orderId}
                          </Typography>
                        </TableCell>
                        {isAdmin && (
                          <TableCell>
                            <Typography variant="body2">
                              {orderOwnerEmail || 'Не указан'}
                            </Typography>
                          </TableCell>
                        )}
                        <TableCell>
                          {createdAt ? new Date(createdAt).toLocaleString('ru-RU') : 'Не указана'}
                        </TableCell>
                        <TableCell align="right">
                          <Typography variant="body1" fontWeight="bold">
                            {total.toFixed(2)} ₽
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={getStatusLabel(orderStatus)}
                            color={getStatusColor(orderStatus)}
                            size="small"
                          />
                        </TableCell>
                        <TableCell align="right">
                          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                            <Button
                              variant="outlined"
                              color="primary"
                              size="small"
                              startIcon={<EditIcon />}
                              onClick={() => navigate(`/orders/${orderId}/edit`)}
                            >
                              Редактировать
                            </Button>
                            {(() => {
                              // Логика кнопки оплаты согласно требованиям:
                              // - Кнопка активна только для заказов со статусом NEW (новый заказ без платежей)
                              // - Для заказов со статусом PROCESSING, CANCELED, COMPLETED, SUCCESS, FAILED кнопка неактивна
                              const hasCards = userCards.length > 0;
                              const isNewOrder = orderStatus === 'NEW';
                              const isProcessing = orderStatus === 'PROCESSING';
                              const isCanceled = orderStatus === 'CANCELED';
                              const isCompleted = orderStatus === 'COMPLETED';
                              const isSuccess = orderStatus === 'SUCCESS';
                              const isFailed = orderStatus === 'FAILED';
                              
                              // Если заказ не в статусе NEW - показываем неактивную кнопку
                              if (!isNewOrder) {
                                let buttonText = 'Оплатить';
                                if (isCanceled) {
                                  buttonText = 'Отменен';
                                } else if (isProcessing) {
                                  buttonText = 'В обработке';
                                } else if (isCompleted) {
                                  buttonText = 'Завершен';
                                } else if (isSuccess) {
                                  buttonText = 'Оплачено';
                                } else if (isFailed) {
                                  buttonText = 'Ошибка оплаты';
                                } else {
                                  buttonText = `Оплатить (${getStatusLabel(orderStatus)})`;
                                }
                                
                                return (
                                  <Button
                                    variant="outlined"
                                    disabled
                                    size="small"
                                    startIcon={<PaymentIcon />}
                                    title={`Заказ в статусе: ${getStatusLabel(orderStatus)}`}
                                  >
                                    {buttonText}
                                  </Button>
                                );
                              }
                              
                              // Если нет карт - показываем отключенную кнопку с подсказкой
                              if (!hasCards) {
                                return (
                                  <Button
                                    variant="contained"
                                    color="primary"
                                    size="small"
                                    startIcon={<PaymentIcon />}
                                    disabled
                                    title="Добавьте карту в профиле для оплаты"
                                  >
                                    Оплатить
                                  </Button>
                                );
                              }
                              
                              // Если карты есть и заказ в статусе NEW - активная кнопка
                              return (
                                <Button
                                  variant="contained"
                                  color="primary"
                                  size="small"
                                  startIcon={<PaymentIcon />}
                                  onClick={() => handleOpenPaymentDialog(orderId)}
                                >
                                  Оплатить
                                </Button>
                              );
                            })()}
                            {canDelete && (
                              <Button
                                variant="outlined"
                                color="error"
                                size="small"
                                startIcon={<DeleteIcon />}
                                onClick={() => handleDeleteOrder(orderId)}
                                title="Удалить заказ (доступно только для новых заказов без платежей)"
                              >
                                Удалить
                              </Button>
                            )}
                          </Box>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
            );
          })()}
        </Paper>
      </Box>

      {/* Диалог оплаты */}
      <Dialog open={paymentDialogOpen} onClose={handleClosePaymentDialog} maxWidth="sm" fullWidth>
        <DialogTitle>
          Оплата заказа
          {selectedOrderId && (() => {
            const orderItem = orders.find(o => {
              const order = o.order || o;
              return (order.id || o.id) === selectedOrderId;
            });
            if (!orderItem) return null;
            const order = orderItem.order || orderItem;
            const total = calculateTotal(order);
            return (
              <Typography component="div" sx={{ mt: 1, color: 'primary.main', fontWeight: 'bold', fontSize: '1.25rem' }}>
                Сумма к оплате: {total.toFixed(2)} ₽
              </Typography>
            );
          })()}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 2 }}>
            {selectedOrderId && (
              <>
                <FormControl fullWidth sx={{ mt: 2 }}>
                  <InputLabel>Выберите карту</InputLabel>
                  <Select
                    value={selectedCardId}
                    onChange={(e) => setSelectedCardId(e.target.value)}
                    label="Выберите карту"
                  >
                    {userCards.map((card, index) => {
                      const orderItem = orders.find(o => {
                        const order = o.order || o;
                        return (order.id || o.id) === selectedOrderId;
                      });
                      const order = orderItem ? (orderItem.order || orderItem) : null;
                      const total = order ? calculateTotal(order).toFixed(2) : '0.00';
                      return (
                        <MenuItem key={card.id || index} value={card.id || index}>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                            <Typography>**** **** **** {card.number?.slice(-4) || '****'}</Typography>
                            <Typography variant="body2" sx={{ ml: 2, color: 'text.secondary' }}>
                              {total} ₽
                            </Typography>
                          </Box>
                        </MenuItem>
                      );
                    })}
                  </Select>
                </FormControl>
                {userCards.length === 0 && (
                  <Alert severity="warning" sx={{ mt: 2 }}>
                    У вас нет добавленных карт. Добавьте карту в профиле.
                  </Alert>
                )}
              </>
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClosePaymentDialog} disabled={paymentLoading}>
            Отмена
          </Button>
          <Button
            onClick={handlePayment}
            variant="contained"
            disabled={!selectedCardId || userCards.length === 0 || paymentLoading}
          >
            {paymentLoading ? 'Обработка...' : 'Оплатить'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default OrdersPage;


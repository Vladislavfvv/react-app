import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Container,
  Paper,
  Typography,
  Box,
  Grid,
  TextField,
  Button,
  Alert,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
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
  ShoppingCart as ShoppingCartIcon,
  Delete as DeleteIcon,
  Payment as PaymentIcon,
  ArrowBack as ArrowBackIcon,
} from '@mui/icons-material';
import { useAuth } from '../context/AuthContext';
import { orderAPI, paymentAPI, userAPI, itemAPI } from '../services/api';

const EditOrderPage = () => {
  const navigate = useNavigate();
  const { orderId } = useParams();
  const { isAuthenticated } = useAuth();
  const [order, setOrder] = useState(null);
  const [items, setItems] = useState([]);
  const [orderItems, setOrderItems] = useState([]); // [{itemId, quantity, name, price}]
  const [userCards, setUserCards] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [orderTotal, setOrderTotal] = useState(0);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [selectedCardId, setSelectedCardId] = useState('');
  const [paymentLoading, setPaymentLoading] = useState(false);

  useEffect(() => {
    if (!isAuthenticated()) {
      navigate('/login');
      return;
    }
    loadData();
  }, [navigate, isAuthenticated, orderId]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [orderResponse, itemsResponse, userResponse] = await Promise.all([
        orderAPI.getById(orderId),
        itemAPI.getAll(),
        userAPI.getSelf().catch(() => ({ data: null })),
      ]);

      // Получаем данные заказа
      const orderData = orderResponse.data?.order || orderResponse.data;
      setOrder(orderData);

      // Получаем все доступные товары
      const itemsData = Array.isArray(itemsResponse.data) 
        ? itemsResponse.data 
        : (itemsResponse.data?.items || itemsResponse.data || []);
      setItems(itemsData);

      // Получаем товары заказа и заполняем цены и названия из items
      const orderItemsData = orderData?.itemDtoList || orderData?.items || [];
      const orderItemsWithPrices = orderItemsData.map(item => {
        const itemId = item.itemId || item.id;
        // Находим товар по itemId для получения цены и названия
        const fullItem = itemsData.find(i => i.id === itemId);
        return {
          itemId: itemId,
          quantity: parseFloat(item.quantity || 0),
          name: fullItem?.name || `Товар #${itemId}`,
          price: parseFloat(fullItem?.price || 0),
        };
      });
      setOrderItems(orderItemsWithPrices);

      // Получаем данные пользователя и карты
      if (userResponse.data) {
        setCurrentUser(userResponse.data);
        setUserCards(userResponse.data?.cards || []);
      }
    } catch (error) {
      setError('Ошибка загрузки данных заказа');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    calculateTotal();
  }, [orderItems]);

  // Обновляем цены и названия товаров заказа после загрузки items
  useEffect(() => {
    if (items.length > 0 && order && orderItems.length > 0) {
      // Проверяем, есть ли товары без цен
      const needsUpdate = orderItems.some(item => !item.price || item.price === 0);
      if (needsUpdate) {
        const updatedOrderItems = orderItems.map(orderItem => {
          const fullItem = items.find(i => i.id === orderItem.itemId);
          if (fullItem) {
            return {
              ...orderItem,
              name: fullItem.name || orderItem.name,
              price: parseFloat(fullItem.price || 0),
            };
          }
          return orderItem;
        });
        setOrderItems(updatedOrderItems);
      }
    }
  }, [items]); // Зависим только от items, чтобы избежать бесконечного цикла

  const calculateTotal = () => {
    const total = orderItems.reduce((sum, item) => {
      return sum + (parseFloat(item.price || 0) * (item.quantity || 0));
    }, 0);
    setOrderTotal(total);
  };

  const handleQuantityChange = (itemId, quantity) => {
    if (quantity <= 0) {
      handleRemoveItem(itemId);
      return;
    }
    setOrderItems(
      orderItems.map(item =>
        item.itemId === itemId ? { ...item, quantity: parseInt(quantity) || 0 } : item
      )
    );
  };

  const handleRemoveItem = (itemId) => {
    setOrderItems(orderItems.filter(item => item.itemId !== itemId));
  };

  const handleAddItem = (item) => {
    const existingItem = orderItems.find(oi => oi.itemId === item.id);
    if (existingItem) {
      setOrderItems(
        orderItems.map(oi =>
          oi.itemId === item.id ? { ...oi, quantity: oi.quantity + 1 } : oi
        )
      );
    } else {
      setOrderItems([
        ...orderItems,
        {
          itemId: item.id,
          quantity: 1,
          name: item.name,
          price: item.price,
        },
      ]);
    }
  };

  const handleSaveOrder = async () => {
    if (orderItems.length === 0) {
      setError('Добавьте хотя бы один товар в заказ');
      return;
    }

    try {
      setError('');
      setSuccess('');

      // Удаляем старый заказ и создаем новый с обновленными товарами
      // Так как UpdateOrderRequest принимает только статус, мы не можем обновить товары напрямую
      try {
        await orderAPI.delete(orderId);
      } catch (deleteError) {
        // Игнорируем ошибку удаления, если заказ уже удален или нет прав
        console.warn('Не удалось удалить старый заказ:', deleteError);
      }

      // Создаем новый заказ с обновленными товарами
      const orderData = {
        items: orderItems.map(oi => ({
          itemId: oi.itemId,
          quantity: oi.quantity,
        })),
      };

      await orderAPI.create(orderData);
      setSuccess('Заказ успешно обновлен!');

      setTimeout(() => {
        navigate('/orders');
      }, 1000);
    } catch (error) {
      setError(error.response?.data?.message || 'Ошибка обновления заказа');
    }
  };

  const handleOpenPaymentDialog = () => {
    if (userCards.length > 0) {
      setSelectedCardId(userCards[0].id || '');
    }
    setPaymentDialogOpen(true);
  };

  const handleClosePaymentDialog = () => {
    setPaymentDialogOpen(false);
    setSelectedCardId('');
  };

  const handlePayment = async () => {
    if (!selectedCardId) {
      setError('Выберите карту для оплаты');
      return;
    }

    if (!currentUser || !currentUser.id) {
      setError('Пользователь не найден');
      return;
    }

    if (orderTotal <= 0) {
      setError('Сумма заказа должна быть больше нуля');
      return;
    }

    try {
      setPaymentLoading(true);
      setError('');
      setSuccess('');
      
      await paymentAPI.create(orderId, currentUser.id, orderTotal);
      
      setSuccess('Оплата выполнена!');
      handleClosePaymentDialog();
      
      // Перезагружаем данные
      await loadData();
    } catch (error) {
      setError(error.response?.data?.message || 'Ошибка оплаты');
    } finally {
      setPaymentLoading(false);
    }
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
          <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
            <Button
              startIcon={<ArrowBackIcon />}
              onClick={() => navigate('/orders')}
              sx={{ mr: 2 }}
            >
              Назад
            </Button>
            <ShoppingCartIcon sx={{ fontSize: 40, color: 'primary.main', mr: 2 }} />
            <Typography variant="h4">Редактирование заказа #{orderId}</Typography>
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

          <Grid container spacing={3}>
            {/* Список товаров */}
            <Grid item xs={12} md={8}>
              <Typography variant="h6" gutterBottom>
                Доступные товары
              </Typography>
              <Grid container spacing={2}>
                {items.map((item) => (
                  <Grid item xs={12} sm={6} md={4} key={item.id}>
                    <Paper variant="outlined" sx={{ p: 2 }}>
                      <Typography variant="h6">{item.name}</Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                        Цена: {parseFloat(item.price).toFixed(2)} ₽
                      </Typography>
                      <Button
                        fullWidth
                        variant="outlined"
                        onClick={() => handleAddItem(item)}
                        sx={{ mt: 2 }}
                      >
                        Добавить
                      </Button>
                    </Paper>
                  </Grid>
                ))}
              </Grid>
            </Grid>

            {/* Товары в заказе */}
            <Grid item xs={12} md={4}>
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography variant="h6" gutterBottom>
                  Товары в заказе
                </Typography>
                {orderItems.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    Заказ пуст
                  </Typography>
                ) : (
                  <>
                    <TableContainer>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Товар</TableCell>
                            <TableCell align="right">Кол-во</TableCell>
                            <TableCell align="right">Цена</TableCell>
                            <TableCell align="right">Удалить</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {orderItems.map((orderItem) => (
                            <TableRow key={orderItem.itemId}>
                              <TableCell>{orderItem.name}</TableCell>
                              <TableCell align="right">
                                <TextField
                                  type="number"
                                  size="small"
                                  value={orderItem.quantity}
                                  onChange={(e) =>
                                    handleQuantityChange(
                                      orderItem.itemId,
                                      parseInt(e.target.value) || 0
                                    )
                                  }
                                  inputProps={{ min: 1, style: { width: '60px' } }}
                                />
                              </TableCell>
                              <TableCell align="right">
                                {(parseFloat(orderItem.price) * orderItem.quantity).toFixed(2)} ₽
                              </TableCell>
                              <TableCell align="right">
                                <IconButton
                                  size="small"
                                  onClick={() => handleRemoveItem(orderItem.itemId)}
                                >
                                  <DeleteIcon />
                                </IconButton>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                    <Box sx={{ mt: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
                      <Typography variant="h6" align="right">
                        Итого: {orderTotal.toFixed(2)} ₽
                      </Typography>
                      <Button
                        fullWidth
                        variant="contained"
                        onClick={handleSaveOrder}
                        sx={{ mt: 2 }}
                      >
                        Сохранить изменения
                      </Button>
                      <Button
                        fullWidth
                        variant="contained"
                        color="primary"
                        startIcon={<PaymentIcon />}
                        onClick={handleOpenPaymentDialog}
                        disabled={userCards.length === 0 || orderTotal <= 0}
                        sx={{ mt: 1 }}
                      >
                        Оплатить заказ
                      </Button>
                    </Box>
                  </>
                )}
              </Paper>
            </Grid>
          </Grid>
        </Paper>
      </Box>

      {/* Диалог оплаты */}
      <Dialog open={paymentDialogOpen} onClose={handleClosePaymentDialog} maxWidth="sm" fullWidth>
        <DialogTitle>Оплата заказа</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 2 }}>
            <Typography variant="body1" gutterBottom>
              Сумма к оплате: {orderTotal.toFixed(2)} ₽
            </Typography>
            <FormControl fullWidth sx={{ mt: 2 }}>
              <InputLabel>Выберите карту</InputLabel>
              <Select
                value={selectedCardId}
                onChange={(e) => setSelectedCardId(e.target.value)}
                label="Выберите карту"
              >
                {userCards.map((card, index) => (
                  <MenuItem key={card.id || index} value={card.id || index}>
                    **** **** **** {card.number?.slice(-4) || '****'}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            {userCards.length === 0 && (
              <Alert severity="warning" sx={{ mt: 2 }}>
                У вас нет добавленных карт. Добавьте карту в профиле.
              </Alert>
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

export default EditOrderPage;

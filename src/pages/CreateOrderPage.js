import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Paper,
  Typography,
  Box,
  Grid,
  TextField,
  Button,
  Alert,
  Card,
  CardContent,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
} from '@mui/material';
import {
  ShoppingCart as ShoppingCartIcon,
  Add as AddIcon,
  Delete as DeleteIcon,
} from '@mui/icons-material';
import { useAuth } from '../context/AuthContext';
import { itemAPI, orderAPI } from '../services/api';

const CreateOrderPage = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [items, setItems] = useState([]);
  const [selectedItems, setSelectedItems] = useState([]); // [{itemId, quantity}]
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [orderTotal, setOrderTotal] = useState(0);

  useEffect(() => {
    if (!isAuthenticated()) {
      navigate('/login');
      return;
    }
    loadData();
  }, [navigate, isAuthenticated]);

  const loadData = async () => {
    try {
      setLoading(true);
      const itemsResponse = await itemAPI.getAll();
      // itemsResponse.data может быть массивом или объектом с полем items
      const itemsData = Array.isArray(itemsResponse.data) 
        ? itemsResponse.data 
        : (itemsResponse.data?.items || itemsResponse.data || []);
      setItems(itemsData);
    } catch (error) {
      setError('Ошибка загрузки данных');
    } finally {
      setLoading(false);
    }
  };

  const handleAddItem = (item) => {
    const existingItem = selectedItems.find((si) => si.itemId === item.id);
    if (existingItem) {
      setSelectedItems(
        selectedItems.map((si) =>
          si.itemId === item.id ? { ...si, quantity: si.quantity + 1 } : si
        )
      );
    } else {
      setSelectedItems([...selectedItems, { itemId: item.id, quantity: 1 }]);
    }
    calculateTotal();
  };

  const handleRemoveItem = (itemId) => {
    setSelectedItems(selectedItems.filter((si) => si.itemId !== itemId));
    calculateTotal();
  };

  const handleQuantityChange = (itemId, quantity) => {
    if (quantity <= 0) {
      handleRemoveItem(itemId);
      return;
    }
    setSelectedItems(
      selectedItems.map((si) =>
        si.itemId === itemId ? { ...si, quantity } : si
      )
    );
    calculateTotal();
  };

  const calculateTotal = () => {
    const total = selectedItems.reduce((sum, selectedItem) => {
      const item = items.find((i) => i.id === selectedItem.itemId);
      return sum + (item ? parseFloat(item.price) * selectedItem.quantity : 0);
    }, 0);
    setOrderTotal(total);
  };

  useEffect(() => {
    calculateTotal();
  }, [selectedItems, items]);

  const handleCreateOrder = async () => {
    if (selectedItems.length === 0) {
      setError('Добавьте хотя бы один товар в заказ');
      return;
    }

    try {
      setError('');
      setSuccess('');

      const orderData = {
        items: selectedItems.map((si) => ({
          itemId: si.itemId,
          quantity: si.quantity,
        })),
      };

      const response = await orderAPI.create(orderData);
      setSuccess('Заказ успешно создан!');

      // Сразу переходим на страницу заказов
      setTimeout(() => {
        navigate('/orders');
      }, 1000);
    } catch (error) {
      setError(error.response?.data?.message || 'Ошибка создания заказа');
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
            <ShoppingCartIcon sx={{ fontSize: 40, color: 'primary.main', mr: 2 }} />
            <Typography variant="h4">Создание заказа</Typography>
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
                    <Card>
                      <CardContent>
                        <Typography variant="h6">{item.name}</Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                          Цена: {parseFloat(item.price).toFixed(2)} ₽
                        </Typography>
                        <Button
                          fullWidth
                          variant="outlined"
                          startIcon={<AddIcon />}
                          onClick={() => handleAddItem(item)}
                          sx={{ mt: 2 }}
                        >
                          Добавить
                        </Button>
                      </CardContent>
                    </Card>
                  </Grid>
                ))}
              </Grid>
            </Grid>

            {/* Корзина */}
            <Grid item xs={12} md={4}>
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography variant="h6" gutterBottom>
                  Корзина
                </Typography>
                {selectedItems.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    Корзина пуста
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
                          {selectedItems.map((selectedItem) => {
                            const item = items.find((i) => i.id === selectedItem.itemId);
                            if (!item) return null;
                            return (
                              <TableRow key={selectedItem.itemId}>
                                <TableCell>{item.name}</TableCell>
                                <TableCell align="right">
                                  <TextField
                                    type="number"
                                    size="small"
                                    value={selectedItem.quantity}
                                    onChange={(e) =>
                                      handleQuantityChange(
                                        selectedItem.itemId,
                                        parseInt(e.target.value) || 0
                                      )
                                    }
                                    inputProps={{ min: 1, style: { width: '60px' } }}
                                  />
                                </TableCell>
                                <TableCell align="right">
                                  {(parseFloat(item.price) * selectedItem.quantity).toFixed(2)} ₽
                                </TableCell>
                                <TableCell align="right">
                                  <IconButton
                                    size="small"
                                    onClick={() => handleRemoveItem(selectedItem.itemId)}
                                  >
                                    <DeleteIcon />
                                  </IconButton>
                                </TableCell>
                              </TableRow>
                            );
                          })}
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
                        onClick={handleCreateOrder}
                        sx={{ mt: 2 }}
                      >
                        Создать заказ
                      </Button>
                    </Box>
                  </>
                )}
              </Paper>
            </Grid>
          </Grid>
        </Paper>
      </Box>
    </Container>
  );
};

export default CreateOrderPage;


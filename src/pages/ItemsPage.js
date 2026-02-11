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
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
} from '@mui/material';
import {
  ShoppingBag as ShoppingBagIcon,
  ArrowBack as ArrowBackIcon,
  Add as AddIcon,
  Payment as PaymentIcon,
} from '@mui/icons-material';
import { useAuth } from '../context/AuthContext';
import { itemAPI } from '../services/api';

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

const ItemsPage = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [userRole, setUserRole] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newItem, setNewItem] = useState({
    name: '',
    description: '',
    price: '',
  });

  useEffect(() => {
    if (!isAuthenticated()) {
      navigate('/login');
      return;
    }
    // Извлекаем роль из токена
    const role = getRoleFromToken();
    setUserRole(role);
    loadItems();
  }, [navigate, isAuthenticated]);

  const loadItems = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await itemAPI.getAll();
      const itemsData = Array.isArray(response.data) 
        ? response.data 
        : (response.data?.items || response.data || []);
      setItems(itemsData);
    } catch (error) {
      console.error('Ошибка загрузки товаров:', error);
      setError('Ошибка загрузки товаров');
    } finally {
      setLoading(false);
    }
  };

  const handleAddItem = async () => {
    try {
      setError('');
      setSuccess('');

      // Валидация
      if (!newItem.name || !newItem.name.trim()) {
        setError('Название товара обязательно');
        return;
      }

      if (!newItem.price || parseFloat(newItem.price) <= 0) {
        setError('Цена должна быть больше 0');
        return;
      }

      const itemData = {
        name: newItem.name.trim(),
        description: newItem.description.trim() || null,
        price: parseFloat(newItem.price),
      };

      await itemAPI.create(itemData);
      setSuccess('Товар успешно добавлен');
      setDialogOpen(false);
      setNewItem({ name: '', description: '', price: '' });
      // Перезагружаем список товаров
      await loadItems();
    } catch (error) {
      console.error('Ошибка добавления товара:', error);
      setError(error.response?.data?.message || 'Ошибка добавления товара');
    }
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setNewItem({ name: '', description: '', price: '' });
    setError('');
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setNewItem({
      ...newItem,
      [name]: value,
    });
  };

  const isAdmin = userRole && (userRole === 'ROLE_ADMIN' || userRole === 'ADMIN');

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
              <ShoppingBagIcon sx={{ fontSize: 40, color: 'primary.main', mr: 2 }} />
              <Typography variant="h4">Все товары</Typography>
            </Box>
            <Box sx={{ display: 'flex', gap: 2 }}>
               {isAdmin && (
                <Button
                  variant="contained"
                  color="primary"
                  startIcon={<AddIcon />}
                  onClick={() => setDialogOpen(true)}
                >
                  Добавить товар
                </Button>
              )}
              <Button
                variant="outlined"
                startIcon={<ArrowBackIcon />}
                onClick={() => navigate('/profile')}
              >
                Назад к профилю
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

          {items.length === 0 ? (
            <Typography variant="body1" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
              Товары не найдены
            </Typography>
          ) : (
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell><strong>ID</strong></TableCell>
                    <TableCell><strong>Название</strong></TableCell>
                    <TableCell><strong>Цена</strong></TableCell>
                    <TableCell><strong>Описание</strong></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>{item.id}</TableCell>
                      <TableCell>{item.name || 'Без названия'}</TableCell>
                      <TableCell>
                        {item.price ? `${item.price.toFixed(2)} ₽` : 'Не указана'}
                      </TableCell>
                      <TableCell>{item.description || '-'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Paper>
      </Box>

      {/* Диалог добавления товара */}
      <Dialog open={dialogOpen} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>Добавить новый товар</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 2 }}>
            <TextField
              fullWidth
              required
              label="Название товара"
              name="name"
              value={newItem.name}
              onChange={handleChange}
              sx={{ mb: 2 }}
              placeholder="Например: Яблоко"
            />
            <TextField
              fullWidth
              label="Описание"
              name="description"
              value={newItem.description}
              onChange={handleChange}
              multiline
              rows={3}
              sx={{ mb: 2 }}
              placeholder="Описание товара (необязательно)"
            />
            <TextField
              fullWidth
              required
              label="Цена"
              name="price"
              type="number"
              value={newItem.price}
              onChange={handleChange}
              inputProps={{ step: "0.01", min: "0.01" }}
              placeholder="0.00"
              helperText="Цена должна быть больше 0"
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Отмена</Button>
          <Button onClick={handleAddItem} variant="contained" color="primary">
            Добавить
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default ItemsPage;

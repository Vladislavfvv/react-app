import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Container,
  Paper,
  Typography,
  Box,
  Grid,
  Card,
  CardContent,
  Button,
  Alert,
  IconButton,
} from '@mui/material';
import {
  Person as PersonIcon,
  CreditCard as CreditCardIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Logout as LogoutIcon,
  Add as AddIcon,
  Payment as PaymentIcon,
} from '@mui/icons-material';
import { useAuth } from '../context/AuthContext';
import { userAPI } from '../services/api';

const UserDetailsPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout, isAuthenticated } = useAuth();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (!isAuthenticated()) {
      navigate('/login');
      return;
    }
    
    // Перезагружаем данные при монтировании компонента
    loadUserData();
  }, [navigate, isAuthenticated, location.pathname]);

  const loadUserData = async () => {
    try {
      setLoading(true);
      const response = await userAPI.getSelf();
      // Принудительно обновляем состояние, создавая полностью новый объект
      const userData = {
        ...response.data,
        cards: response.data.cards ? response.data.cards.map(card => ({ ...card })) : []
      };
      
      // Обновляем состояние и refreshKey одновременно
      setUser(userData);
      setRefreshKey(prev => prev + 1);
    } catch (error) {
      if (error.response?.status === 404) {
        // Пользователь еще не создан, перенаправляем на профиль
        navigate('/profile');
      } else {
        setError('Ошибка загрузки данных пользователя');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = () => {
    navigate('/profile');
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleCreateOrder = () => {
    navigate('/create-order');
  };

  const handleDeleteCard = async (cardId) => {
    if (!cardId) {
      setError('Ошибка: карта не имеет идентификатора');
      return;
    }

    if (!window.confirm('Вы уверены, что хотите удалить эту карту?')) {
      return;
    }

    try {
      setError('');
      
      // Получаем текущего пользователя
      const response = await userAPI.getSelf();
      const currentUser = response.data;
      
      // Нормализуем существующие карты перед отправкой
      const existingCards = (currentUser.cards || [])
        .filter((card) => {
          // Сравниваем id как числа, если возможно
          const cardIdNum = typeof card.id === 'string' ? parseInt(card.id) : card.id;
          const targetIdNum = typeof cardId === 'string' ? parseInt(cardId) : cardId;
          return cardIdNum !== targetIdNum;
        })
        .map(card => {
          // Нормализуем формат даты
          let expirationDate = card.expirationDate;
          if (expirationDate instanceof Date) {
            const year = expirationDate.getFullYear();
            const month = String(expirationDate.getMonth() + 1).padStart(2, '0');
            const day = String(expirationDate.getDate()).padStart(2, '0');
            expirationDate = `${year}-${month}-${day}`;
          } else if (typeof expirationDate === 'string' && !expirationDate.match(/^\d{4}-\d{2}-\d{2}$/)) {
            const dateObj = new Date(expirationDate);
            if (!isNaN(dateObj.getTime())) {
              const year = dateObj.getFullYear();
              const month = String(dateObj.getMonth() + 1).padStart(2, '0');
              const day = String(dateObj.getDate()).padStart(2, '0');
              expirationDate = `${year}-${month}-${day}`;
            }
          }
          
          const normalizedCard = {
            number: card.number,
            holder: card.holder,
            expirationDate: expirationDate,
          };
          
          if (card.id) {
            normalizedCard.id = card.id;
          }
          
          return normalizedCard;
        });
      
      await userAPI.updateUser({ cards: existingCards });
      
      // Перезагружаем данные
      await loadUserData();
    } catch (error) {
      setError(error.response?.data?.message || 'Ошибка удаления карты');
    }
  };

  const handleEditCard = (card) => {
    // Перенаправляем на страницу редактирования профиля с данными карты
    navigate('/profile', { 
      state: { card: card }
    });
  };

  const formatCardNumber = (number) => {
    if (!number) return '**** **** **** ****';
    const digits = number.replace(/\D/g, '');
    if (digits.length < 4) return '**** **** **** ****';
    return `**** **** **** ${digits.slice(-4)}`;
  };

  const formatExpirationDate = (date) => {
    if (!date) return '';
    // Если дата в формате YYYY-MM-DD, преобразуем в MM/YY
    if (date.includes('-')) {
      const [year, month] = date.split('-');
      return `${month}/${year.slice(-2)}`;
    }
    return date;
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

  if (!user) {
    return (
      <Container>
        <Box sx={{ textAlign: 'center', mt: 4 }}>
          <Alert severity="info">Данные пользователя не найдены</Alert>
          <Button onClick={handleEdit} sx={{ mt: 2 }}>
            Заполнить данные
          </Button>
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="md">
      <Box sx={{ marginTop: 4, marginBottom: 4 }}>
        <Paper elevation={3} sx={{ padding: 4 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              <PersonIcon sx={{ fontSize: 40, color: 'primary.main', mr: 2 }} />
              <Typography variant="h4">Мой профиль</Typography>
            </Box>
            <Box>
              <Button
                variant="contained"
                color="primary"
                startIcon={<AddIcon />}
                onClick={handleCreateOrder}
                sx={{ mr: 2 }}
              >
                Создать заказ
              </Button>
              <Button
                variant="contained"
                color="secondary"
                startIcon={<PaymentIcon />}
                onClick={() => navigate('/payments')}
                sx={{ mr: 2 }}
              >
                Платежи
              </Button>
              <Button
                variant="outlined"
                startIcon={<EditIcon />}
                onClick={handleEdit}
                sx={{ mr: 2 }}
              >
                Редактировать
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

          <Grid container spacing={3}>
            {/* Личные данные */}
            <Grid item xs={12}>
              <Typography variant="h6" gutterBottom sx={{ mb: 2 }}>
                Личные данные
              </Typography>
              <Card variant="outlined">
                <CardContent>
                  <Grid container spacing={2}>
                    <Grid item xs={12} sm={6}>
                      <Typography variant="body2" color="text.secondary">
                        Email
                      </Typography>
                      <Typography variant="body1" fontWeight="bold">
                        {user.email || 'Не указан'}
                      </Typography>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <Typography variant="body2" color="text.secondary">
                        Имя
                      </Typography>
                      <Typography variant="body1" fontWeight="bold">
                        {user.firstName || 'Не указано'}
                      </Typography>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <Typography variant="body2" color="text.secondary">
                        Фамилия
                      </Typography>
                      <Typography variant="body1" fontWeight="bold">
                        {user.lastName || 'Не указана'}
                      </Typography>
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <Typography variant="body2" color="text.secondary">
                        Дата рождения
                      </Typography>
                      <Typography variant="body1" fontWeight="bold">
                        {user.birthDate ? new Date(user.birthDate).toLocaleDateString('ru-RU') : 'Не указана'}
                      </Typography>
                    </Grid>
                  </Grid>
                </CardContent>
              </Card>
            </Grid>

            {/* Банковские карты */}
            <Grid item xs={12}>
              <Typography variant="h6" gutterBottom sx={{ mb: 2 }}>
                Банковские карты
              </Typography>
              {user.cards && Array.isArray(user.cards) && user.cards.length > 0 ? (
                <Grid container spacing={2} key={`cards-${refreshKey}-${user.cards.length}`}>
                  {user.cards.map((card, index) => {
                    return (
                    <Grid item xs={12} sm={6} key={`${card.id || `card-${index}`}-${refreshKey}`}>
                      <Card variant="outlined">
                        <CardContent>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', flex: 1 }}>
                              <CreditCardIcon sx={{ fontSize: 32, color: 'primary.main', mr: 2 }} />
                              <Box>
                                <Typography variant="body1" fontWeight="bold">
                                  {formatCardNumber(card.number)}
                                </Typography>
                                <Typography variant="body2" color="text.secondary">
                                  {card.holder || 'Не указан'}
                                </Typography>
                                <Typography variant="body2" color="text.secondary">
                                  Срок действия: {formatExpirationDate(card.expirationDate)}
                                </Typography>
                              </Box>
                            </Box>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, ml: 2 }}>
                              <IconButton
                                color="primary"
                                onClick={() => handleEditCard(card)}
                                size="small"
                                title="Редактировать карту"
                              >
                                <EditIcon />
                              </IconButton>
                              <IconButton
                                color="error"
                                onClick={() => {
                                  if (card.id) {
                                    handleDeleteCard(card.id);
                                  } else {
                                    setError('Ошибка: карта не имеет идентификатора');
                                  }
                                }}
                                size="small"
                                title="Удалить карту"
                                disabled={!card.id}
                              >
                                <DeleteIcon />
                              </IconButton>
                            </Box>
                          </Box>
                        </CardContent>
                      </Card>
                    </Grid>
                    );
                  })}
                </Grid>
              ) : (
                <Card variant="outlined">
                  <CardContent>
                    <Typography variant="body2" color="text.secondary" align="center">
                      Нет добавленных карт
                    </Typography>
                  </CardContent>
                </Card>
              )}
            </Grid>
          </Grid>
        </Paper>
      </Box>
    </Container>
  );
};

export default UserDetailsPage;


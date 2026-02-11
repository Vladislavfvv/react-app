import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Container,
  Paper,
  TextField,
  Button,
  Typography,
  Box,
  Alert,
  Grid,
  Card,
  CardContent,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';
import {
  Person as PersonIcon,
  CreditCard as CreditCardIcon,
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Logout as LogoutIcon,
  ShoppingBag as ShoppingBagIcon,
  Payment as PaymentIcon,
} from '@mui/icons-material';
import { useAuth } from '../context/AuthContext';
import { userAPI } from '../services/api';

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

const ProfilePage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout, isAuthenticated } = useAuth();
  const [user, setUser] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [cardDialogOpen, setCardDialogOpen] = useState(false);
  const [editingCard, setEditingCard] = useState(null); // null для добавления, объект карты для редактирования
  const [newCard, setNewCard] = useState({
    number: '',
    holder: '',
    expirationDate: '', // Формат MM/YY
  });

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    birthDate: '',
  });

  useEffect(() => {
    if (!isAuthenticated()) {
      navigate('/login');
      return;
    }
    // Извлекаем роль из токена
    const role = getRoleFromToken();
    console.log('Извлеченная роль из токена:', role);
    setUserRole(role);
    loadUserData();
  }, [navigate, isAuthenticated]);

  // Обработка редактирования карты из UserDetailsPage
  useEffect(() => {
    if (location.state?.card) {
      const card = location.state.card;
      
      // Преобразуем дату из yyyy-MM-dd в MM/YY для отображения
      let expirationDateFormatted = '';
      if (card.expirationDate) {
        if (card.expirationDate.includes('-')) {
          const [year, month] = card.expirationDate.split('-');
          expirationDateFormatted = `${month}/${year.slice(-2)}`;
        } else {
          expirationDateFormatted = card.expirationDate;
        }
      }
      
      // Форматируем номер карты с пробелами (1234 5678 9012 3456)
      let cardNumberFormatted = card.number || '';
      if (cardNumberFormatted && !cardNumberFormatted.includes(' ')) {
        // Добавляем пробелы каждые 4 цифры
        cardNumberFormatted = cardNumberFormatted.replace(/(\d{4})(?=\d)/g, '$1 ');
      }
      
      setEditingCard(card);
      setNewCard({
        number: cardNumberFormatted,
        holder: card.holder || '',
        expirationDate: expirationDateFormatted,
      });
      setCardDialogOpen(true);
      
      // Очищаем state, чтобы при следующем монтировании не открывать диалог снова
      navigate(location.pathname, { replace: true });
    }
  }, [location.state, navigate]);

  const loadUserData = async () => {
    try {
      setLoading(true);
      const response = await userAPI.getSelf();
      const userData = response.data;
      setUser(userData);
      setCurrentUser(userData); // Сохраняем текущего пользователя для проверки роли
      setFormData({
        firstName: userData.firstName || '',
        lastName: userData.lastName || '',
        birthDate: userData.birthDate || '',
      });
    } catch (error) {
      if (error.response?.status === 404) {
        // Пользователь еще не создан в user-service
        setUser(null);
        setCurrentUser(null);
      } else {
        setError('Ошибка загрузки данных пользователя');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
    setError('');
    setSuccess('');
  };

  const handleCardChange = (e) => {
    let value = e.target.value;
    if (e.target.name === 'number') {
      // Удаляем все нецифровые символы и пробелы
      const digitsOnly = value.replace(/\D/g, '');
      // Ограничиваем до 16 цифр
      const limitedDigits = digitsOnly.slice(0, 16);
      // Форматируем: разделяем на 4 блока по 4 цифры
      const formatted = limitedDigits.match(/.{1,4}/g)?.join(' ') || limitedDigits;
      value = formatted;
    } else if (e.target.name === 'expirationDate') {
      // Формат MM/YY - только цифры, максимум 5 символов (MM/YY)
      const digitsOnly = value.replace(/\D/g, '');
      if (digitsOnly.length <= 2) {
        value = digitsOnly;
      } else if (digitsOnly.length <= 4) {
        value = `${digitsOnly.slice(0, 2)}/${digitsOnly.slice(2, 4)}`;
      } else {
        value = `${digitsOnly.slice(0, 2)}/${digitsOnly.slice(2, 4)}`;
      }
    }
    setNewCard({
      ...newCard,
      [e.target.name]: value,
    });
  };

  const handleSaveProfile = async () => {
    try {
      setError('');
      setSuccess('');

      if (!formData.firstName || !formData.lastName || !formData.birthDate) {
        setError('Заполните все обязательные поля');
        return;
      }

      if (user) {
        // Обновление существующего пользователя
        await userAPI.updateUser(formData);
      } else {
        // Создание нового пользователя
        await userAPI.createUser(formData);
      }

      setSuccess('Профиль успешно сохранен');
      await loadUserData();
      
      // Если есть карты, переходим на страницу с полными данными
      // Иначе остаемся на странице редактирования
      if (user?.cards && user.cards.length > 0) {
        navigate('/user-details');
      }
    } catch (error) {
      setError(error.response?.data?.message || 'Ошибка сохранения профиля');
    }
  };

  const handleAddCard = async () => {
    try {
      setError('');
      setSuccess('');

      if (!newCard.number || !newCard.holder || !newCard.expirationDate) {
        setError('Заполните все поля карты');
        return;
      }

      // Удаляем пробелы из номера карты для проверки и отправки
      const cardNumberDigits = newCard.number.replace(/\s/g, '');
      
      if (cardNumberDigits.length !== 16) {
        setError('Номер карты должен содержать 16 цифр');
        return;
      }

      // Валидация срока действия (MM/YY)
      const expirationDigits = newCard.expirationDate.replace(/\D/g, '');
      if (expirationDigits.length !== 4) {
        setError('Срок действия должен быть в формате MM/YY (например, 12/25)');
        return;
      }
      const monthInt = parseInt(expirationDigits.slice(0, 2), 10);
      if (monthInt < 1 || monthInt > 12) {
        setError('Месяц должен быть от 01 до 12');
        return;
      }

      // Формируем holder из имени и фамилии, если не указан
      const cardHolder = newCard.holder || `${formData.firstName} ${formData.lastName}`.trim();

      // Преобразуем expirationDate из MM/YY в yyyy-MM-dd (формат, который ожидает backend)
      const month = expirationDigits.slice(0, 2);
      const year = '20' + expirationDigits.slice(2, 4); // MM/YY -> 20YY
      const expirationDateFormatted = `${year}-${month}-01`; // yyyy-MM-dd (день всегда 01)

      const cardData = {
        number: cardNumberDigits, // Отправляем без пробелов
        holder: cardHolder,
        expirationDate: expirationDateFormatted, // Формат yyyy-MM-dd для backend
      };

      // Получаем текущего пользователя
      let currentUser;
      try {
        const response = await userAPI.getSelf();
        currentUser = response.data;
      } catch (err) {
        // Если пользователь еще не создан, создаем его сначала
        if (!formData.firstName || !formData.lastName || !formData.birthDate) {
          setError('Сначала заполните и сохраните личные данные');
          return;
        }
        await userAPI.createUser(formData);
        const response = await userAPI.getSelf();
        currentUser = response.data;
      }

      // Нормализуем существующие карты: убираем лишние поля и проверяем формат даты
      const existingCards = (currentUser.cards || []).map(card => {
        // Если дата в формате объекта Date, преобразуем в строку yyyy-MM-dd
        let expirationDate = card.expirationDate;
        if (expirationDate instanceof Date) {
          const year = expirationDate.getFullYear();
          const month = String(expirationDate.getMonth() + 1).padStart(2, '0');
          const day = String(expirationDate.getDate()).padStart(2, '0');
          expirationDate = `${year}-${month}-${day}`;
        } else if (typeof expirationDate === 'string' && !expirationDate.match(/^\d{4}-\d{2}-\d{2}$/)) {
          // Если дата в неправильном формате, пытаемся преобразовать
          const dateObj = new Date(expirationDate);
          if (!isNaN(dateObj.getTime())) {
            const year = dateObj.getFullYear();
            const month = String(dateObj.getMonth() + 1).padStart(2, '0');
            const day = String(dateObj.getDate()).padStart(2, '0');
            expirationDate = `${year}-${month}-${day}`;
          }
        }
        
        // Возвращаем только необходимые поля для существующих карт
        // userId не отправляем - backend заполнит его автоматически из токена
        const normalizedCard = {
          number: card.number,
          holder: card.holder,
          expirationDate: expirationDate,
        };
        
        // Включаем id только если он есть (для обновления существующих карт)
        if (card.id) {
          normalizedCard.id = card.id;
        }
        
        return normalizedCard;
      });
      
      // Если редактируем карту, заменяем её, иначе добавляем новую
      if (editingCard && editingCard.id) {
        const cardIndex = existingCards.findIndex(c => {
          const cardIdNum = typeof c.id === 'string' ? parseInt(c.id) : c.id;
          const editingIdNum = typeof editingCard.id === 'string' ? parseInt(editingCard.id) : editingCard.id;
          return cardIdNum === editingIdNum;
        });
        
        if (cardIndex !== -1) {
          // Обновляем существующую карту
          existingCards[cardIndex] = { ...cardData, id: editingCard.id };
        } else {
          // Если карта не найдена, добавляем как новую
          existingCards.push(cardData);
        }
      } else {
        // Добавляем новую карту
        existingCards.push(cardData);
      }

      // Проверяем, что все карты имеют валидные данные
      const invalidCards = existingCards.filter(card => 
        !card.number || !card.holder || !card.expirationDate ||
        !card.expirationDate.match(/^\d{4}-\d{2}-\d{2}$/)
      );
      
      if (invalidCards.length > 0) {
        setError('Ошибка: некорректные данные карт');
        return;
      }
      
      const updateResponse = await userAPI.updateUser({ cards: existingCards });
      
      // Обновляем локальное состояние пользователя с данными с сервера
      if (updateResponse?.data) {
        setUser(updateResponse.data);
      }

      setSuccess(editingCard ? 'Карта успешно обновлена' : 'Карта успешно добавлена');
      handleCloseCardDialog();
      
      // Перезагружаем данные для получения актуальных id карт
      await loadUserData();
      
      // Переходим на страницу с полными данными
      navigate('/user-details');
    } catch (error) {
      setError(error.response?.data?.message || 'Ошибка добавления карты');
    }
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
      setSuccess('');
      
      let currentUser;
      if (user) {
        currentUser = user;
      } else {
        const response = await userAPI.getSelf();
        currentUser = response.data;
      }
      
      // Нормализуем существующие карты перед отправкой
      const existingCards = (currentUser.cards || [])
        .filter((card) => {
          // Сравниваем id как числа, если возможно
          const cardIdNum = typeof card.id === 'string' ? parseInt(card.id) : card.id;
          const targetIdNum = typeof cardId === 'string' ? parseInt(cardId) : cardId;
          return cardIdNum !== targetIdNum;
        }) // Удаляем карту с указанным id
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
      
      // Принудительно обновляем состояние пользователя сразу после удаления
      // Это гарантирует, что UI обновится до перезагрузки данных
      if (user) {
        const updatedUser = {
          ...user,
          cards: existingCards
        };
        setUser(updatedUser);
      }
      
      setSuccess('Карта успешно удалена');
      
      // Перезагружаем данные с сервера для получения актуального состояния
      await loadUserData();
      
      // Принудительно обновляем состояние еще раз после загрузки
      // Это гарантирует, что UI обновится с актуальными данными
      const finalResponse = await userAPI.getSelf();
      const finalUserData = finalResponse.data;
      setUser(finalUserData);
    } catch (error) {
      setError(error.response?.data?.message || 'Ошибка удаления карты');
    }
  };

  const handleEditCard = (card) => {
    // Преобразуем дату из yyyy-MM-dd в MM/YY для отображения
    let expirationDateFormatted = '';
    if (card.expirationDate) {
      if (card.expirationDate.includes('-')) {
        const [year, month] = card.expirationDate.split('-');
        expirationDateFormatted = `${month}/${year.slice(-2)}`;
      } else {
        expirationDateFormatted = card.expirationDate;
      }
    }
    
    // Форматируем номер карты с пробелами (1234 5678 9012 3456)
    let cardNumberFormatted = card.number || '';
    if (cardNumberFormatted && !cardNumberFormatted.includes(' ')) {
      // Добавляем пробелы каждые 4 цифры
      cardNumberFormatted = cardNumberFormatted.replace(/(\d{4})(?=\d)/g, '$1 ');
    }
    
    const cardData = {
      number: cardNumberFormatted,
      holder: card.holder || '',
      expirationDate: expirationDateFormatted,
    };
    
    setEditingCard(card);
    setNewCard(cardData);
    setCardDialogOpen(true);
  };

  const handleCloseCardDialog = () => {
    setCardDialogOpen(false);
    setEditingCard(null);
    setNewCard({
      number: '',
      holder: '',
      expirationDate: '',
    });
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
    <Container maxWidth="md">
      <Box sx={{ marginTop: 4, marginBottom: 4 }}>
        <Paper elevation={3} sx={{ padding: 4 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              <PersonIcon sx={{ fontSize: 40, color: 'primary.main', mr: 2 }} />
              <Typography variant="h4">Профиль пользователя</Typography>
            </Box>
            <Box sx={{ display: 'flex', gap: 2 }}>
              {/* Кнопка "Мои заказы" только для обычных пользователей (не админов) */}
              {(() => {
                const isAdmin = userRole && (userRole === 'ROLE_ADMIN' || userRole === 'ADMIN');
                return !isAdmin ? (
                  <Button
                    variant="contained"
                    startIcon={<ShoppingBagIcon />}
                    onClick={() => navigate('/orders')}
                  >
                    Мои заказы
                  </Button>
                ) : null;
              })()}
              <Button
                variant="contained"
                startIcon={<PaymentIcon />}
                onClick={() => navigate('/payments')}
              >
                Платежи
              </Button>
              {/* Кнопки для администратора */}
              {(() => {
                const isAdmin = userRole && (userRole === 'ROLE_ADMIN' || userRole === 'ADMIN');
                console.log('userRole:', userRole, 'isAdmin:', isAdmin);
                return isAdmin ? (
                  <>
                    <Button
                      variant="contained"
                      color="secondary"
                      startIcon={<ShoppingBagIcon />}
                      onClick={() => navigate('/orders')}
                    >
                      Все заказы
                    </Button>
                    <Button
                      variant="contained"
                      color="secondary"
                      onClick={() => navigate('/items')}
                    >
                      Все товары
                    </Button>
                    <Button
                      variant="contained"
                      color="secondary"
                      startIcon={<PersonIcon />}
                      onClick={() => navigate('/users')}
                    >
                      Пользователи
                    </Button>
                  </>
                ) : null;
              })()}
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

          <Grid container spacing={3}>
            <Grid item xs={12}>
              <Typography variant="h6" gutterBottom>
                Личные данные
              </Typography>
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                required
                fullWidth
                name="firstName"
                label="Имя"
                value={formData.firstName}
                onChange={handleChange}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                required
                fullWidth
                name="lastName"
                label="Фамилия"
                value={formData.lastName}
                onChange={handleChange}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                required
                fullWidth
                name="birthDate"
                label="Дата рождения"
                type="date"
                InputLabelProps={{
                  shrink: true,
                }}
                inputProps={{
                  max: new Date().toISOString().split('T')[0], // Нельзя выбрать будущую дату
                }}
                value={formData.birthDate}
                onChange={handleChange}
              />
            </Grid>
            {user && (
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  disabled
                  label="Email"
                  value={user.email || ''}
                />
              </Grid>
            )}
            <Grid item xs={12}>
              <Box sx={{ display: 'flex', gap: 2, mt: 1 }}>
                <Button
                  variant="contained"
                  onClick={handleSaveProfile}
                >
                  Сохранить профиль
                </Button>
              </Box>
            </Grid>

            <Grid item xs={12}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 3 }}>
                <Typography variant="h6">Банковские карты</Typography>
                <Button
                  variant="outlined"
                  startIcon={<AddIcon />}
                  onClick={() => setCardDialogOpen(true)}
                >
                  Добавить карту
                </Button>
              </Box>
            </Grid>

            {user?.cards && user.cards.length > 0 ? (
              user.cards.map((card, index) => (
                <Grid item xs={12} sm={6} key={card.id || `card-${index}`}>
                  <Card>
                    <CardContent>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                        <Box>
                          <CreditCardIcon sx={{ fontSize: 32, color: 'primary.main', mb: 1 }} />
                          <Typography variant="body1" fontWeight="bold">
                            {card.number ? 
                              `**** **** **** ${card.number.slice(-4)}` : 
                              '**** **** **** ****'
                            }
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            {card.holder}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            Срок действия: {card.expirationDate}
                          </Typography>
                        </Box>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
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
              ))
            ) : (
              <Grid item xs={12}>
                <Typography variant="body2" color="text.secondary">
                  Нет добавленных карт
                </Typography>
              </Grid>
            )}
          </Grid>
        </Paper>
      </Box>

      {/* Диалог добавления/редактирования карты */}
      <Dialog open={cardDialogOpen} onClose={handleCloseCardDialog} maxWidth="sm" fullWidth>
        <DialogTitle>{editingCard ? 'Редактировать банковскую карту' : 'Добавить банковскую карту'}</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 2 }}>
            <TextField
              fullWidth
              required
              label="Номер карты"
              name="number"
              value={newCard.number}
              onChange={handleCardChange}
              inputProps={{ maxLength: 19 }} // 16 цифр + 3 пробела
              placeholder="1234 5678 9012 3456"
              helperText="16 цифр (формат: 1234 5678 9012 3456)"
              sx={{ mb: 2 }}
            />
            <TextField
              fullWidth
              required
              label="Имя держателя"
              name="holder"
              value={newCard.holder}
              onChange={handleCardChange}
              sx={{ mb: 2 }}
            />
            <TextField
              fullWidth
              required
              label="Срок действия"
              name="expirationDate"
              placeholder="MM/YY"
              inputProps={{
                maxLength: 5,
              }}
              helperText="Формат: MM/YY (например, 12/25)"
              value={newCard.expirationDate}
              onChange={handleCardChange}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseCardDialog}>Отмена</Button>
          <Button onClick={handleAddCard} variant="contained">
            {editingCard ? 'Сохранить' : 'Добавить'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default ProfilePage;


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
  Person as PersonIcon,
  ArrowBack as ArrowBackIcon,
} from '@mui/icons-material';
import { useAuth } from '../context/AuthContext';
import { userAPI } from '../services/api';

const UsersPage = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isAuthenticated()) {
      navigate('/login');
      return;
    }
    loadUsers();
  }, [navigate, isAuthenticated]);

  const loadUsers = async (page = 0, size = 100) => {
    try {
      setLoading(true);
      setError('');
      const response = await userAPI.getAllUsers(page, size);
      // Обрабатываем пагинированный ответ
      // PagedUserResponse содержит: content (массив пользователей), totalElements, totalPages и т.д.
      const usersData = response.data?.content || response.data || [];
      setUsers(Array.isArray(usersData) ? usersData : [usersData]);
    } catch (error) {
      console.error('Ошибка загрузки пользователей:', error);
      setError('Ошибка загрузки пользователей. Убедитесь, что у вас есть права администратора.');
    } finally {
      setLoading(false);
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
              <PersonIcon sx={{ fontSize: 40, color: 'primary.main', mr: 2 }} />
              <Typography variant="h4">Пользователи</Typography>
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

          {users.length === 0 ? (
            <Typography variant="body1" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
              Пользователи не найдены
            </Typography>
          ) : (
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell><strong>ID</strong></TableCell>
                    <TableCell><strong>Email</strong></TableCell>
                    <TableCell><strong>Имя</strong></TableCell>
                    <TableCell><strong>Фамилия</strong></TableCell>
                    <TableCell><strong>Дата рождения</strong></TableCell>
                    <TableCell><strong>Роль</strong></TableCell>
                    <TableCell><strong>Карт</strong></TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {users.map((user) => (
                    <TableRow key={user.id || user.email}>
                      <TableCell>{user.id || '-'}</TableCell>
                      <TableCell>{user.email || '-'}</TableCell>
                      <TableCell>{user.firstName || '-'}</TableCell>
                      <TableCell>{user.lastName || '-'}</TableCell>
                      <TableCell>{user.birthDate || '-'}</TableCell>
                      <TableCell>
                        {user.role ? (
                          <Chip 
                            label={user.role === 'ROLE_ADMIN' || user.role === 'ADMIN' ? 'Администратор' : 'Пользователь'} 
                            color={user.role === 'ROLE_ADMIN' || user.role === 'ADMIN' ? 'primary' : 'default'}
                            size="small"
                          />
                        ) : '-'}
                      </TableCell>
                      <TableCell>{user.cards ? user.cards.length : 0}</TableCell>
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

export default UsersPage;

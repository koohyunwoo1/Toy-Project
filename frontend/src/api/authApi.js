
import http from './http';

export const authApi = {
  signup: (data) => http.post('/auth/signup', data),
  login: (data) => http.post('/auth/login', data),
  logout: () => http.post('/auth/logout'),
  me: () => http.get('/auth/me'),
  withdraw: () => http.delete('/auth/me'),
  providers: () => http.get('/auth/providers'),
};

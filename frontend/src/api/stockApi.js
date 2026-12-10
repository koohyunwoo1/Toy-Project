import http from './http';

export const stockApi = {
  search: (q) => http.get('/stocks/search', { params: { q } }),
  detail: (code) => http.get(`/stocks/${code}`),
  feed: (code, params) => http.get(`/stocks/${code}/feed`, { params }),
  refresh: (code) => http.post(`/stocks/${code}/refresh`),
};

export const watchlistApi = {
  list: () => http.get('/watchlist'),
  add: (stockCode) => http.post('/watchlist', { stockCode }),
  remove: (code) => http.delete(`/watchlist/${code}`),
  feed: (params) => http.get('/watchlist/feed', { params }),
};

export const calendarApi = {
  month: (month) => http.get('/calendar', { params: { month } }),
  upcoming: () => http.get('/calendar/upcoming'),
};

export const chartApi = {
  candles: (code, range) => http.get(`/stocks/${code}/chart`, { params: { range } }),
  quote: (code) => http.get(`/stocks/${code}/quote`),
};

export const communityApi = {
  list: (params) => http.get('/community/posts', { params }),
  detail: (id) => http.get(`/community/posts/${id}`),
  create: (data) => http.post('/community/posts', data),
  update: (id, data) => http.put(`/community/posts/${id}`, data),
  remove: (id) => http.delete(`/community/posts/${id}`),
  like: (id) => http.post(`/community/posts/${id}/like`),
  addComment: (id, content) => http.post(`/community/posts/${id}/comments`, { content }),
  removeComment: (commentId) => http.delete(`/community/comments/${commentId}`),
};

export const publicApi = {
  overview: () => http.get('/public/overview'),
  market: () => http.get('/public/market'),
  sectors: () => http.get('/public/sectors'),
  sectorHistory: (market, name) => http.get(`/public/sectors/${market}/history`, { params: { name } }),
};

export const feedApi = {
  detail: (id) => http.get(`/feed/${id}`),
  document: (id) => http.get(`/feed/${id}/document`),
  addComment: (id, content) => http.post(`/feed/${id}/comments`, { content }),
  removeComment: (commentId) => http.delete(`/feed/comments/${commentId}`),
};

// 방문자 수: 하루 한 번 방문 신호 / 관리자 통계
export const adminApi = {
  recordVisit: () => http.post('/visits'),
  visitStats: () => http.get('/visits/stats'),
};

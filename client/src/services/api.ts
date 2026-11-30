import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

export const api = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json'
  }
});

let memoryToken: string | null = null;

export const setAuthToken = (token: string | null) => {
  memoryToken = token;
  if (token) {
    sessionStorage.setItem('arogyavaani_jwt', token);
  } else {
    sessionStorage.removeItem('arogyavaani_jwt');
  }
};

export const getAuthToken = (): string | null => {
  if (memoryToken) return memoryToken;
  return sessionStorage.getItem('arogyavaani_jwt');
};

api.interceptors.request.use((config) => {
  const token = getAuthToken();
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

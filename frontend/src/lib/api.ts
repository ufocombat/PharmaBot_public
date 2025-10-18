// src/lib/api.ts
import axios from 'axios';
import { API_BASE_URL, API_VERSION } from './constants';

const api = axios.create({
  baseURL: `${API_BASE_URL}${API_VERSION}`,
  headers: {
    'Content-Type': 'application/json',
  },
});

export default api;

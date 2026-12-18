import axios from "axios";
import { useAuthStore } from "../stores/authStore.js";

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
    headers: {
        "Content-Type": "application/json"
    }
});

export const getApiErrorMessage = (error, fallback) => {
    const response = error?.response?.data;
    const validationErrors = Array.isArray(response?.errors)
        ? response.errors
            .map(({ field, message }) => `${field}: ${message}`)
            .join(" ")
        : "";

    return validationErrors || response?.message || fallback;
};

api.interceptors.request.use((config) => {
    const token = useAuthStore.getState().token;
    if (token) {
        config.headers = config.headers ?? {};
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            useAuthStore.getState().logout();
            if (
                typeof window !== "undefined" &&
                window.location.pathname !== "/login"
            ) {
                window.location.replace("/login");
            }
        }
        return Promise.reject(error);
    }
);

export default api;

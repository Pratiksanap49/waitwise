import api from "./api.js";

export const getMyBusiness = async () => {
    const { data } = await api.get("/businesses/mine");
    return data.business;
};

export const createBusiness = async (business) => {
    const { data } = await api.post("/businesses", business);
    return data.business;
};

export const listBusinessServices = async (businessId) => {
    const { data } = await api.get(`/businesses/${businessId}/services`);
    return data.services;
};

export const createService = async (businessId, service) => {
    const { data } = await api.post(`/businesses/${businessId}/services`, service);
    return data.service;
};

export const updateService = async (serviceId, service) => {
    const { data } = await api.patch(`/services/${serviceId}`, service);
    return data.service;
};

export const deactivateService = async (serviceId) => {
    const { data } = await api.delete(`/services/${serviceId}`);
    return data.service;
};

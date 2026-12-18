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

export const listBusinessQueues = async (businessId) => {
    const { data } = await api.get(`/businesses/${businessId}/queues`);
    return data.queues;
};

export const openServiceQueue = async (businessId, serviceId) => {
    const { data } = await api.post(`/businesses/${businessId}/services/${serviceId}/queue`);
    return data.queue;
};

export const updateQueueStatus = async (queueId, status) => {
    const { data } = await api.patch(`/queues/${queueId}/status`, { status });
    return data.queue;
};

export const listQueueEntries = async (queueId) => {
    const { data } = await api.get(`/queues/${queueId}/entries`);
    return data.entries;
};

export const callNextCustomer = async (queueId) => {
    const { data } = await api.post(`/queues/${queueId}/next`);
    return data.entry;
};

export const completeQueueEntry = async (entryId) => {
    const { data } = await api.patch(`/queue-entries/${entryId}/complete`);
    return data.entry;
};

export const skipQueueEntry = async (entryId) => {
    const { data } = await api.patch(`/queue-entries/${entryId}/skip`);
    return data.entry;
};

import api from "./api.js";

const trackingCodeStorageKey = "waitwise-tracking-code";

export const listActiveBusinesses = async () => {
    const { data } = await api.get("/businesses");
    return data.businesses;
};

export const getBusinessDetails = async (businessId) => {
    const { data } = await api.get(`/businesses/${businessId}`);
    return data.business;
};

export const listActiveBusinessServices = async (businessId) => {
    const { data } = await api.get(`/businesses/${businessId}/services`);
    return data.services;
};

export const getServiceQueue = async (businessId, serviceId) => {
    const { data } = await api.get(
        `/businesses/${businessId}/services/${serviceId}/queue`
    );
    return data.queue;
};

export const joinCustomerQueue = async (queueId, customer) => {
    const { data } = await api.post(`/queues/${queueId}/join`, customer);
    return data.entry;
};

export const getQueueTracking = async (trackingCode) => {
    const { data } = await api.get(
        `/queue-entries/track/${encodeURIComponent(trackingCode)}`
    );
    return data.tracking;
};

export const saveTrackingCode = (trackingCode) => {
    window.localStorage.setItem(trackingCodeStorageKey, trackingCode);
};

export const getSavedTrackingCode = () => (
    window.localStorage.getItem(trackingCodeStorageKey)
);

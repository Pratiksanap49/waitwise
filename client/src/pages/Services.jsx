import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    createService,
    deactivateService,
    getMyBusiness,
    listBusinessServices,
    updateService
} from "../services/businessApi.js";
import { getApiErrorMessage } from "../services/api.js";

const emptyForm = {
    name: "",
    description: "",
    averageServiceMinutes: ""
};

function Services() {
    const [business, setBusiness] = useState(null);
    const [services, setServices] = useState([]);
    const [form, setForm] = useState(emptyForm);
    const [editingId, setEditingId] = useState(null);
    const [deactivatingId, setDeactivatingId] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [pageError, setPageError] = useState("");
    const [formError, setFormError] = useState("");
    const [notice, setNotice] = useState("");

    const loadServices = useCallback(async () => {
        setIsLoading(true);
        setPageError("");
        try {
            const ownedBusiness = await getMyBusiness();
            setBusiness(ownedBusiness);
            setServices(ownedBusiness ? await listBusinessServices(ownedBusiness.id) : []);
        } catch (error) {
            setPageError(getApiErrorMessage(error, "Unable to load your services."));
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        loadServices();
    }, [loadServices]);

    const resetForm = () => {
        setForm(emptyForm);
        setEditingId(null);
    };

    const handleChange = (event) => {
        const { name, value } = event.target;
        setForm((current) => ({ ...current, [name]: value }));
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setFormError("");
        setNotice("");

        const duration = Number(form.averageServiceMinutes);
        if (!form.name.trim() || !Number.isFinite(duration) || duration <= 0) {
            setFormError("Enter a service name and a positive service time.");
            return;
        }

        setIsSaving(true);
        try {
            const payload = {
                name: form.name.trim(),
                description: form.description.trim(),
                averageServiceMinutes: duration
            };
            const savedService = editingId
                ? await updateService(editingId, payload)
                : await createService(business.id, payload);

            setServices((current) => editingId
                ? current.map((service) => service.id === editingId ? savedService : service)
                : [...current, savedService]);
            setNotice(editingId ? "Service updated." : "Service added.");
            resetForm();
        } catch (error) {
            setFormError(getApiErrorMessage(error, "Unable to save this service."));
        } finally {
            setIsSaving(false);
        }
    };

    const handleEdit = (service) => {
        setForm({
            name: service.name,
            description: service.description || "",
            averageServiceMinutes: String(service.averageServiceMinutes)
        });
        setEditingId(service.id);
        setFormError("");
        setNotice("");
    };

    const handleDeactivate = async (serviceId) => {
        setPageError("");
        setNotice("");
        setDeactivatingId(serviceId);
        try {
            await deactivateService(serviceId);
            setServices((current) => current.filter((service) => service.id !== serviceId));
            if (editingId === serviceId) resetForm();
            setNotice("Service deactivated.");
        } catch (error) {
            setPageError(getApiErrorMessage(error, "Unable to deactivate this service."));
        } finally {
            setDeactivatingId(null);
        }
    };

    if (isLoading) {
        return (
            <section aria-live="polite" className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
                <p className="text-slate-600">Loading services...</p>
            </section>
        );
    }

    if (pageError && !business) {
        return (
            <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
                <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                    {pageError}
                </p>
                <button
                    className="mt-5 rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700"
                    onClick={loadServices}
                    type="button"
                >
                    Try again
                </button>
            </section>
        );
    }

    if (!business) {
        return (
            <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
                <h1 className="text-2xl font-bold text-slate-950">Set up your business first</h1>
                <p className="mt-2 text-slate-600">Create a business before adding its services.</p>
                <Link className="mt-5 inline-block font-semibold text-indigo-700 hover:text-indigo-900" to="/dashboard">
                    Go to dashboard
                </Link>
            </section>
        );
    }

    return (
        <section className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <Link className="text-sm font-semibold text-indigo-700 hover:text-indigo-900" to="/dashboard">
                        Back to dashboard
                    </Link>
                    <h1 className="mt-3 text-3xl font-bold text-slate-950">Services</h1>
                    <p className="mt-2 text-slate-600">{business.name}</p>
                </div>
            </div>

            {pageError && (
                <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                    {pageError}
                </p>
            )}
            {notice && (
                <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">
                    {notice}
                </p>
            )}

            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.8fr)]">
                <div className="space-y-4">
                    <h2 className="text-lg font-semibold text-slate-900">Active services</h2>
                    {services.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-7 text-slate-600">
                            No active services yet. Add one using the form.
                        </div>
                    ) : (
                        services.map((service) => (
                            <article
                                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                                key={service.id}
                            >
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <h3 className="text-lg font-semibold text-slate-950">{service.name}</h3>
                                        <p className="mt-1 text-sm font-medium text-indigo-700">
                                            About {service.averageServiceMinutes} minutes
                                        </p>
                                    </div>
                                    <div className="flex gap-2">
                                        <button
                                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                                            onClick={() => handleEdit(service)}
                                            type="button"
                                        >
                                            Edit
                                        </button>
                                        <button
                                            className="rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                                            disabled={deactivatingId !== null}
                                            onClick={() => handleDeactivate(service.id)}
                                            type="button"
                                        >
                                            {deactivatingId === service.id ? "Deactivating..." : "Deactivate"}
                                        </button>
                                    </div>
                                </div>
                                {service.description && (
                                    <p className="mt-3 text-sm leading-6 text-slate-600">{service.description}</p>
                                )}
                            </article>
                        ))
                    )}
                </div>

                <form
                    className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                    onSubmit={handleSubmit}
                >
                    <h2 className="text-lg font-semibold text-slate-950">
                        {editingId ? "Edit service" : "Add a service"}
                    </h2>
                    {formError && (
                        <p className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                            {formError}
                        </p>
                    )}
                    <div className="mt-5 space-y-4">
                        <div>
                            <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="service-name">
                                Name
                            </label>
                            <input
                                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                                id="service-name"
                                name="name"
                                onChange={handleChange}
                                required
                                value={form.name}
                            />
                        </div>
                        <div>
                            <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="service-description">
                                Description
                            </label>
                            <textarea
                                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                                id="service-description"
                                name="description"
                                onChange={handleChange}
                                rows={3}
                                value={form.description}
                            />
                        </div>
                        <div>
                            <label
                                className="mb-2 block text-sm font-medium text-slate-700"
                                htmlFor="service-duration"
                            >
                                Average service time (minutes)
                            </label>
                            <input
                                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                                id="service-duration"
                                min="0.01"
                                name="averageServiceMinutes"
                                onChange={handleChange}
                                required
                                step="any"
                                type="number"
                                value={form.averageServiceMinutes}
                            />
                        </div>
                        <div className="flex flex-wrap gap-3">
                            <button
                                className="rounded-lg bg-indigo-600 px-4 py-2.5 font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                                disabled={isSaving}
                                type="submit"
                            >
                                {isSaving ? "Saving..." : editingId ? "Save changes" : "Add service"}
                            </button>
                            {editingId && (
                                <button
                                    className="rounded-lg border border-slate-300 px-4 py-2.5 font-semibold text-slate-700 hover:bg-slate-100"
                                    onClick={resetForm}
                                    type="button"
                                >
                                    Cancel
                                </button>
                            )}
                        </div>
                    </div>
                </form>
            </div>
        </section>
    );
}

export default Services;

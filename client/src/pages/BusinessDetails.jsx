import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getApiErrorMessage } from "../services/api.js";
import {
    getBusinessDetails,
    getServiceQueue,
    joinCustomerQueue,
    listActiveBusinessServices,
    saveTrackingCode
} from "../services/customerApi.js";

const queueStatusClasses = {
    open: "bg-emerald-100 text-emerald-800",
    paused: "bg-amber-100 text-amber-800",
    closed: "bg-slate-200 text-slate-700"
};

function BusinessDetails() {
    const { id } = useParams();
    const [business, setBusiness] = useState(null);
    const [services, setServices] = useState([]);
    const [queuesByService, setQueuesByService] = useState({});
    const [queueLookupErrors, setQueueLookupErrors] = useState([]);
    const [selectedServiceId, setSelectedServiceId] = useState(null);
    const [customerName, setCustomerName] = useState("");
    const [customerPhone, setCustomerPhone] = useState("");
    const [joinResult, setJoinResult] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isJoining, setIsJoining] = useState(false);
    const [loadError, setLoadError] = useState("");
    const [joinError, setJoinError] = useState("");
    const [trackingSaveWarning, setTrackingSaveWarning] = useState("");

    const loadBusiness = useCallback(async () => {
        setIsLoading(true);
        setLoadError("");
        setQueueLookupErrors([]);
        try {
            const businessDetails = await getBusinessDetails(id);
            setBusiness(businessDetails);
            const activeServices = await listActiveBusinessServices(id);
            setServices(activeServices);

            const queueResults = await Promise.all(activeServices.map(async (service) => {
                try {
                    const queue = await getServiceQueue(id, service.id);
                    return { serviceId: service.id, queue };
                } catch (error) {
                    return {
                        serviceId: service.id,
                        message: getApiErrorMessage(error, "Unable to load queue status.")
                    };
                }
            }));
            setQueuesByService(Object.fromEntries(
                queueResults
                    .filter((result) => !result.message)
                    .map(({ serviceId, queue }) => [serviceId, queue])
            ));
            setQueueLookupErrors(
                queueResults
                    .filter((result) => result.message)
                    .map(({ serviceId, message }) => ({ serviceId, message }))
            );
        } catch (error) {
            setLoadError(getApiErrorMessage(error, "Unable to load this business."));
        } finally {
            setIsLoading(false);
        }
    }, [id]);

    useEffect(() => {
        loadBusiness();
    }, [loadBusiness]);

    const handleSelectService = (serviceId) => {
        setSelectedServiceId((current) => current === serviceId ? null : serviceId);
        setCustomerName("");
        setCustomerPhone("");
        setJoinResult(null);
        setJoinError("");
        setTrackingSaveWarning("");
    };

    const handleJoinQueue = async (event, queueId) => {
        event.preventDefault();
        setJoinError("");
        setTrackingSaveWarning("");
        setJoinResult(null);

        const name = customerName.trim();
        const phone = customerPhone.trim();
        if (!name || name.length > 100) {
            setJoinError("Enter a name between 1 and 100 characters.");
            return;
        }
        if (phone.length < 3 || phone.length > 32) {
            setJoinError("Enter a phone number between 3 and 32 characters.");
            return;
        }

        setIsJoining(true);
        try {
            const result = await joinCustomerQueue(queueId, {
                customerName: name,
                customerPhone: phone
            });
            setJoinResult(result);
            try {
                saveTrackingCode(result.trackingCode);
            } catch {
                setTrackingSaveWarning(
                    "Your place is confirmed, but this browser could not save the tracking code. Please keep a copy."
                );
            }
        } catch (error) {
            setJoinError(getApiErrorMessage(error, "Unable to join this queue."));
        } finally {
            setIsJoining(false);
        }
    };

    if (isLoading) {
        return (
            <section aria-live="polite" className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
                <p className="text-slate-600">Loading business details...</p>
            </section>
        );
    }

    if (loadError || !business) {
        return (
            <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
                <Link className="text-sm font-semibold text-indigo-700 hover:text-indigo-900" to="/">
                    Back to businesses
                </Link>
                <p className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                    {loadError || "Business not found."}
                </p>
                <button
                    className="mt-5 rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700"
                    onClick={loadBusiness}
                    type="button"
                >
                    Try again
                </button>
            </section>
        );
    }

    return (
        <section className="space-y-6">
            <Link className="text-sm font-semibold text-indigo-700 hover:text-indigo-900" to="/">
                Back to businesses
            </Link>

            <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                <p className="text-sm font-semibold text-indigo-700">{business.category}</p>
                <h1 className="mt-2 text-3xl font-bold text-slate-950">{business.name}</h1>
                <p className="mt-4 leading-7 text-slate-600">
                    {business.description || "No description provided."}
                </p>
                <p className="mt-4 text-sm text-slate-500">
                    {business.address || "Address not provided"}
                </p>
            </article>

            {queueLookupErrors.length > 0 && (
                <div className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900" role="alert">
                    <p>Some queue statuses could not be loaded. Joining those queues is temporarily unavailable.</p>
                    <ul className="mt-2 list-inside list-disc">
                        {queueLookupErrors.map((error) => (
                            <li key={error.serviceId}>{error.message}</li>
                        ))}
                    </ul>
                    <button
                        className="mt-2 font-semibold underline"
                        onClick={loadBusiness}
                        type="button"
                    >
                        Retry
                    </button>
                </div>
            )}

            <div>
                <h2 className="text-2xl font-bold text-slate-950">Services</h2>
                {services.length === 0 ? (
                    <p className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white p-6 text-slate-600">
                        This business has no active services right now.
                    </p>
                ) : (
                    <div className="mt-4 space-y-4">
                        {services.map((service) => {
                            const queue = queuesByService[service.id];
                            const hasQueueLookupError = queueLookupErrors.some(
                                (error) => error.serviceId === service.id
                            );
                            const isSelected = selectedServiceId === service.id;

                            return (
                                <article
                                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                                    key={service.id}
                                >
                                    <div className="flex flex-wrap items-start justify-between gap-4">
                                        <div>
                                            <h3 className="text-lg font-semibold text-slate-950">{service.name}</h3>
                                            <p className="mt-1 text-sm text-slate-600">
                                                About {service.averageServiceMinutes} minutes
                                            </p>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-3">
                                            {hasQueueLookupError ? (
                                                <span className="text-sm text-amber-800">Status unavailable</span>
                                            ) : queue ? (
                                                <span
                                                    className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                                                        queueStatusClasses[queue.status] ?? "bg-slate-100 text-slate-700"
                                                    }`}
                                                >
                                                    Queue {queue.status}
                                                </span>
                                            ) : (
                                                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                                                    No queue today
                                                </span>
                                            )}
                                            <button
                                                className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                                                disabled={
                                                    isJoining ||
                                                    !queue ||
                                                    queue.status !== "open" ||
                                                    hasQueueLookupError
                                                }
                                                onClick={() => handleSelectService(service.id)}
                                                type="button"
                                            >
                                                {isSelected ? "Close form" : "Join queue"}
                                            </button>
                                        </div>
                                    </div>

                                    {isSelected && queue?.status === "open" && (
                                        <form
                                            className="mt-5 border-t border-slate-200 pt-5"
                                            onSubmit={(event) => handleJoinQueue(event, queue.id)}
                                        >
                                            {joinError && (
                                                <p className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                                                    {joinError}
                                                </p>
                                            )}
                                            {joinResult ? (
                                                <div className="rounded-xl bg-emerald-50 p-5 text-emerald-950" role="status">
                                                    <h4 className="text-lg font-semibold">You joined the queue</h4>
                                                    <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                                                        <div>
                                                            <dt className="text-sm text-emerald-800">Your token</dt>
                                                            <dd className="mt-1 text-2xl font-bold">
                                                                {joinResult.tokenNumber}
                                                            </dd>
                                                        </div>
                                                        <div>
                                                            <dt className="text-sm text-emerald-800">Initial position</dt>
                                                            <dd className="mt-1 text-2xl font-bold">
                                                                {joinResult.position}
                                                            </dd>
                                                        </div>
                                                        <div className="sm:col-span-2">
                                                            <dt className="text-sm text-emerald-800">Tracking code</dt>
                                                            <dd className="mt-1 break-all font-mono text-sm">
                                                                {joinResult.trackingCode}
                                                            </dd>
                                                        </div>
                                                    </dl>
                                                    {trackingSaveWarning ? (
                                                        <p className="mt-3 text-sm text-amber-800">
                                                            {trackingSaveWarning}
                                                        </p>
                                                    ) : (
                                                        <p className="mt-3 text-sm text-emerald-800">
                                                            Your tracking code is saved in this browser.
                                                        </p>
                                                    )}
                                                    <Link
                                                        className="mt-4 inline-block font-semibold underline"
                                                        to="/track"
                                                    >
                                                        View tracking status
                                                    </Link>
                                                </div>
                                            ) : (
                                                <>
                                                    <div className="grid gap-4 sm:grid-cols-2">
                                                        <div>
                                                            <label
                                                                className="mb-2 block text-sm font-medium text-slate-700"
                                                                htmlFor={`customer-name-${service.id}`}
                                                            >
                                                                Your name
                                                            </label>
                                                            <input
                                                                autoComplete="name"
                                                                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                                                                id={`customer-name-${service.id}`}
                                                                maxLength={100}
                                                                onChange={(event) => setCustomerName(event.target.value)}
                                                                required
                                                                value={customerName}
                                                            />
                                                        </div>
                                                        <div>
                                                            <label
                                                                className="mb-2 block text-sm font-medium text-slate-700"
                                                                htmlFor={`customer-phone-${service.id}`}
                                                            >
                                                                Phone number
                                                            </label>
                                                            <input
                                                                autoComplete="tel"
                                                                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                                                                id={`customer-phone-${service.id}`}
                                                                maxLength={32}
                                                                minLength={3}
                                                                onChange={(event) => setCustomerPhone(event.target.value)}
                                                                required
                                                                type="tel"
                                                                value={customerPhone}
                                                            />
                                                        </div>
                                                    </div>
                                                    <button
                                                        className="mt-4 rounded-lg bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                                                        disabled={isJoining}
                                                        type="submit"
                                                    >
                                                        {isJoining ? "Joining..." : "Confirm and join"}
                                                    </button>
                                                </>
                                            )}
                                        </form>
                                    )}
                                </article>
                            );
                        })}
                    </div>
                )}
            </div>
        </section>
    );
}

export default BusinessDetails;

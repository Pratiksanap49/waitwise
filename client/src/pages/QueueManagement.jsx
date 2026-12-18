import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
    callNextCustomer,
    completeQueueEntry,
    getMyBusiness,
    listBusinessQueues,
    listBusinessServices,
    listQueueEntries,
    openServiceQueue,
    skipQueueEntry,
    updateQueueStatus
} from "../services/businessApi.js";
import { getBusinessDetails } from "../services/customerApi.js";
import { getApiErrorMessage } from "../services/api.js";
import { useAuthStore } from "../stores/authStore.js";

const queueStatusClasses = {
    open: "bg-emerald-100 text-emerald-800",
    paused: "bg-amber-100 text-amber-800",
    closed: "bg-slate-200 text-slate-700"
};

const entryStatusClasses = {
    waiting: "bg-amber-100 text-amber-800",
    called: "bg-blue-100 text-blue-800",
    completed: "bg-emerald-100 text-emerald-800",
    skipped: "bg-slate-200 text-slate-700",
    cancelled: "bg-slate-100 text-slate-600"
};

const formatJoinedTime = (date) => date ? new Date(date).toLocaleString() : "—";

function QueueManagement() {
    const user = useAuthStore((state) => state.user);
    const isOwner = user?.role === "owner";
    const assignedBusinessId = user?.businessId;
    const [business, setBusiness] = useState(null);
    const [services, setServices] = useState([]);
    const [queues, setQueues] = useState([]);
    const [selectedQueueId, setSelectedQueueId] = useState(null);
    const [entries, setEntries] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isLoadingEntries, setIsLoadingEntries] = useState(false);
    const [isBusy, setIsBusy] = useState(false);
    const [busyAction, setBusyAction] = useState(null);
    const [loadError, setLoadError] = useState("");
    const [entriesError, setEntriesError] = useState("");
    const [actionError, setActionError] = useState("");
    const [successMessage, setSuccessMessage] = useState("");

    const loadPage = useCallback(async () => {
        setIsLoading(true);
        setLoadError("");
        try {
            const managedBusiness = isOwner
                ? await getMyBusiness()
                : assignedBusinessId
                    ? await getBusinessDetails(assignedBusinessId)
                    : null;
            setBusiness(managedBusiness);
            if (!managedBusiness) {
                setServices([]);
                setQueues([]);
                setSelectedQueueId(null);
                setEntries([]);
                return;
            }

            const [businessServices, businessQueues] = await Promise.all([
                listBusinessServices(managedBusiness.id),
                listBusinessQueues(managedBusiness.id)
            ]);
            setServices(businessServices);
            setQueues(businessQueues);
        } catch (error) {
            setLoadError(getApiErrorMessage(error, "Unable to load today's queues."));
        } finally {
            setIsLoading(false);
        }
    }, [assignedBusinessId, isOwner]);

    useEffect(() => {
        loadPage();
    }, [loadPage]);

    const refreshQueueData = async (queueId) => {
        const [businessServices, businessQueues, queueEntries] = await Promise.all([
            listBusinessServices(business.id),
            listBusinessQueues(business.id),
            queueId ? listQueueEntries(queueId) : Promise.resolve(null)
        ]);
        setServices(businessServices);
        setQueues(businessQueues);
        if (queueId) {
            setEntries(queueEntries);
            setEntriesError("");
        }
    };

    const handleSelectQueue = async (queueId) => {
        if (selectedQueueId === queueId) {
            setSelectedQueueId(null);
            setEntries([]);
            setEntriesError("");
            return;
        }

        setSelectedQueueId(queueId);
        setEntries([]);
        setEntriesError("");
        setIsLoadingEntries(true);
        try {
            setEntries(await listQueueEntries(queueId));
        } catch (error) {
            setEntriesError(getApiErrorMessage(error, "Unable to load this queue's entries."));
        } finally {
            setIsLoadingEntries(false);
        }
    };

    const handleRetryEntries = async () => {
        if (!selectedQueueId) return;
        setIsLoadingEntries(true);
        setEntriesError("");
        try {
            setEntries(await listQueueEntries(selectedQueueId));
        } catch (error) {
            setEntriesError(getApiErrorMessage(error, "Unable to load this queue's entries."));
        } finally {
            setIsLoadingEntries(false);
        }
    };

    const handleOpenQueue = async (service) => {
        setIsBusy(true);
        setBusyAction(`open-${service.id}`);
        setActionError("");
        setSuccessMessage("");
        try {
            const queue = await openServiceQueue(business.id, service.id);
            setSelectedQueueId(queue.id);
            setIsLoadingEntries(true);
            await refreshQueueData(queue.id);
            setSuccessMessage(`Today's queue for ${service.name} is ready.`);
        } catch (error) {
            setActionError(getApiErrorMessage(error, "Unable to open this queue."));
        } finally {
            setIsLoadingEntries(false);
            setIsBusy(false);
            setBusyAction(null);
        }
    };

    const performQueueAction = async (actionId, queueId, action, successText) => {
        setIsBusy(true);
        setBusyAction(actionId);
        setActionError("");
        setSuccessMessage("");
        try {
            const result = await action();
            try {
                await refreshQueueData(queueId);
                setSuccessMessage(
                    typeof successText === "function" ? successText(result) : successText
                );
            } catch (error) {
                setActionError(
                    `Action succeeded, but queue data could not be refreshed. ${
                        getApiErrorMessage(error, "Please refresh and try again.")
                    }`
                );
            }
        } catch (error) {
            setActionError(getApiErrorMessage(error, "Unable to complete that queue action."));
        } finally {
            setIsBusy(false);
            setBusyAction(null);
        }
    };

    const handleQueueStatus = (queue, status) => {
        const labels = {
            open: "Queue resumed.",
            paused: "Queue paused.",
            closed: "Queue closed."
        };
        performQueueAction(
            `status-${queue.id}`,
            queue.id,
            () => updateQueueStatus(queue.id, status),
            labels[status]
        );
    };

    const handleCallNext = (queueId) => {
        performQueueAction(
            `next-${queueId}`,
            queueId,
            () => callNextCustomer(queueId),
            (entry) => `Called ${entry.tokenNumber}.`
        );
    };

    const handleEntryAction = (entry, action) => {
        const isComplete = action === "complete";
        performQueueAction(
            `${action}-${entry.id}`,
            selectedQueueId,
            () => isComplete ? completeQueueEntry(entry.id) : skipQueueEntry(entry.id),
            isComplete ? `${entry.tokenNumber} marked complete.` : `${entry.tokenNumber} skipped.`
        );
    };

    const selectedQueue = queues.find((queue) => queue.id === selectedQueueId);
    const waitingCount = entries.filter((entry) => entry.status === "waiting").length;
    const queueItems = useMemo(() => {
        const serviceById = new Map(services.map((service) => [service.id, service]));
        const queueByServiceId = new Map(queues.map((queue) => [queue.serviceId, queue]));
        const items = services.map((service) => ({
            service,
            queue: queueByServiceId.get(service.id) ?? null
        }));

        queues
            .filter((queue) => !serviceById.has(queue.serviceId))
            .forEach((queue) => items.push({ service: null, queue }));
        return items;
    }, [queues, services]);

    if (isLoading) {
        return (
            <section aria-live="polite" className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
                <p className="text-slate-600">Loading today's queues...</p>
            </section>
        );
    }

    if (loadError) {
        return (
            <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
                <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                    {loadError}
                </p>
                <button
                    className="mt-5 rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700"
                    onClick={loadPage}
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
                <h1 className="text-2xl font-bold text-slate-950">
                    {isOwner ? "Set up your business first" : "No business assigned"}
                </h1>
                <p className="mt-2 text-slate-600">
                    {isOwner
                        ? "Create a business before opening its queues."
                        : "Ask your business owner to assign your staff account to a business."}
                </p>
                <Link
                    className="mt-5 inline-block font-semibold text-indigo-700 hover:text-indigo-900"
                    to={isOwner ? "/dashboard" : "/"}
                >
                    {isOwner ? "Go to dashboard" : "Back to home"}
                </Link>
            </section>
        );
    }

    return (
        <section className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <Link
                        className="text-sm font-semibold text-indigo-700 hover:text-indigo-900"
                        to={isOwner ? "/dashboard" : "/"}
                    >
                        {isOwner ? "Back to dashboard" : "Back to home"}
                    </Link>
                    <h1 className="mt-3 text-3xl font-bold text-slate-950">Queue management</h1>
                    <p className="mt-2 text-slate-600">{business.name} · Today's queues</p>
                </div>
                <button
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
                    disabled={isBusy}
                    onClick={loadPage}
                    type="button"
                >
                    Refresh
                </button>
            </div>

            {actionError && (
                <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                    {actionError}
                </p>
            )}
            {successMessage && (
                <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">
                    {successMessage}
                </p>
            )}

            <div>
                <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
                    <div>
                        <h2 className="text-xl font-semibold text-slate-950">Today's service queues</h2>
                        <p className="mt-1 text-sm text-slate-600">
                            {isOwner
                                ? "Open a queue for an active service, or manage an existing queue."
                                : "Select an existing queue to manage its waiting customers."}
                        </p>
                    </div>
                </div>

                {queueItems.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-7">
                        <p className="font-medium text-slate-800">No active services or queues today.</p>
                        {isOwner && (
                            <Link className="mt-3 inline-block text-sm font-semibold text-indigo-700" to="/services">
                                Manage services
                            </Link>
                        )}
                    </div>
                ) : (
                    <div className="grid gap-4 lg:grid-cols-2">
                        {queueItems.map(({ service, queue }) => (
                            <article
                                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                                key={service?.id ?? queue.id}
                            >
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <p className="text-sm font-medium text-slate-500">Service</p>
                                        <h3 className="mt-1 text-lg font-semibold text-slate-950">
                                            {service?.name ?? "Inactive service"}
                                        </h3>
                                    </div>
                                    {queue ? (
                                        <span
                                            className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                                                queueStatusClasses[queue.status] ?? "bg-slate-100 text-slate-700"
                                            }`}
                                        >
                                            {queue.status}
                                        </span>
                                    ) : (
                                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                                            Not opened
                                        </span>
                                    )}
                                </div>

                                {queue ? (
                                    <>
                                        <p className="mt-3 text-sm text-slate-600">
                                            {queue.queueDate} · {queue.tokenPrefix} tokens
                                        </p>
                                        <div className="mt-5 flex flex-wrap gap-2">
                                            <button
                                                className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                                                disabled={isBusy || isLoadingEntries}
                                                onClick={() => handleSelectQueue(queue.id)}
                                                type="button"
                                            >
                                                {selectedQueueId === queue.id ? "Hide entries" : "View entries"}
                                            </button>
                                            {isOwner && queue.status === "open" && (
                                                <button
                                                    className="rounded-lg border border-amber-300 px-3 py-2 text-sm font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-60"
                                                    disabled={isBusy}
                                                    onClick={() => handleQueueStatus(queue, "paused")}
                                                    type="button"
                                                >
                                                    {busyAction === `status-${queue.id}` ? "Updating..." : "Pause"}
                                                </button>
                                            )}
                                            {isOwner && queue.status === "paused" && (
                                                <button
                                                    className="rounded-lg border border-emerald-300 px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-60"
                                                    disabled={isBusy}
                                                    onClick={() => handleQueueStatus(queue, "open")}
                                                    type="button"
                                                >
                                                    {busyAction === `status-${queue.id}` ? "Updating..." : "Resume"}
                                                </button>
                                            )}
                                            {isOwner && queue.status !== "closed" && (
                                                <button
                                                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
                                                    disabled={isBusy}
                                                    onClick={() => handleQueueStatus(queue, "closed")}
                                                    type="button"
                                                >
                                                    {busyAction === `status-${queue.id}` ? "Updating..." : "Close"}
                                                </button>
                                            )}
                                        </div>
                                    </>
                                ) : (
                                    <div className="mt-5">
                                        {isOwner ? (
                                            <button
                                                className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                                                disabled={isBusy}
                                                onClick={() => handleOpenQueue(service)}
                                                type="button"
                                            >
                                                {busyAction === `open-${service.id}` ? "Opening..." : "Open today's queue"}
                                            </button>
                                        ) : (
                                            <p className="text-sm text-slate-600">Queue not opened today.</p>
                                        )}
                                    </div>
                                )}
                            </article>
                        ))}
                    </div>
                )}
            </div>

            {selectedQueue && (
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5">
                        <div>
                            <h2 className="text-xl font-semibold text-slate-950">Queue entries</h2>
                            <p className="mt-1 text-sm text-slate-600">
                                {services.find((service) => service.id === selectedQueue.serviceId)?.name
                                    ?? "Inactive service"}{" "}
                                · <span className="capitalize">{selectedQueue.status}</span>
                            </p>
                        </div>
                        <button
                            className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                            disabled={isBusy || isLoadingEntries || waitingCount === 0}
                            onClick={() => handleCallNext(selectedQueue.id)}
                            type="button"
                        >
                            {busyAction === `next-${selectedQueue.id}` ? "Calling..." : "Call next"}
                        </button>
                    </div>

                    {entriesError && (
                        <div className="mx-5 mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                            <p>{entriesError}</p>
                            <button
                                className="mt-2 font-semibold underline"
                                disabled={isLoadingEntries}
                                onClick={handleRetryEntries}
                                type="button"
                            >
                                Try again
                            </button>
                        </div>
                    )}
                    {isLoadingEntries ? (
                        <p aria-live="polite" className="p-5 text-slate-600">Loading queue entries...</p>
                    ) : !entriesError && entries.length === 0 ? (
                        <p className="p-5 text-slate-600">No customers have joined this queue yet.</p>
                    ) : !entriesError && (
                        <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                                    <tr>
                                        <th className="px-5 py-3 font-semibold" scope="col">Customer</th>
                                        <th className="px-5 py-3 font-semibold" scope="col">Token</th>
                                        <th className="px-5 py-3 font-semibold" scope="col">Status</th>
                                        <th className="px-5 py-3 font-semibold" scope="col">Joined</th>
                                        <th className="px-5 py-3 font-semibold" scope="col">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {entries.map((entry) => (
                                        <tr key={entry.id}>
                                            <td className="whitespace-nowrap px-5 py-4 font-medium text-slate-900">
                                                {entry.customerName}
                                            </td>
                                            <td className="whitespace-nowrap px-5 py-4 font-semibold text-indigo-700">
                                                {entry.tokenNumber}
                                            </td>
                                            <td className="whitespace-nowrap px-5 py-4">
                                                <span
                                                    className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${
                                                        entryStatusClasses[entry.status] ?? "bg-slate-100 text-slate-700"
                                                    }`}
                                                >
                                                    {entry.status}
                                                </span>
                                            </td>
                                            <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                                                {formatJoinedTime(entry.joinedAt)}
                                            </td>
                                            <td className="whitespace-nowrap px-5 py-4">
                                                <div className="flex gap-2">
                                                    <button
                                                        className="rounded-md border border-emerald-300 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50"
                                                        disabled={isBusy || entry.status !== "called"}
                                                        onClick={() => handleEntryAction(entry, "complete")}
                                                        type="button"
                                                    >
                                                        {busyAction === `complete-${entry.id}` ? "Saving..." : "Complete"}
                                                    </button>
                                                    <button
                                                        className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                                                        disabled={
                                                            isBusy ||
                                                            (entry.status !== "waiting" && entry.status !== "called")
                                                        }
                                                        onClick={() => handleEntryAction(entry, "skip")}
                                                        type="button"
                                                    >
                                                        {busyAction === `skip-${entry.id}` ? "Saving..." : "Skip"}
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            )}
        </section>
    );
}

export default QueueManagement;

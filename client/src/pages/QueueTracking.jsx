import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getApiErrorMessage } from "../services/api.js";
import { getQueueTracking, getSavedTrackingCode } from "../services/customerApi.js";

const statusClasses = {
    waiting: "bg-amber-100 text-amber-800",
    called: "bg-blue-100 text-blue-800",
    completed: "bg-emerald-100 text-emerald-800",
    skipped: "bg-slate-200 text-slate-700",
    cancelled: "bg-slate-100 text-slate-600"
};

function QueueTracking() {
    const [trackingCode, setTrackingCode] = useState("");
    const [tracking, setTracking] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [hasSavedCode, setHasSavedCode] = useState(true);
    const [errorMessage, setErrorMessage] = useState("");

    const loadTracking = useCallback(async () => {
        setIsLoading(true);
        setErrorMessage("");
        try {
            const savedCode = getSavedTrackingCode();
            if (!savedCode) {
                setHasSavedCode(false);
                setTracking(null);
                return;
            }
            setHasSavedCode(true);
            setTrackingCode(savedCode);
            setTracking(await getQueueTracking(savedCode));
        } catch (error) {
            setErrorMessage(getApiErrorMessage(error, "Unable to load your queue tracking details."));
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        loadTracking();
    }, [loadTracking]);

    return (
        <section className="mx-auto max-w-2xl space-y-6">
            <div>
                <Link className="text-sm font-semibold text-indigo-700 hover:text-indigo-900" to="/">
                    Back to businesses
                </Link>
                <h1 className="mt-3 text-3xl font-bold text-slate-950">Track your queue</h1>
                <p className="mt-2 text-slate-600">
                    Your latest tracking code is saved in this browser.
                </p>
            </div>

            {isLoading ? (
                <p aria-live="polite" className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-600">
                    Loading your queue status...
                </p>
            ) : !hasSavedCode ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6">
                    <p className="text-slate-700">There is no saved tracking code in this browser yet.</p>
                    <Link className="mt-4 inline-block font-semibold text-indigo-700" to="/">
                        Browse businesses
                    </Link>
                </div>
            ) : errorMessage ? (
                <div className="rounded-2xl border border-red-100 bg-white p-6">
                    <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                        {errorMessage}
                    </p>
                    <button
                        className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700"
                        onClick={loadTracking}
                        type="button"
                    >
                        Try again
                    </button>
                </div>
            ) : tracking ? (
                <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                            <p className="text-sm font-medium text-slate-500">Your token</p>
                            <p className="mt-1 text-3xl font-bold text-indigo-700">{tracking.tokenNumber}</p>
                        </div>
                        <span
                            className={`rounded-full px-3 py-1 text-sm font-semibold capitalize ${
                                statusClasses[tracking.status] ?? "bg-slate-100 text-slate-700"
                            }`}
                        >
                            {tracking.status}
                        </span>
                    </div>

                    <dl className="mt-6 grid gap-5 sm:grid-cols-2">
                        <div>
                            <dt className="text-sm font-medium text-slate-500">Position</dt>
                            <dd className="mt-1 text-lg font-semibold text-slate-900">
                                {tracking.position ?? "Not waiting"}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-sm font-medium text-slate-500">Estimated wait</dt>
                            <dd className="mt-1 text-lg font-semibold text-slate-900">
                                {tracking.approximateEtaMinutes === null
                                    ? "Not available"
                                    : `About ${tracking.approximateEtaMinutes} minutes`}
                            </dd>
                        </div>
                    </dl>
                    {tracking.etaIsApproximate && (
                        <p className="mt-4 text-sm text-slate-500">Wait time is approximate.</p>
                    )}
                    <details className="mt-6 rounded-lg bg-slate-50 p-4">
                        <summary className="cursor-pointer text-sm font-semibold text-slate-700">
                            Show saved tracking code
                        </summary>
                        <code className="mt-3 block break-all text-sm text-slate-600">{trackingCode}</code>
                    </details>
                    <button
                        className="mt-5 rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-100"
                        onClick={loadTracking}
                        type="button"
                    >
                        Refresh status
                    </button>
                </article>
            ) : null}
        </section>
    );
}

export default QueueTracking;

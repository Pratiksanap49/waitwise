import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getApiErrorMessage } from "../services/api.js";
import { listActiveBusinesses } from "../services/customerApi.js";

function Home() {
    const [businesses, setBusinesses] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState("");

    const loadBusinesses = useCallback(async () => {
        setIsLoading(true);
        setErrorMessage("");
        try {
            setBusinesses(await listActiveBusinesses());
        } catch (error) {
            setErrorMessage(getApiErrorMessage(error, "Unable to load businesses."));
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        loadBusinesses();
    }, [loadBusinesses]);

    return (
        <div className="space-y-12">
            <section className="rounded-3xl bg-indigo-950 px-6 py-12 text-center text-white sm:px-10 sm:py-16">
                <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-indigo-200">
                    WaitWise
                </p>
                <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
                    Find a service. Join a queue.
                </h1>
                <p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-indigo-100">
                    Browse local businesses and join an open queue without creating an account.
                </p>
                <div className="mt-8 flex flex-wrap justify-center gap-3">
                    <a
                        className="rounded-lg bg-white px-5 py-3 font-semibold text-indigo-950 hover:bg-indigo-50"
                        href="#businesses"
                    >
                        Browse businesses
                    </a>
                    <Link
                        className="rounded-lg border border-indigo-300 px-5 py-3 font-semibold text-white hover:bg-indigo-900"
                        to="/track"
                    >
                        Track your queue
                    </Link>
                </div>
            </section>

            <section id="businesses">
                <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
                            Explore
                        </p>
                        <h2 className="mt-1 text-2xl font-bold text-slate-950">Active businesses</h2>
                    </div>
                    <Link className="text-sm font-semibold text-indigo-700 hover:text-indigo-900" to="/login">
                        Business owner login
                    </Link>
                </div>

                {errorMessage && (
                    <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                        <p>{errorMessage}</p>
                        <button
                            className="mt-2 font-semibold underline"
                            onClick={loadBusinesses}
                            type="button"
                        >
                            Try again
                        </button>
                    </div>
                )}

                {isLoading ? (
                    <p aria-live="polite" className="rounded-xl border border-slate-200 bg-white p-6 text-slate-600">
                        Loading businesses...
                    </p>
                ) : !errorMessage && businesses.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-slate-600">
                        There are no active businesses to show right now. Please check back soon.
                    </p>
                ) : (
                    !errorMessage && (
                        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                            {businesses.map((business) => (
                                <article
                                    className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                                    key={business.id}
                                >
                                    <p className="text-sm font-semibold text-indigo-700">{business.category}</p>
                                    <h3 className="mt-2 text-xl font-bold text-slate-950">{business.name}</h3>
                                    <p className="mt-3 flex-1 leading-6 text-slate-600">
                                        {business.description || "No description provided."}
                                    </p>
                                    <p className="mt-4 text-sm text-slate-500">
                                        {business.address || "Address not provided"}
                                    </p>
                                    <Link
                                        className="mt-5 inline-flex w-fit rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                                        to={`/businesses/${business.id}`}
                                    >
                                        View services
                                    </Link>
                                </article>
                            ))}
                        </div>
                    )
                )}
            </section>
        </div>
    );
}

export default Home;

import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { createBusiness, getMyBusiness } from "../services/businessApi.js";
import { getApiErrorMessage } from "../services/api.js";
import { useAuthStore } from "../stores/authStore.js";

const initialBusinessForm = {
    name: "",
    category: "",
    description: "",
    address: "",
    timezone: "Asia/Kolkata"
};

function Dashboard() {
    const user = useAuthStore((state) => state.user);
    const logout = useAuthStore((state) => state.logout);
    const navigate = useNavigate();
    const [business, setBusiness] = useState(null);
    const [form, setForm] = useState(initialBusinessForm);
    const [isLoading, setIsLoading] = useState(true);
    const [isCreating, setIsCreating] = useState(false);
    const [loadError, setLoadError] = useState("");
    const [formError, setFormError] = useState("");
    const [successMessage, setSuccessMessage] = useState("");

    const loadBusiness = useCallback(async () => {
        setIsLoading(true);
        setLoadError("");
        try {
            setBusiness(await getMyBusiness());
        } catch (error) {
            setLoadError(getApiErrorMessage(error, "Unable to load your business."));
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        loadBusiness();
    }, [loadBusiness]);

    const handleLogout = () => {
        logout();
        navigate("/login", { replace: true });
    };

    const handleChange = (event) => {
        const { name, value } = event.target;
        setForm((current) => ({ ...current, [name]: value }));
    };

    const handleCreateBusiness = async (event) => {
        event.preventDefault();
        setFormError("");
        setSuccessMessage("");

        if (!form.name.trim() || !form.category.trim()) {
            setFormError("Business name and category are required.");
            return;
        }

        setIsCreating(true);
        try {
            const created = await createBusiness({
                name: form.name.trim(),
                category: form.category.trim(),
                description: form.description.trim(),
                address: form.address.trim(),
                timezone: form.timezone.trim()
            });
            setBusiness(created);
            setSuccessMessage("Your business has been created.");
        } catch (error) {
            setFormError(getApiErrorMessage(error, "Unable to create your business."));
        } finally {
            setIsCreating(false);
        }
    };

    if (isLoading) {
        return (
            <section aria-live="polite" className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
                <p className="text-slate-600">Loading your business...</p>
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
                    onClick={loadBusiness}
                    type="button"
                >
                    Try again
                </button>
            </section>
        );
    }

    if (business) {
        return (
            <section className="space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
                            Business dashboard
                        </p>
                        <h1 className="mt-2 text-3xl font-bold text-slate-950">
                            Welcome{user?.name ? `, ${user.name}` : ""}
                        </h1>
                    </div>
                    <button
                        className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-100"
                        onClick={handleLogout}
                        type="button"
                    >
                        Log out
                    </button>
                </div>

                {successMessage && (
                    <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">
                        {successMessage}
                    </p>
                )}

                <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                    <p className="text-sm font-medium text-slate-500">Your business</p>
                    <h2 className="mt-2 text-2xl font-bold text-slate-950">{business.name}</h2>
                    <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                        <div>
                            <dt className="text-sm font-medium text-slate-500">Category</dt>
                            <dd className="mt-1 text-slate-800">{business.category}</dd>
                        </div>
                        <div>
                            <dt className="text-sm font-medium text-slate-500">Address</dt>
                            <dd className="mt-1 text-slate-800">{business.address || "No address added"}</dd>
                        </div>
                    </dl>
                </article>

                <div className="grid gap-4 sm:grid-cols-2">
                    <Link
                        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-indigo-300 hover:shadow"
                        to="/services"
                    >
                        <h2 className="text-lg font-semibold text-slate-950">Services</h2>
                        <p className="mt-2 text-sm leading-6 text-slate-600">
                            Add services and update their estimated duration.
                        </p>
                        <span className="mt-4 inline-block text-sm font-semibold text-indigo-700">
                            Manage services
                        </span>
                    </Link>
                    <Link
                        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-indigo-300 hover:shadow"
                        to="/queues"
                    >
                        <h2 className="text-lg font-semibold text-slate-950">Queues</h2>
                        <p className="mt-2 text-sm leading-6 text-slate-600">
                            Queue workflows are not available in this frontend yet.
                        </p>
                        <span className="mt-4 inline-block text-sm font-semibold text-indigo-700">
                            Queue management
                        </span>
                    </Link>
                </div>
            </section>
        );
    }

    return (
        <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
                        Business setup
                    </p>
                    <h1 className="mt-2 text-3xl font-bold text-slate-950">Create your business</h1>
                    <p className="mt-3 leading-6 text-slate-600">
                        Add your business details to get started with WaitWise.
                    </p>
                </div>
                <button
                    className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-100"
                    onClick={handleLogout}
                    type="button"
                >
                    Log out
                </button>
            </div>

            {formError && (
                <p className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                    {formError}
                </p>
            )}

            <form className="mt-7 grid gap-5 sm:grid-cols-2" onSubmit={handleCreateBusiness}>
                <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="business-name">
                        Business name
                    </label>
                    <input
                        autoComplete="organization"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                        id="business-name"
                        name="name"
                        onChange={handleChange}
                        required
                        value={form.name}
                    />
                </div>
                <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="business-category">
                        Category
                    </label>
                    <input
                        className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                        id="business-category"
                        name="category"
                        onChange={handleChange}
                        required
                        value={form.category}
                    />
                </div>
                <div className="sm:col-span-2">
                    <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="business-description">
                        Description
                    </label>
                    <textarea
                        className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                        id="business-description"
                        name="description"
                        onChange={handleChange}
                        rows={3}
                        value={form.description}
                    />
                </div>
                <div className="sm:col-span-2">
                    <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="business-address">
                        Address
                    </label>
                    <input
                        autoComplete="street-address"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                        id="business-address"
                        name="address"
                        onChange={handleChange}
                        value={form.address}
                    />
                </div>
                <div className="sm:col-span-2">
                    <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="business-timezone">
                        Timezone
                    </label>
                    <input
                        className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                        id="business-timezone"
                        name="timezone"
                        onChange={handleChange}
                        value={form.timezone}
                    />
                </div>
                <button
                    className="rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:col-span-2"
                    disabled={isCreating}
                    type="submit"
                >
                    {isCreating ? "Creating business..." : "Create business"}
                </button>
            </form>
        </section>
    );
}

export default Dashboard;

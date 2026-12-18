import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import api from "../services/api.js";
import { useAuthStore } from "../stores/authStore.js";

function Login() {
    const login = useAuthStore((state) => state.login);
    const navigate = useNavigate();
    const location = useLocation();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [errorMessage, setErrorMessage] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const successMessage = location.state?.successMessage;

    const handleSubmit = async (event) => {
        event.preventDefault();
        setErrorMessage("");

        if (!email.trim() || !password) {
            setErrorMessage("Enter your email and password.");
            return;
        }

        setIsLoading(true);
        try {
            const { data } = await api.post("/auth/login", {
                email: email.trim(),
                password
            });
            if (!data?.token || !data?.user) {
                setErrorMessage("The server returned an invalid login response.");
                return;
            }

            login(data.user, data.token);
            navigate(data.user.role === "staff" ? "/queues" : "/dashboard", { replace: true });
        } catch (error) {
            const response = error.response?.data;
            const validationErrors = response?.errors
                ?.map(({ field, message }) => `${field}: ${message}`)
                .join(" ");
            setErrorMessage(
                validationErrors ||
                response?.message ||
                "Unable to log in. Check your connection and try again."
            );
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <section className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10">
            <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">Welcome back</p>
            <h1 className="mt-2 text-3xl font-bold text-slate-950">Business login</h1>
            <p className="mt-3 leading-6 text-slate-600">Sign in to manage your business.</p>

            {successMessage && (
                <p className="mt-5 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">
                    {successMessage}
                </p>
            )}
            {errorMessage && (
                <p className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                    {errorMessage}
                </p>
            )}

            <form className="mt-7 space-y-5" onSubmit={handleSubmit}>
                <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="login-email">
                        Email
                    </label>
                    <input
                        autoComplete="email"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                        id="login-email"
                        name="email"
                        onChange={(event) => setEmail(event.target.value)}
                        required
                        type="email"
                        value={email}
                    />
                </div>
                <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="login-password">
                        Password
                    </label>
                    <input
                        autoComplete="current-password"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                        id="login-password"
                        name="password"
                        onChange={(event) => setPassword(event.target.value)}
                        required
                        type="password"
                        value={password}
                    />
                </div>
                <button
                    className="w-full rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={isLoading}
                    type="submit"
                >
                    {isLoading ? "Signing in..." : "Sign in"}
                </button>
            </form>

            <p className="mt-6 text-sm text-slate-600">
                New to WaitWise?{" "}
                <Link className="font-semibold text-indigo-700 hover:text-indigo-800" to="/register">
                    Register your business
                </Link>
            </p>
        </section>
    );
}

export default Login;

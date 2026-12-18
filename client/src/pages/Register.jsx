import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api.js";

function Register() {
    const navigate = useNavigate();
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [errorMessage, setErrorMessage] = useState("");
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setErrorMessage("");

        if (!name.trim() || !email.trim() || !password || !confirmPassword) {
            setErrorMessage("Complete all fields before continuing.");
            return;
        }
        if (password.length < 8) {
            setErrorMessage("Password must be at least 8 characters.");
            return;
        }
        if (new TextEncoder().encode(password).length > 72) {
            setErrorMessage("Password must not exceed 72 UTF-8 bytes.");
            return;
        }
        if (password !== confirmPassword) {
            setErrorMessage("Passwords do not match.");
            return;
        }

        setIsLoading(true);
        try {
            await api.post("/auth/register", {
                name: name.trim(),
                email: email.trim(),
                password
            });
            navigate("/login", {
                replace: true,
                state: { successMessage: "Registration successful. You can now log in." }
            });
        } catch (error) {
            const response = error.response?.data;
            const validationErrors = response?.errors
                ?.map(({ field, message }) => `${field}: ${message}`)
                .join(" ");
            setErrorMessage(
                validationErrors ||
                response?.message ||
                "Unable to register. Check your connection and try again."
            );
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <section className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10">
            <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">Get started</p>
            <h1 className="mt-2 text-3xl font-bold text-slate-950">Create your business account</h1>
            <p className="mt-3 leading-6 text-slate-600">Register as the owner of your WaitWise business.</p>

            {errorMessage && (
                <p className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                    {errorMessage}
                </p>
            )}

            <form className="mt-7 space-y-5" onSubmit={handleSubmit}>
                <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="register-name">
                        Full name
                    </label>
                    <input
                        autoComplete="name"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                        id="register-name"
                        name="name"
                        onChange={(event) => setName(event.target.value)}
                        required
                        type="text"
                        value={name}
                    />
                </div>
                <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="register-email">
                        Email
                    </label>
                    <input
                        autoComplete="email"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                        id="register-email"
                        name="email"
                        onChange={(event) => setEmail(event.target.value)}
                        required
                        type="email"
                        value={email}
                    />
                </div>
                <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="register-password">
                        Password
                    </label>
                    <input
                        autoComplete="new-password"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                        id="register-password"
                        minLength={8}
                        name="password"
                        onChange={(event) => setPassword(event.target.value)}
                        required
                        type="password"
                        value={password}
                    />
                </div>
                <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="confirm-password">
                        Confirm password
                    </label>
                    <input
                        autoComplete="new-password"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                        id="confirm-password"
                        name="confirmPassword"
                        onChange={(event) => setConfirmPassword(event.target.value)}
                        required
                        type="password"
                        value={confirmPassword}
                    />
                </div>
                <button
                    className="w-full rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                    disabled={isLoading}
                    type="submit"
                >
                    {isLoading ? "Creating account..." : "Create account"}
                </button>
            </form>

            <p className="mt-6 text-sm text-slate-600">
                Already registered?{" "}
                <Link className="font-semibold text-indigo-700 hover:text-indigo-800" to="/login">
                    Log in
                </Link>
            </p>
        </section>
    );
}

export default Register;

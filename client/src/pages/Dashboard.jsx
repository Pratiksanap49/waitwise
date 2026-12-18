import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../stores/authStore.js";

function Dashboard() {
    const user = useAuthStore((state) => state.user);
    const logout = useAuthStore((state) => state.logout);
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate("/login", { replace: true });
    };

    return (
        <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
                        Business dashboard
                    </p>
                    <h1 className="mt-2 text-3xl font-bold text-slate-950">
                        Welcome{user?.name ? `, ${user.name}` : ""}
                    </h1>
                    <p className="mt-3 text-slate-600">
                        Your dashboard workspace will appear here.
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
        </section>
    );
}

export default Dashboard;

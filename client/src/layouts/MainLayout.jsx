import { Link, Outlet } from "react-router-dom";
import { useAuthStore } from "../stores/authStore.js";

function MainLayout() {
    const token = useAuthStore((state) => state.token);
    const user = useAuthStore((state) => state.user);

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900">
            <header className="border-b border-slate-200 bg-white">
                <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
                    <Link className="text-xl font-bold tracking-tight text-indigo-700" to="/">
                        WaitWise
                    </Link>
                    <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-5 text-sm">
                        <Link className="text-slate-600 hover:text-indigo-700" to="/">
                            Home
                        </Link>
                        <Link className="text-slate-600 hover:text-indigo-700" to="/track">
                            Track queue
                        </Link>
                        {token ? (
                            user?.role === "owner" ? (
                                <>
                                    <Link className="text-slate-600 hover:text-indigo-700" to="/dashboard">
                                        Dashboard
                                    </Link>
                                    <Link className="text-slate-600 hover:text-indigo-700" to="/services">
                                        Services
                                    </Link>
                                    <Link className="text-slate-600 hover:text-indigo-700" to="/queues">
                                        Queues
                                    </Link>
                                </>
                            ) : (
                                <Link className="text-slate-600 hover:text-indigo-700" to="/queues">
                                    Queues
                                </Link>
                            )
                        ) : (
                            <>
                                <Link className="text-slate-600 hover:text-indigo-700" to="/login">
                                    Log in
                                </Link>
                                <Link className="text-slate-600 hover:text-indigo-700" to="/register">
                                    Register
                                </Link>
                            </>
                        )}
                    </nav>
                </div>
            </header>
            <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-12">
                <Outlet />
            </main>
        </div>
    );
}

export default MainLayout;

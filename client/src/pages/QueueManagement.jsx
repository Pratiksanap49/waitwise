import { Link } from "react-router-dom";

function QueueManagement() {
    return (
        <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
            <Link className="text-sm font-semibold text-indigo-700 hover:text-indigo-900" to="/dashboard">
                Back to dashboard
            </Link>
            <h1 className="mt-4 text-3xl font-bold text-slate-950">Queue management</h1>
            <p className="mt-3 max-w-2xl leading-7 text-slate-600">
                Queue management workflows are not available in this frontend yet. Your business and services are
                ready to manage from the dashboard.
            </p>
        </section>
    );
}

export default QueueManagement;

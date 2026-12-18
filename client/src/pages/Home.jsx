import { Link } from "react-router-dom";

function Home() {
    return (
        <section className="mx-auto max-w-2xl py-16 text-center">
            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-indigo-600">
                WaitWise
            </p>
            <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl">
                A simpler way to manage your wait
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-lg leading-8 text-slate-600">
                The business workspace is getting ready. Sign in or register your business to get started.
            </p>
            <div className="mt-8 flex justify-center gap-3">
                <Link
                    className="rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700"
                    to="/login"
                >
                    Business login
                </Link>
                <Link
                    className="rounded-lg border border-slate-300 bg-white px-5 py-3 font-semibold text-slate-700 hover:bg-slate-100"
                    to="/register"
                >
                    Register a business
                </Link>
            </div>
        </section>
    );
}

export default Home;

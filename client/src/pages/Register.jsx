import { Link } from "react-router-dom";

function Register() {
    return (
        <section className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
            <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
                Get started
            </p>
            <h1 className="mt-2 text-3xl font-bold text-slate-950">Business owner registration</h1>
            <p className="mt-3 leading-6 text-slate-600">
                The registration page is ready for the business setup form.
            </p>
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

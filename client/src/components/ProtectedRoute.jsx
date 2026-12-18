import { Navigate, useLocation } from "react-router-dom";
import { useAuthStore } from "../stores/authStore.js";

function ProtectedRoute({ children, ownerOnly = false }) {
    const token = useAuthStore((state) => state.token);
    const user = useAuthStore((state) => state.user);
    const location = useLocation();

    if (!token) {
        return <Navigate to="/login" replace state={{ from: location }} />;
    }
    if (ownerOnly && user?.role !== "owner") {
        return <Navigate to="/queues" replace />;
    }

    return children;
}

export default ProtectedRoute;

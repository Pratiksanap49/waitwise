import { Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import MainLayout from "./layouts/MainLayout.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import BusinessDetails from "./pages/BusinessDetails.jsx";
import Home from "./pages/Home.jsx";
import Login from "./pages/Login.jsx";
import QueueManagement from "./pages/QueueManagement.jsx";
import QueueTracking from "./pages/QueueTracking.jsx";
import Register from "./pages/Register.jsx";
import Services from "./pages/Services.jsx";

function App() {
    return (
        <Routes>
            <Route element={<MainLayout />}>
                <Route path="/" element={<Home />} />
                <Route path="/businesses/:id" element={<BusinessDetails />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/track" element={<QueueTracking />} />
                <Route
                    path="/dashboard"
                    element={
                        <ProtectedRoute ownerOnly>
                            <Dashboard />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/services"
                    element={
                        <ProtectedRoute ownerOnly>
                            <Services />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/queues"
                    element={
                        <ProtectedRoute>
                            <QueueManagement />
                        </ProtectedRoute>
                    }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
        </Routes>
    );
}

export default App

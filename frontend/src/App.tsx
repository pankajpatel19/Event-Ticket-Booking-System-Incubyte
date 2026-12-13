import { Navigate, Route, Routes } from "react-router-dom";
import { GuestRoute } from "./components/auth/GuestRoute";
import { ProtectedRoute } from "./components/auth/ProtectedRoute";
import { RoleRoute } from "./components/auth/RoleRoute";
import { AppLayout } from "./components/layout/AppLayout";
import { AdminDashboardPage } from "./features/admin/AdminDashboardPage";
import { AuthProvider } from "./features/auth/auth.context";
import { LoginPage } from "./features/auth/LoginPage";
import { RegisterPage } from "./features/auth/RegisterPage";
import { EventDetailsPage } from "./features/events/EventDetailsPage";
import { MyBookingsPage } from "./features/bookings/MyBookingsPage";
import { EventsLayout } from "./features/events/EventsLayout";
import { EventsPage } from "./features/events/EventsPage";

function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route element={<EventsLayout />}>
          <Route path="/events" element={<EventsPage />} />
          <Route path="/events/:id" element={<EventDetailsPage />} />
        </Route>
        <Route element={<GuestRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<EventsPage />} />
            <Route path="/bookings" element={<MyBookingsPage />} />
            <Route element={<RoleRoute role="ADMIN" />}>
              <Route path="/admin" element={<AdminDashboardPage />} />
            </Route>
          </Route>
        </Route>
        <Route path="/" element={<Navigate to="/events" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}

export default App;

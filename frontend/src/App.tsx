import { Route, Routes } from "react-router-dom";
import { AuthProvider } from "./features/auth/auth.context";
import { LoginPage } from "./features/auth/LoginPage";
import { RegisterPage } from "./features/auth/RegisterPage";

function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="*"
          element={
            <main className="mx-auto max-w-5xl px-6 py-12">
              <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
                <h1 className="text-3xl font-semibold">Project initialized</h1>
                <p className="mt-3 text-slate-600">
                  Your account tools are ready. Event and booking pages will
                  follow.
                </p>
              </section>
            </main>
          }
        />
      </Routes>
    </AuthProvider>
  );
}

export default App;

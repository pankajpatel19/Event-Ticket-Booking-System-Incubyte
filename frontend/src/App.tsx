import { Link, Route, Routes } from "react-router-dom";

function App() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <header className="mb-10">
        <Link className="text-xl font-semibold tracking-tight" to="/">
          Event Ticket Booking
        </Link>
      </header>
      <Routes>
        <Route
          path="*"
          element={
            <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
              <h1 className="text-3xl font-semibold">Project initialized</h1>
              <p className="mt-3 text-slate-600">
                The frontend foundation is ready for the approved implementation
                phases.
              </p>
            </section>
          }
        />
      </Routes>
    </main>
  );
}

export default App;

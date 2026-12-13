import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AxiosResponse } from "axios";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "../auth/auth.context";
import { useAuth } from "../auth/use-auth";
import { apiClient } from "../../lib/api-client";
import { BookingPanel } from "./BookingPanel";

const event = {
  id: "event-1",
  eventCode: "GIG-01",
  name: "Late Night Jazz",
  venue: "The Green Room",
  category: "Music",
  startsAt: "2027-06-15T19:30:00.000Z",
  ticketPrice: 125.5,
  seatsAvailable: 17,
};

function TestSession({ children }: { children: ReactNode }) {
  const { signIn } = useAuth();
  return (
    <>
      <button
        type="button"
        onClick={() =>
          signIn({
            accessToken: "test-token",
            tokenType: "Bearer",
            user: {
              id: "user-1",
              email: "user@example.com",
              role: "USER",
              createdAt: "2026-01-01T00:00:00.000Z",
            },
          })
        }
      >
        Start session
      </button>
      {children}
    </>
  );
}

function renderBookingPanel() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TestSession>
          <MemoryRouter initialEntries={["/events/event-1"]}>
            <Routes>
              <Route
                path="/events/:id"
                element={<BookingPanel event={event} />}
              />
              <Route path="/login" element={<p>Login page</p>} />
            </Routes>
          </MemoryRouter>
        </TestSession>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe("event booking panel", () => {
  afterEach(() => vi.restoreAllMocks());

  it("shows a quantity selector and calculated estimate", async () => {
    const user = userEvent.setup();
    renderBookingPanel();

    const quantity = screen.getByRole("spinbutton", {
      name: /ticket quantity/i,
    });
    expect(quantity).toHaveValue(1);
    expect(screen.getByText("Estimated total")).toBeInTheDocument();
    expect(screen.getByText("125.50")).toBeInTheDocument();

    await user.clear(quantity);
    await user.type(quantity, "3");
    expect(screen.getByText("376.50")).toBeInTheDocument();
  });

  it("requires sign-in before booking", () => {
    renderBookingPanel();
    expect(
      screen.getByRole("link", { name: /sign in to book/i }),
    ).toHaveAttribute("href", "/login");
  });

  it("submits the selected quantity and confirms the server-calculated total", async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(apiClient, "post").mockResolvedValue({
      data: {
        id: "booking-1",
        ticketCount: 2,
        ticketPriceAtBooking: "125.50",
        totalPrice: "251.00",
        status: "CONFIRMED",
      },
    } as AxiosResponse);
    renderBookingPanel();
    await user.click(screen.getByRole("button", { name: "Start session" }));
    const quantity = screen.getByRole("spinbutton", {
      name: /ticket quantity/i,
    });
    await user.clear(quantity);
    await user.type(quantity, "2");
    await user.click(screen.getByRole("button", { name: /book tickets/i }));

    expect(post).toHaveBeenCalledWith("/events/event-1/book", { tickets: 2 });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Booking confirmed",
    );
    expect(screen.getByText("251.00")).toBeInTheDocument();
  });
});

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AxiosResponse } from "axios";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "../auth/auth.context";
import { useAuth } from "../auth/use-auth";
import { apiClient } from "../../lib/api-client";
import { MyBookingsPage } from "./MyBookingsPage";

const booking = {
  id: "booking-1",
  eventId: "event-1",
  ticketCount: 2,
  ticketPriceAtBooking: "42.25",
  totalPrice: "84.50",
  status: "CONFIRMED",
  bookedAt: "2027-01-02T12:00:00.000Z",
  cancelledAt: null,
  event: {
    id: "event-1",
    eventCode: "PLAY-1",
    name: "Winter Play",
    venue: "Main Hall",
    category: "Theatre",
    startsAt: "2027-06-15T19:30:00.000Z",
  },
};

function Session({ children }: { children: ReactNode }) {
  const { signIn } = useAuth();
  return (
    <>
      <button
        onClick={() =>
          signIn({
            accessToken: "token",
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
        Sign in fixture
      </button>
      {children}
    </>
  );
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Session>
          <MemoryRouter>
            <MyBookingsPage />
          </MemoryRouter>
        </Session>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe("my bookings page", () => {
  afterEach(() => vi.restoreAllMocks());

  it("shows the current user's bookings and booking details", async () => {
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({
      data: [booking],
    } as AxiosResponse);
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("button", { name: "Sign in fixture" }));

    expect(
      await screen.findByRole("heading", { name: "Winter Play" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Confirmed")).toBeInTheDocument();
    expect(screen.getByText("2 tickets")).toBeInTheDocument();
    expect(screen.getByText("Total 84.50")).toBeInTheDocument();
    expect(screen.getByText("Main Hall")).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith("/bookings/me");
  });

  it("shows an empty state when the user has no bookings", async () => {
    vi.spyOn(apiClient, "get").mockResolvedValue({ data: [] } as AxiosResponse);
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("button", { name: "Sign in fixture" }));
    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
  });

  it("asks for confirmation before cancelling and refreshes booking history", async () => {
    const get = vi
      .spyOn(apiClient, "get")
      .mockResolvedValueOnce({ data: [booking] } as AxiosResponse)
      .mockResolvedValue({
        data: [
          {
            ...booking,
            status: "CANCELLED",
            cancelledAt: "2027-01-03T00:00:00.000Z",
          },
        ],
      } as AxiosResponse);
    const post = vi.spyOn(apiClient, "post").mockResolvedValue({
      data: { ...booking, status: "CANCELLED" },
    } as AxiosResponse);
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("button", { name: "Sign in fixture" }));
    await screen.findByRole("heading", { name: "Winter Play" });
    await user.click(screen.getByRole("button", { name: /cancel booking/i }));

    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    await user.click(
      screen.getByRole("button", { name: "Confirm cancellation" }),
    );

    expect(post).toHaveBeenCalledWith("/bookings/booking-1/cancel");
    expect(await screen.findByText("Cancelled")).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(2);
  });
});

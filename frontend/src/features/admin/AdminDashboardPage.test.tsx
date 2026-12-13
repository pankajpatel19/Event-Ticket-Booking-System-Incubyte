import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AxiosResponse } from "axios";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "../auth/auth.context";
import { useAuth } from "../auth/use-auth";
import { apiClient } from "../../lib/api-client";
import { AdminDashboardPage } from "./AdminDashboardPage";

const event = {
  id: "event-1",
  eventCode: "GIG-01",
  name: "Late Night Jazz",
  venue: "The Green Room",
  category: "Music",
  startsAt: "2027-06-15T19:30:00.000Z",
  ticketPrice: "125.50",
  seatsAvailable: 17,
};

function AdminSession({ children }: { children: ReactNode }) {
  const { signIn } = useAuth();
  return (
    <>
      <button
        type="button"
        onClick={() =>
          signIn({
            accessToken: "admin-token",
            tokenType: "Bearer",
            user: {
              id: "admin-1",
              email: "admin@example.com",
              role: "ADMIN",
              createdAt: "2026-01-01T00:00:00.000Z",
            },
          })
        }
      >
        Start admin session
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
        <AdminSession>
          <MemoryRouter>
            <AdminDashboardPage />
          </MemoryRouter>
        </AdminSession>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe("admin event dashboard", () => {
  afterEach(() => vi.restoreAllMocks());

  it("sets the minimum event time to a selectable future minute", async () => {
    const now = new Date(2026, 11, 13, 18, 1, 30).getTime();
    vi.spyOn(Date, "now").mockReturnValue(now);
    vi.spyOn(apiClient, "get").mockResolvedValue({
      data: [event],
    } as AxiosResponse);
    const user = userEvent.setup();
    renderPage();
    await user.click(
      screen.getByRole("button", { name: "Start admin session" }),
    );
    await user.click(screen.getByRole("button", { name: /create event/i }));

    const startsAt = screen.getByLabelText("Starts at");
    expect(
      new Date(startsAt.getAttribute("min") ?? "").getTime(),
    ).toBeGreaterThan(now);
  });

  it("loads events and creates an event using the event API contract", async () => {
    const post = vi
      .spyOn(apiClient, "post")
      .mockResolvedValue({ data: event } as AxiosResponse);
    vi.spyOn(apiClient, "get").mockResolvedValue({
      data: [event],
    } as AxiosResponse);
    const user = userEvent.setup();
    renderPage();
    await user.click(
      screen.getByRole("button", { name: "Start admin session" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Late Night Jazz" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /create event/i }));
    await user.type(screen.getByLabelText("Event code"), "NEW-01");
    await user.type(screen.getByLabelText("Event name"), "Community Concert");
    await user.type(screen.getByLabelText("Venue"), "Town Hall");
    await user.type(screen.getByLabelText("Category"), "Music");
    await user.type(screen.getByLabelText("Starts at"), "2027-08-10T19:30");
    await user.type(screen.getByLabelText("Ticket price"), "25.50");
    await user.type(screen.getByLabelText("Available seats"), "80");
    await user.click(screen.getByRole("button", { name: "Save event" }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/events", {
        eventCode: "NEW-01",
        name: "Community Concert",
        venue: "Town Hall",
        category: "Music",
        startsAt: new Date("2027-08-10T19:30").toISOString(),
        ticketPrice: 25.5,
        seatsAvailable: 80,
      }),
    );
  });

  it("updates an event and adds seats through their respective endpoints", async () => {
    const put = vi
      .spyOn(apiClient, "put")
      .mockResolvedValue({ data: event } as AxiosResponse);
    const post = vi
      .spyOn(apiClient, "post")
      .mockResolvedValue({ data: event } as AxiosResponse);
    vi.spyOn(apiClient, "get").mockResolvedValue({
      data: [event],
    } as AxiosResponse);
    const user = userEvent.setup();
    renderPage();
    await user.click(
      screen.getByRole("button", { name: "Start admin session" }),
    );
    await screen.findByRole("heading", { name: "Late Night Jazz" });
    await user.click(
      screen.getByRole("button", { name: "Edit Late Night Jazz" }),
    );
    await user.clear(screen.getByLabelText("Event name"));
    await user.type(screen.getByLabelText("Event name"), "Jazz at Dusk");
    await user.click(screen.getByRole("button", { name: "Save event" }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith(
        "/events/event-1",
        expect.objectContaining({ name: "Jazz at Dusk" }),
      ),
    );

    await user.click(
      await screen.findByRole("button", {
        name: /add seats to late night jazz/i,
      }),
    );
    await user.type(screen.getByLabelText("Additional seats"), "5");
    await user.click(screen.getByRole("button", { name: "Add seats" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/events/event-1/add-seats", {
        seats: 5,
      }),
    );
  });

  it("requires confirmation before deleting an event", async () => {
    const remove = vi
      .spyOn(apiClient, "delete")
      .mockResolvedValue({ data: undefined } as AxiosResponse);
    vi.spyOn(apiClient, "get").mockResolvedValue({
      data: [event],
    } as AxiosResponse);
    const user = userEvent.setup();
    renderPage();
    await user.click(
      screen.getByRole("button", { name: "Start admin session" }),
    );
    await screen.findByRole("heading", { name: "Late Night Jazz" });
    await user.click(
      screen.getByRole("button", { name: "Delete Late Night Jazz" }),
    );
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    expect(remove).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Confirm deletion" }));
    await waitFor(() => expect(remove).toHaveBeenCalledWith("/events/event-1"));
  });
});

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AxiosResponse } from "axios";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../../lib/api-client";
import { AuthProvider } from "../auth/auth.context";
import { EventDetailsPage } from "./EventDetailsPage";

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

function renderDetails(eventId = "event-1") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter initialEntries={[`/events/${eventId}`]}>
          <Routes>
            <Route path="/events/:id" element={<EventDetailsPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe("event details page", () => {
  afterEach(() => vi.restoreAllMocks());

  it("shows the selected event details using the public upcoming event response", async () => {
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({
      data: [event],
    } as AxiosResponse);
    renderDetails();

    expect(
      await screen.findByRole("heading", { name: "Late Night Jazz" }),
    ).toBeInTheDocument();
    expect(screen.getByText("GIG-01")).toBeInTheDocument();
    expect(screen.getByText("The Green Room")).toBeInTheDocument();
    expect(screen.getByText("Music")).toBeInTheDocument();
    expect(screen.getByText("17 seats available")).toBeInTheDocument();
    expect(screen.getAllByText("125.50")).toHaveLength(2);
    expect(get).toHaveBeenCalledWith("/events");
  });

  it("shows a not-found state when the id is absent from upcoming events", async () => {
    vi.spyOn(apiClient, "get").mockResolvedValue({
      data: [event],
    } as AxiosResponse);
    renderDetails("missing-event");

    expect(
      await screen.findByRole("heading", { name: "Event not found." }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Back to events/ }),
    ).toHaveAttribute("href", "/events");
  });

  it("shows and retries a detail loading error", async () => {
    const user = userEvent.setup();
    const get = vi
      .spyOn(apiClient, "get")
      .mockResolvedValue({ data: [event] } as AxiosResponse)
      .mockRejectedValueOnce(new Error("offline"));
    renderDetails();

    expect(
      await screen.findByRole("heading", {
        name: "We couldn’t load this event.",
      }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", { name: "Late Night Jazz" }),
    ).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(2);
  });
});

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AxiosResponse } from "axios";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../../lib/api-client";
import { EventsPage } from "./EventsPage";

const events = [
  {
    id: "event-1",
    eventCode: "GIG-01",
    name: "Late Night Jazz",
    venue: "The Green Room",
    category: "Music",
    startsAt: "2027-06-15T19:30:00.000Z",
    ticketPrice: "125.50",
    seatsAvailable: 17,
  },
  {
    id: "event-2",
    eventCode: "ART-02",
    name: "Clay and Coffee",
    venue: "Studio 14",
    category: "Workshop",
    startsAt: "2027-06-20T10:00:00.000Z",
    ticketPrice: "60.00",
    seatsAvailable: 8,
  },
];

function LocationProbe() {
  const location = useLocation();
  return (
    <output data-testid="location">
      {location.pathname + location.search}
    </output>
  );
}

function renderEvents(initialEntry = "/events") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <EventsPage />
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("upcoming events listing and search", () => {
  afterEach(() => vi.restoreAllMocks());

  it("lists upcoming event summaries with venue, category, date, price, and seats", async () => {
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({
      data: events,
    } as AxiosResponse);
    renderEvents();

    const jazzCard = await screen.findByRole("article", {
      name: /Late Night Jazz/i,
    });
    expect(within(jazzCard).getByText("The Green Room")).toBeInTheDocument();
    expect(within(jazzCard).getByText("Music")).toBeInTheDocument();
    expect(
      within(jazzCard).getByText("17 seats available"),
    ).toBeInTheDocument();
    expect(within(jazzCard).getByText("125.50")).toBeInTheDocument();
    expect(
      within(jazzCard).getByRole("link", { name: /View details/ }),
    ).toHaveAttribute("href", "/events/event-1");
    expect(get).toHaveBeenCalledWith("/events");
  });

  it("applies text, category, date, and price filters through the API and shareable URL", async () => {
    const user = userEvent.setup();
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({
      data: events,
    } as AxiosResponse);
    renderEvents();

    await screen.findByText("Late Night Jazz");
    await user.type(screen.getByLabelText("Event name"), "Jazz");
    await user.type(screen.getByLabelText("Venue"), "Green");
    await user.selectOptions(screen.getByLabelText("Category"), "Music");
    await user.type(screen.getByLabelText("From"), "2027-06-15");
    await user.type(screen.getByLabelText("To"), "2027-06-20");
    await user.type(screen.getByLabelText("Minimum price"), "50");
    await user.type(screen.getByLabelText("Maximum price"), "150");
    await user.click(screen.getByRole("button", { name: /Search events/ }));

    await waitFor(() =>
      expect(get).toHaveBeenCalledWith("/events/search", {
        params: {
          name: "Jazz",
          venue: "Green",
          category: "Music",
          startDate: "2027-06-15T00:00:00.000Z",
          endDate: "2027-06-20T23:59:59.999Z",
          minPrice: 50,
          maxPrice: 150,
        },
      }),
    );
    const location = new URL(
      screen.getByTestId("location").textContent!,
      "http://app.test",
    );
    expect(location.pathname).toBe("/events");
    expect(location.searchParams.get("name")).toBe("Jazz");
    expect(location.searchParams.get("venue")).toBe("Green");
    expect(location.searchParams.get("category")).toBe("Music");
    expect(location.searchParams.get("startDate")).toBe("2027-06-15");
    expect(location.searchParams.get("endDate")).toBe("2027-06-20");
    expect(location.searchParams.get("minPrice")).toBe("50");
    expect(location.searchParams.get("maxPrice")).toBe("150");
  });

  it("restores shareable filter values from the URL", async () => {
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({
      data: events,
    } as AxiosResponse);
    renderEvents("/events?name=Jazz&venue=Green&minPrice=50");

    expect(await screen.findByText("Your matches")).toBeInTheDocument();
    expect(screen.getByLabelText("Event name")).toHaveValue("Jazz");
    expect(screen.getByLabelText("Venue")).toHaveValue("Green");
    expect(screen.getByLabelText("Minimum price")).toHaveValue(50);
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith("/events/search", {
        params: { name: "Jazz", venue: "Green", minPrice: 50 },
      }),
    );
  });

  it("shows a helpful empty state and clears URL filters", async () => {
    const user = userEvent.setup();
    vi.spyOn(apiClient, "get").mockResolvedValue({
      data: [],
    } as AxiosResponse);
    renderEvents("/events?category=Unlisted");

    expect(
      await screen.findByText("No events match those filters."),
    ).toBeInTheDocument();
    await user.click(
      screen.getAllByRole("button", { name: "Clear filters" })[0],
    );
    await waitFor(() =>
      expect(screen.getByTestId("location")).toHaveTextContent("/events"),
    );
  });

  it("rejects inverted ranges before sending a search request", async () => {
    const user = userEvent.setup();
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({
      data: events,
    } as AxiosResponse);
    renderEvents();

    await screen.findByText("Late Night Jazz");
    await user.type(screen.getByLabelText("From"), "2027-06-20");
    await user.type(screen.getByLabelText("To"), "2027-06-15");
    await user.click(screen.getByRole("button", { name: /Search events/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "End date must be on or after the start date.",
    );
    expect(get).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("location")).toHaveTextContent("/events");
  });
});

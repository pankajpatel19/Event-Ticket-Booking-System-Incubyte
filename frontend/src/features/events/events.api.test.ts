import type { AxiosResponse } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../../lib/api-client";
import {
  getEventById,
  getUpcomingEvents,
  searchUpcomingEvents,
} from "./events.api";

const eventResponse = {
  id: "event-1",
  eventCode: "GIG-01",
  name: "Late Night Jazz",
  venue: "The Green Room",
  category: "Music",
  startsAt: "2027-06-15T19:30:00.000Z",
  ticketPrice: "125.50",
  seatsAvailable: 17,
};

describe("event API integration", () => {
  afterEach(() => vi.restoreAllMocks());

  it("loads upcoming events and normalizes Prisma decimal prices", async () => {
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({
      data: [eventResponse],
    } as AxiosResponse);

    await expect(getUpcomingEvents()).resolves.toEqual([
      { ...eventResponse, ticketPrice: 125.5 },
    ]);
    expect(get).toHaveBeenCalledWith("/events");
  });

  it("maps frontend filters to the public search API query contract", async () => {
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({
      data: [eventResponse],
    } as AxiosResponse);
    const filters = {
      name: "jazz",
      venue: "green room",
      category: "Music",
      startDate: "2027-06-15",
      endDate: "2027-06-20",
      minPrice: "50",
      maxPrice: "150",
    };

    await searchUpcomingEvents(filters);

    expect(get).toHaveBeenCalledWith("/events/search", {
      params: {
        name: "jazz",
        venue: "green room",
        category: "Music",
        startDate: expect.any(String),
        endDate: expect.any(String),
        minPrice: 50,
        maxPrice: 150,
      },
    });
    const params = vi.mocked(get).mock.calls[0][1]?.params as Record<
      string,
      string | number
    >;
    expect(new Date(String(params.startDate)).toISOString()).toContain(
      "T00:00:00.000Z",
    );
    expect(new Date(String(params.endDate)).toISOString()).toContain(
      "T23:59:59.999Z",
    );
  });

  it("resolves details by id from the upcoming endpoint response", async () => {
    const get = vi.spyOn(apiClient, "get").mockResolvedValue({
      data: [eventResponse],
    } as AxiosResponse);

    await expect(getEventById("event-1")).resolves.toEqual({
      ...eventResponse,
      ticketPrice: 125.5,
    });
    expect(get).toHaveBeenCalledWith("/events");
  });
});

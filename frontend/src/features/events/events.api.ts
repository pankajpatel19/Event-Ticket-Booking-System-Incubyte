import { apiClient } from "../../lib/api-client";
import type { EventApiRecord, EventFilters, EventItem } from "./events.types";

function normalizeEvent(event: EventApiRecord): EventItem {
  const ticketPrice = Number(event.ticketPrice);
  if (!Number.isFinite(ticketPrice)) {
    throw new Error("The event API returned an invalid ticket price.");
  }
  return { ...event, ticketPrice };
}

export async function getUpcomingEvents(): Promise<EventItem[]> {
  const response = await apiClient.get<EventApiRecord[]>("/events");
  return response.data.map(normalizeEvent);
}

function dateBoundary(value: string, isEnd: boolean) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return `${value}T${isEnd ? "23:59:59.999" : "00:00:00.000"}Z`;
}

export async function searchUpcomingEvents(
  filters: EventFilters,
): Promise<EventItem[]> {
  const params: Record<string, string | number> = {};
  for (const field of ["name", "venue", "category"] as const) {
    const value = filters[field]?.trim();
    if (value) params[field] = value;
  }
  if (filters.startDate)
    params.startDate = dateBoundary(filters.startDate, false);
  if (filters.endDate) params.endDate = dateBoundary(filters.endDate, true);
  if (filters.minPrice) params.minPrice = Number(filters.minPrice);
  if (filters.maxPrice) params.maxPrice = Number(filters.maxPrice);

  const response = await apiClient.get<EventApiRecord[]>("/events/search", {
    params,
  });
  return response.data.map(normalizeEvent);
}

export async function getEventById(id: string): Promise<EventItem | null> {
  const events = await getUpcomingEvents();
  return events.find((event) => event.id === id) ?? null;
}

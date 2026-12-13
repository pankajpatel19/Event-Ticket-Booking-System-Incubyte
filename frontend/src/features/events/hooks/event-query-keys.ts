import type { EventFilters } from "../events.types";

export const eventQueryKeys = {
  upcoming: ["events", "upcoming"] as const,
  search: (filters: EventFilters) => ["events", "search", filters] as const,
};

import { useQuery } from "@tanstack/react-query";
import { searchUpcomingEvents } from "../events.api";
import type { EventFilters } from "../events.types";
import { eventQueryKeys } from "./event-query-keys";

export function useSearchEvents(filters: EventFilters, enabled: boolean) {
  return useQuery({
    queryKey: eventQueryKeys.search(filters),
    queryFn: () => searchUpcomingEvents(filters),
    enabled,
    staleTime: 60_000,
  });
}

import { useQuery } from "@tanstack/react-query";
import { getUpcomingEvents } from "../events.api";
import { eventQueryKeys } from "./event-query-keys";

export function useUpcomingEvents() {
  return useQuery({
    queryKey: eventQueryKeys.upcoming,
    queryFn: getUpcomingEvents,
    staleTime: 60_000,
  });
}

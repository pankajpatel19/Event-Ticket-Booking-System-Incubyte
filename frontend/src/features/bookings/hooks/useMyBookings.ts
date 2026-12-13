import { useQuery } from "@tanstack/react-query";
import { getMyBookings } from "../bookings.api";
import { bookingQueryKeys } from "./booking-query-keys";

export function useMyBookings() {
  return useQuery({ queryKey: bookingQueryKeys.me, queryFn: getMyBookings });
}

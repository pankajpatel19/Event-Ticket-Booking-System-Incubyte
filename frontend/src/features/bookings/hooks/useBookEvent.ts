import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createBooking } from "../bookings.api";
import type { BookingInput } from "../bookings.types";
import { bookingQueryKeys } from "./booking-query-keys";

export function useBookEvent(eventId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: BookingInput) => createBooking(eventId, input),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["events"] }),
        queryClient.invalidateQueries({ queryKey: bookingQueryKeys.all }),
      ]);
    },
  });
}

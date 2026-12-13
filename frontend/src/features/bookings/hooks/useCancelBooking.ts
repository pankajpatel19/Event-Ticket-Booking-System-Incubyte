import { useMutation, useQueryClient } from "@tanstack/react-query";
import { cancelBooking } from "../bookings.api";
import { bookingQueryKeys } from "./booking-query-keys";

export function useCancelBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: cancelBooking,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: bookingQueryKeys.me }),
        queryClient.invalidateQueries({ queryKey: ["events"] }),
      ]);
    },
  });
}

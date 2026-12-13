import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  addEventSeats,
  createEvent,
  deleteEvent,
  updateEvent,
} from "../events.api";
import type { EventMutationInput } from "../events.types";

export function useCreateEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createEvent,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["events"] }),
  });
}

export function useUpdateEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: EventMutationInput }) =>
      updateEvent(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["events"] }),
  });
}

export function useDeleteEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteEvent,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["events"] }),
  });
}

export function useAddEventSeats() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, seats }: { id: string; seats: number }) =>
      addEventSeats(id, seats),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["events"] }),
  });
}

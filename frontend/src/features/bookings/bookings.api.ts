import { apiClient } from "../../lib/api-client";
import type {
  BookingInput,
  BookingItem,
  BookingRecord,
} from "./bookings.types";

function normalizeBooking(booking: BookingRecord): BookingItem {
  const ticketPriceAtBooking = Number(booking.ticketPriceAtBooking);
  const totalPrice = Number(booking.totalPrice);
  if (!Number.isFinite(ticketPriceAtBooking) || !Number.isFinite(totalPrice)) {
    throw new Error("The booking API returned an invalid price.");
  }
  return { ...booking, ticketPriceAtBooking, totalPrice };
}

export async function createBooking(eventId: string, input: BookingInput) {
  const response = await apiClient.post<BookingRecord>(
    `/events/${eventId}/book`,
    input,
  );
  return normalizeBooking(response.data);
}

export async function getMyBookings(): Promise<BookingItem[]> {
  const response = await apiClient.get<BookingRecord[]>("/bookings/me");
  return response.data.map(normalizeBooking);
}

export async function cancelBooking(bookingId: string) {
  const response = await apiClient.post<BookingRecord>(
    `/bookings/${bookingId}/cancel`,
  );
  return normalizeBooking(response.data);
}

export type BookingRecord = {
  id: string;
  eventId: string;
  ticketCount: number;
  ticketPriceAtBooking: number | string;
  totalPrice: number | string;
  status: "CONFIRMED" | "CANCELLED";
  bookedAt: string;
  cancelledAt: string | null;
  event?: {
    id: string;
    eventCode: string;
    name: string;
    venue: string;
    category: string;
    startsAt: string;
  };
};

export type BookingItem = Omit<
  BookingRecord,
  "ticketPriceAtBooking" | "totalPrice"
> & {
  ticketPriceAtBooking: number;
  totalPrice: number;
};

export type BookingInput = { tickets: number };

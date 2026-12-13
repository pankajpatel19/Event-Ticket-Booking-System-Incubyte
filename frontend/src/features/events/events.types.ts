export type EventApiRecord = {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: number | string;
  seatsAvailable: number;
};

export type EventItem = Omit<EventApiRecord, "ticketPrice"> & {
  ticketPrice: number;
};

export type EventMutationInput = Omit<EventApiRecord, "id" | "ticketPrice"> & {
  ticketPrice: number;
};

export type EventFilters = {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: string;
  maxPrice?: string;
};

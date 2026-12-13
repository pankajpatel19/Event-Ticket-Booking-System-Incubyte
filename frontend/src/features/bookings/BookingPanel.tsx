import { useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { getAuthErrorMessage } from "../auth/auth-errors";
import { useAuth } from "../auth/use-auth";
import { formatPrice } from "../events/events.utils";
import type { EventItem } from "../events/events.types";
import { useBookEvent } from "./hooks/useBookEvent";

export function BookingPanel({ event }: { event: EventItem }) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const [tickets, setTickets] = useState(1);
  const booking = useBookEvent(event.id);
  const quantityValid =
    Number.isInteger(tickets) &&
    tickets >= 1 &&
    tickets <= event.seatsAvailable;

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!quantityValid || booking.isPending) return;
    booking.mutate({ tickets });
  }

  return (
    <section className="booking-panel" aria-labelledby="booking-heading">
      <div>
        <p className="eyebrow">Make it yours</p>
        <h2 id="booking-heading">Book tickets</h2>
      </div>
      {event.seatsAvailable < 1 ? (
        <p className="events-message" role="status">
          This event is sold out.
        </p>
      ) : (
        <form onSubmit={handleSubmit}>
          <label className="booking-quantity-label" htmlFor="ticket-quantity">
            Ticket quantity
          </label>
          <input
            id="ticket-quantity"
            aria-label="Ticket quantity"
            type="number"
            min={1}
            max={event.seatsAvailable}
            step={1}
            value={tickets}
            onChange={(e) => setTickets(Number(e.currentTarget.value))}
            disabled={booking.isPending}
          />
          <div className="booking-price-row">
            <span>Estimated total</span>
            <strong>
              {formatPrice(event.ticketPrice * (quantityValid ? tickets : 0))}
            </strong>
          </div>
          <p className="booking-price-note">
            Final price and availability are confirmed when your booking is
            processed.
          </p>
          {isAuthenticated ? (
            <button
              className="filter-submit booking-submit"
              type="submit"
              disabled={!quantityValid || booking.isPending}
            >
              {booking.isPending ? "Booking…" : "Book tickets"}
            </button>
          ) : (
            <Link
              className="filter-submit booking-submit"
              to="/login"
              state={{ from: location.pathname }}
            >
              Sign in to book
            </Link>
          )}
          {booking.isError && (
            <p className="form-alert" role="alert">
              {getAuthErrorMessage(booking.error)}
            </p>
          )}
          {booking.isSuccess && (
            <div className="booking-confirmation" role="status">
              <strong>Booking confirmed</strong>
              <span>
                {booking.data.ticketCount} ticket(s) · Total paid{" "}
                {formatPrice(booking.data.totalPrice)}
              </span>
              <Link to="/bookings">View My Bookings</Link>
            </div>
          )}
        </form>
      )}
    </section>
  );
}

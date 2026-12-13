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

  function adjustTickets(change: number) {
    setTickets((current) =>
      Math.max(1, Math.min(event.seatsAvailable, current + change)),
    );
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!quantityValid || booking.isPending) return;
    booking.mutate({ tickets });
  }

  return (
    <section className="booking-panel" aria-labelledby="booking-heading">
      <div className="booking-intro">
        <span className="booking-mark" aria-hidden="true">
          ✳
        </span>
        <p className="eyebrow">A good plan starts here</p>
        <h2 id="booking-heading">Make it a night to remember.</h2>
        <p className="booking-intro-copy">
          Choose your tickets and we’ll save your place at {event.name}.
        </p>
        <div className="booking-availability">
          <span className="availability-dot" aria-hidden="true" />
          {event.seatsAvailable < 1
            ? "Currently sold out"
            : event.seatsAvailable +
              " " +
              (event.seatsAvailable === 1 ? "seat" : "seats") +
              " currently available"}
        </div>
      </div>

      {event.seatsAvailable < 1 ? (
        <div className="booking-ticket-card booking-sold-out" role="status">
          <span className="booking-card-kicker">Ticket selection</span>
          <h3>This event is sold out</h3>
          <p>There are no tickets available to book right now.</p>
        </div>
      ) : (
        <form className="booking-ticket-card" onSubmit={handleSubmit}>
          <div className="booking-card-topline">
            <span className="booking-card-kicker">Ticket selection</span>
            <span className="booking-unit-price">
              {formatPrice(event.ticketPrice)} <small>each</small>
            </span>
          </div>

          <label className="booking-quantity-label" htmlFor="ticket-quantity">
            How many tickets?
          </label>
          <div className="ticket-quantity-control">
            <button
              type="button"
              aria-label="Decrease ticket quantity"
              disabled={tickets <= 1 || booking.isPending}
              onClick={() => adjustTickets(-1)}
            >
              −
            </button>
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
            <button
              type="button"
              aria-label="Increase ticket quantity"
              disabled={tickets >= event.seatsAvailable || booking.isPending}
              onClick={() => adjustTickets(1)}
            >
              +
            </button>
          </div>

          <div className="booking-price-breakdown">
            <span>
              {formatPrice(event.ticketPrice)} × {quantityValid ? tickets : 0}{" "}
              {tickets === 1 ? "ticket" : "tickets"}
            </span>
            <strong>
              {formatPrice(event.ticketPrice * (quantityValid ? tickets : 0))}
            </strong>
          </div>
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
              {booking.isPending ? "Booking…" : "Continue to book"}
              {!booking.isPending && <span aria-hidden="true">→</span>}
            </button>
          ) : (
            <Link
              className="filter-submit booking-submit"
              to="/login"
              state={{ from: location.pathname }}
            >
              Sign in to book <span aria-hidden="true">→</span>
            </Link>
          )}

          {booking.isError && (
            <p className="form-alert" role="alert">
              {getAuthErrorMessage(booking.error)}
            </p>
          )}
          {booking.isSuccess && (
            <div className="booking-confirmation" role="status">
              <span className="confirmation-icon" aria-hidden="true">
                ✓
              </span>
              <div>
                <strong>Booking confirmed</strong>
                <span>
                  {booking.data.ticketCount}{" "}
                  {booking.data.ticketCount === 1 ? "ticket" : "tickets"}{" "}
                  reserved · Total {formatPrice(booking.data.totalPrice)}
                </span>
                <Link to="/bookings">View My Bookings</Link>
              </div>
            </div>
          )}
        </form>
      )}
    </section>
  );
}

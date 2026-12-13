import { useState } from "react";
import { Link } from "react-router-dom";
import { getAuthErrorMessage } from "../auth/auth-errors";
import { formatEventDate, formatPrice } from "../events/events.utils";
import type { BookingItem } from "./bookings.types";
import { useCancelBooking } from "./hooks/useCancelBooking";
import { useMyBookings } from "./hooks/useMyBookings";

function isEventUpcoming(booking: BookingItem) {
  return (
    booking.event !== undefined && new Date(booking.event.startsAt) > new Date()
  );
}

export function MyBookingsPage() {
  const bookingsQuery = useMyBookings();
  const cancellation = useCancelBooking();
  const [pendingCancellation, setPendingCancellation] =
    useState<BookingItem | null>(null);

  function confirmCancellation() {
    if (!pendingCancellation || cancellation.isPending) return;
    cancellation.mutate(pendingCancellation.id, {
      onSuccess: () => setPendingCancellation(null),
    });
  }

  if (bookingsQuery.isPending) {
    return (
      <section className="bookings-page" role="status">
        Loading your bookings…
      </section>
    );
  }

  if (bookingsQuery.isError) {
    return (
      <section className="bookings-page">
        <div className="events-message events-error" role="alert">
          <h1>We couldn’t load your bookings.</h1>
          <p>{getAuthErrorMessage(bookingsQuery.error)}</p>
          <button type="button" onClick={() => void bookingsQuery.refetch()}>
            Try again
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="bookings-page">
      <header className="bookings-page-header">
        <div>
          <p className="eyebrow">YOUR PLANS</p>
          <h1>My bookings</h1>
          <p className="bookings-page-lede">
            Your tickets, event details, and booking updates in one place.
          </p>
        </div>
        <Link className="filter-submit" to="/events">
          <span aria-hidden="true">＋</span> Find an event
        </Link>
      </header>

      {cancellation.isError && (
        <p className="form-alert" role="alert">
          {getAuthErrorMessage(cancellation.error)}
        </p>
      )}

      {bookingsQuery.data.length === 0 ? (
        <div className="events-message events-empty">
          <span className="bookings-empty-mark" aria-hidden="true">
            ✳
          </span>
          <p className="eyebrow">A little inspiration</p>
          <h2>No bookings yet</h2>
          <p>
            Your next great night out is waiting. Book an event and your tickets
            will show up here.
          </p>
          <Link className="filter-submit" to="/events">
            Browse upcoming events <span aria-hidden="true">→</span>
          </Link>
        </div>
      ) : (
        <div className="booking-list">
          {bookingsQuery.data.map((booking) => (
            <article className="booking-card" key={booking.id}>
              <div className="booking-card-heading">
                <div>
                  <p className="eyebrow">
                    {booking.event?.category ?? "Event"} ·{" "}
                    {booking.event?.eventCode}
                  </p>
                  <h2>{booking.event?.name ?? "Event details unavailable"}</h2>
                </div>
                <span
                  className={`booking-status booking-status-${booking.status.toLowerCase()}`}
                >
                  {booking.status === "CONFIRMED" ? "Confirmed" : "Cancelled"}
                </span>
              </div>
              {booking.event && (
                <div className="booking-card-meta">
                  <span>{booking.event.venue}</span>
                  <span>{formatEventDate(booking.event.startsAt)}</span>
                  <span>
                    {booking.ticketCount}{" "}
                    {booking.ticketCount === 1 ? "ticket" : "tickets"}
                  </span>
                  <span>
                    Ticket price {formatPrice(booking.ticketPriceAtBooking)}
                  </span>
                  <strong>Total {formatPrice(booking.totalPrice)}</strong>
                </div>
              )}
              {booking.status === "CONFIRMED" && (
                <div className="booking-card-actions">
                  {isEventUpcoming(booking) ? (
                    <button
                      className="secondary-action"
                      type="button"
                      onClick={() => setPendingCancellation(booking)}
                    >
                      Cancel booking
                    </button>
                  ) : (
                    <span className="booking-cancel-note">
                      Cancellation is unavailable after the event starts.
                    </span>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {pendingCancellation && (
        <div className="dialog-backdrop">
          <section
            className="confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="cancel-heading"
            aria-describedby="cancel-description"
          >
            <h2 id="cancel-heading">Cancel this booking?</h2>
            <p id="cancel-description">
              Cancel {pendingCancellation.ticketCount} ticket(s) for{" "}
              {pendingCancellation.event?.name ?? "this event"}?
            </p>
            <div className="dialog-actions">
              <button
                className="secondary-action"
                type="button"
                disabled={cancellation.isPending}
                onClick={() => setPendingCancellation(null)}
              >
                Keep booking
              </button>
              <button
                className="danger-action"
                type="button"
                disabled={cancellation.isPending}
                onClick={confirmCancellation}
              >
                {cancellation.isPending
                  ? "Cancelling…"
                  : "Confirm cancellation"}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}

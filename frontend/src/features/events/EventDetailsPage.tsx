import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { getUpcomingEvents } from "./events.api";
import { formatEventDate, formatPrice } from "./events.utils";

export function EventDetailsPage() {
  const { id } = useParams();
  const eventsQuery = useQuery({
    queryKey: ["events", "upcoming"],
    queryFn: getUpcomingEvents,
    staleTime: 60_000,
  });

  if (eventsQuery.isPending) {
    return (
      <main className="event-detail-main">
        <div className="event-detail-loading" role="status">
          Loading event details…
        </div>
      </main>
    );
  }

  if (eventsQuery.isError) {
    return (
      <main className="event-detail-main">
        <Link className="back-to-events" to="/events">
          ← Back to events
        </Link>
        <section className="events-message events-error">
          <h1>We couldn’t load this event.</h1>
          <p>Check your connection and try again.</p>
          <button type="button" onClick={() => void eventsQuery.refetch()}>
            Try again
          </button>
        </section>
      </main>
    );
  }

  const event = eventsQuery.data.find((item) => item.id === id);
  if (!event) {
    return (
      <main className="event-detail-main">
        <Link className="back-to-events" to="/events">
          ← Back to events
        </Link>
        <section className="events-message events-empty">
          <span className="empty-spark" aria-hidden="true">
            ✳
          </span>
          <h1>Event not found.</h1>
          <p>This event may have started or is no longer available.</p>
          <Link className="filter-submit detail-back-button" to="/events">
            Browse upcoming events
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="event-detail-main">
      <Link className="back-to-events" to="/events">
        ← Back to events
      </Link>
      <article className="event-detail-card">
        <div className="detail-category-row">
          <span className="event-category">{event.category}</span>
          <span className="detail-event-code">{event.eventCode}</span>
        </div>
        <p className="eyebrow">The plan is taking shape</p>
        <h1>{event.name}</h1>
        <p className="detail-lede">
          Good company, a great venue, and a date on the calendar.
        </p>
        <div className="detail-information-grid">
          <div className="detail-information-item">
            <span className="detail-icon" aria-hidden="true">
              ◷
            </span>
            <span>
              <small>Date and time</small>
              <strong>{formatEventDate(event.startsAt)}</strong>
            </span>
          </div>
          <div className="detail-information-item">
            <span className="detail-icon" aria-hidden="true">
              ⌖
            </span>
            <span>
              <small>Venue</small>
              <strong>{event.venue}</strong>
            </span>
          </div>
          <div className="detail-information-item">
            <span className="detail-icon" aria-hidden="true">
              ◉
            </span>
            <span>
              <small>Ticket price</small>
              <strong>{formatPrice(event.ticketPrice)}</strong>
            </span>
          </div>
          <div className="detail-information-item">
            <span className="detail-icon" aria-hidden="true">
              ♧
            </span>
            <span>
              <small>Availability</small>
              <strong>{event.seatsAvailable} seats available</strong>
            </span>
          </div>
        </div>
        <div className="detail-bottom-note">
          <span>Keep this date open.</span>
          <Link to="/events">Explore more events</Link>
        </div>
      </article>
    </main>
  );
}

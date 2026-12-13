import { Link } from "react-router-dom";
import type { EventItem } from "./events.types";
import { formatEventDate, formatPrice } from "./events.utils";

export function EventCard({ event }: { event: EventItem }) {
  return (
    <article className="event-card" aria-labelledby={`event-title-${event.id}`}>
      <div className="event-card-topline">
        <span className="event-category">{event.category}</span>
        <span className="event-seats">
          {event.seatsAvailable} seats available
        </span>
      </div>
      <h2 id={`event-title-${event.id}`}>{event.name}</h2>
      <p className="event-venue">{event.venue}</p>
      <p className="event-date">{formatEventDate(event.startsAt)}</p>
      <div className="event-card-bottom">
        <span>
          <small>Ticket price</small>
          <strong>{formatPrice(event.ticketPrice)}</strong>
        </span>
        <Link to={`/events/${event.id}`} className="event-details-link">
          View details <span aria-hidden="true">↗</span>
        </Link>
      </div>
    </article>
  );
}

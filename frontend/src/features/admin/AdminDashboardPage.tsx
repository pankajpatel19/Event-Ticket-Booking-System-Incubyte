import { useState, type FormEvent } from "react";
import { getAuthErrorMessage } from "../auth/auth-errors";
import { useUpcomingEvents } from "../events/hooks/useUpcomingEvents";
import {
  useAddEventSeats,
  useCreateEvent,
  useDeleteEvent,
  useUpdateEvent,
} from "../events/hooks/useAdminEventMutations";
import type { EventItem, EventMutationInput } from "../events/events.types";
import { formatEventDate, formatPrice } from "../events/events.utils";

type DialogMode = "create" | "edit" | "seats" | "delete";

type EventFormState = {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: string;
  seatsAvailable: string;
};

const emptyForm: EventFormState = {
  eventCode: "",
  name: "",
  venue: "",
  category: "",
  startsAt: "",
  ticketPrice: "",
  seatsAvailable: "",
};

function localDateTime(value: string) {
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function minimumEventStart() {
  const nextMinute = Math.floor(Date.now() / 60_000) + 1;
  return localDateTime(new Date(nextMinute * 60_000).toISOString());
}

function eventFormValue(event?: EventItem | null): EventFormState {
  if (!event) return emptyForm;
  return {
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: localDateTime(event.startsAt),
    ticketPrice: String(event.ticketPrice),
    seatsAvailable: String(event.seatsAvailable),
  };
}

function toEventInput(form: EventFormState): EventMutationInput {
  return {
    eventCode: form.eventCode.trim(),
    name: form.name.trim(),
    venue: form.venue.trim(),
    category: form.category.trim(),
    startsAt: new Date(form.startsAt).toISOString(),
    ticketPrice: Number(form.ticketPrice),
    seatsAvailable: Number(form.seatsAvailable),
  };
}

function EventEditor({
  event,
  pending,
  error,
  minStart,
  onClose,
  onSave,
}: {
  event: EventItem | null;
  pending: boolean;
  error: unknown;
  minStart: string;
  onClose: () => void;
  onSave: (input: EventMutationInput) => void;
}) {
  const [form, setForm] = useState(() => eventFormValue(event));
  const [validationError, setValidationError] = useState("");

  function change(field: keyof EventFormState, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const price = Number(form.ticketPrice);
    const seats = Number(form.seatsAvailable);
    if (!Number.isFinite(price) || price < 0 || price > 99_999_999.99) {
      setValidationError("Enter a ticket price from 0 to 99,999,999.99.");
      return;
    }
    if (!Number.isInteger(seats) || seats < 0 || seats > 2_147_483_647) {
      setValidationError(
        "Available seats must be a whole number from 0 or more.",
      );
      return;
    }
    if (new Date(form.startsAt) <= new Date()) {
      setValidationError("Choose an event date and time in the future.");
      return;
    }
    setValidationError("");
    onSave(toEventInput(form));
  }

  return (
    <div className="dialog-backdrop">
      <section
        className="admin-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-form-heading"
      >
        <div className="admin-dialog-heading">
          <h2 id="event-form-heading">
            {event ? "Edit event" : "Create event"}
          </h2>
          <button
            className="icon-button"
            type="button"
            aria-label="Close event form"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <form className="admin-event-form" onSubmit={submit}>
          <label>
            Event code
            <input
              aria-label="Event code"
              required
              maxLength={50}
              value={form.eventCode}
              onChange={(e) => change("eventCode", e.currentTarget.value)}
            />
          </label>
          <label>
            Event name
            <input
              aria-label="Event name"
              required
              maxLength={200}
              value={form.name}
              onChange={(e) => change("name", e.currentTarget.value)}
            />
          </label>
          <label>
            Venue
            <input
              aria-label="Venue"
              required
              maxLength={200}
              value={form.venue}
              onChange={(e) => change("venue", e.currentTarget.value)}
            />
          </label>
          <label>
            Category
            <input
              aria-label="Category"
              required
              maxLength={100}
              value={form.category}
              onChange={(e) => change("category", e.currentTarget.value)}
            />
          </label>
          <label>
            Starts at
            <input
              aria-label="Starts at"
              type="datetime-local"
              required
              min={minStart}
              value={form.startsAt}
              onChange={(e) => change("startsAt", e.currentTarget.value)}
            />
          </label>
          <label>
            Ticket price
            <input
              aria-label="Ticket price"
              type="number"
              required
              min="0"
              max="99999999.99"
              step="0.01"
              value={form.ticketPrice}
              onChange={(e) => change("ticketPrice", e.currentTarget.value)}
            />
          </label>
          <label>
            Available seats
            <input
              aria-label="Available seats"
              type="number"
              required
              min="0"
              max="2147483647"
              step="1"
              value={form.seatsAvailable}
              onChange={(e) => change("seatsAvailable", e.currentTarget.value)}
            />
          </label>
          {Boolean(validationError || error) && (
            <p className="form-alert" role="alert">
              {validationError || getAuthErrorMessage(error)}
            </p>
          )}
          <div className="dialog-actions">
            <button
              className="secondary-action"
              type="button"
              disabled={pending}
              onClick={onClose}
            >
              Close
            </button>
            <button className="filter-submit" type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save event"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export function AdminDashboardPage() {
  const eventsQuery = useUpcomingEvents();
  const createEvent = useCreateEvent();
  const updateEvent = useUpdateEvent();
  const deleteEvent = useDeleteEvent();
  const addSeats = useAddEventSeats();
  const [mode, setMode] = useState<DialogMode | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [minStart, setMinStart] = useState("");
  const [seats, setSeats] = useState("");
  const [seatError, setSeatError] = useState("");
  const [seatMutationError, setSeatMutationError] = useState<unknown>(null);
  const activeMutation = mode === "create" ? createEvent : updateEvent;

  function closeDialog() {
    if (
      createEvent.isPending ||
      updateEvent.isPending ||
      deleteEvent.isPending ||
      addSeats.isPending
    )
      return;
    setMode(null);
    setSelectedEvent(null);
    setSeats("");
    setSeatError("");
    setSeatMutationError(null);
  }

  function submitEvent(input: EventMutationInput) {
    if (mode === "edit" && selectedEvent) {
      updateEvent.mutate(
        { id: selectedEvent.id, input },
        { onSuccess: closeDialog },
      );
    } else {
      createEvent.mutate(input, { onSuccess: closeDialog });
    }
  }

  function submitSeats(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const quantity = Number(seats);
    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 2_147_483_647
    ) {
      setSeatError("Enter a whole number of additional seats (at least 1).");
      return;
    }
    if (!selectedEvent) return;
    setSeatError("");
    setSeatMutationError(null);
    addSeats.mutate(
      { id: selectedEvent.id, seats: quantity },
      {
        onSuccess: closeDialog,
        onError: setSeatMutationError,
      },
    );
  }

  function confirmDelete() {
    if (!selectedEvent) return;
    deleteEvent.mutate(selectedEvent.id, { onSuccess: closeDialog });
  }

  return (
    <section className="admin-dashboard">
      <header className="admin-dashboard-header">
        <div>
          <p className="eyebrow">Administrator workspace</p>
          <h1>Event management</h1>
          <p>Manage event details, ticket prices, and seat inventory.</p>
        </div>
        <button
          className="filter-submit"
          type="button"
          onClick={() => {
            createEvent.reset();
            updateEvent.reset();
            setMinStart(minimumEventStart());
            setMode("create");
            setSelectedEvent(null);
          }}
        >
          Create event
        </button>
      </header>

      {eventsQuery.isPending && (
        <p className="admin-state" role="status">
          Loading events…
        </p>
      )}
      {eventsQuery.isError && (
        <div className="events-message events-error" role="alert">
          <h2>We couldn’t load events.</h2>
          <p>{getAuthErrorMessage(eventsQuery.error)}</p>
          <button type="button" onClick={() => void eventsQuery.refetch()}>
            Try again
          </button>
        </div>
      )}
      {eventsQuery.isSuccess && eventsQuery.data.length === 0 && (
        <div className="events-message events-empty">
          <h2>No upcoming events</h2>
          <p>Create an event to make it available for booking.</p>
        </div>
      )}
      {eventsQuery.data && eventsQuery.data.length > 0 && (
        <div className="admin-event-list">
          {eventsQuery.data.map((event) => (
            <article className="admin-event-card" key={event.id}>
              <div className="admin-event-summary">
                <p className="eyebrow">
                  {event.eventCode} · {event.category}
                </p>
                <h2>{event.name}</h2>
                <div className="admin-event-meta">
                  <span>{event.venue}</span>
                  <span>{formatEventDate(event.startsAt)}</span>
                  <span>{formatPrice(event.ticketPrice)} per ticket</span>
                  <span>{event.seatsAvailable} available</span>
                </div>
              </div>
              <div className="admin-event-actions">
                <button
                  className="secondary-action"
                  type="button"
                  aria-label={`Edit ${event.name}`}
                  onClick={() => {
                    updateEvent.reset();
                    setSelectedEvent(event);
                    setMinStart(minimumEventStart());
                    setMode("edit");
                  }}
                >
                  Edit
                </button>
                <button
                  className="secondary-action"
                  type="button"
                  aria-label={`Add seats to ${event.name}`}
                  onClick={() => {
                    setSelectedEvent(event);
                    setSeats("");
                    setMode("seats");
                  }}
                >
                  Add seats
                </button>
                <button
                  className="danger-action"
                  type="button"
                  aria-label={`Delete ${event.name}`}
                  onClick={() => {
                    deleteEvent.reset();
                    setSelectedEvent(event);
                    setMode("delete");
                  }}
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {(mode === "create" || mode === "edit") && (
        <EventEditor
          key={`${mode}-${selectedEvent?.id ?? "new"}`}
          event={mode === "edit" ? selectedEvent : null}
          pending={activeMutation.isPending}
          error={activeMutation.error}
          minStart={minStart}
          onClose={closeDialog}
          onSave={submitEvent}
        />
      )}

      {mode === "seats" && selectedEvent && (
        <div className="dialog-backdrop">
          <section
            className="admin-dialog admin-small-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-seats-heading"
          >
            <div className="admin-dialog-heading">
              <h2 id="add-seats-heading">Add seats to {selectedEvent.name}</h2>
              <button
                className="icon-button"
                type="button"
                aria-label="Close add seats form"
                onClick={closeDialog}
              >
                ×
              </button>
            </div>
            <form className="admin-event-form" onSubmit={submitSeats}>
              <label>
                Additional seats
                <input
                  aria-label="Additional seats"
                  type="number"
                  min="1"
                  max="2147483647"
                  step="1"
                  required
                  value={seats}
                  onChange={(e) => setSeats(e.currentTarget.value)}
                />
              </label>
              {Boolean(seatError || seatMutationError) && (
                <p className="form-alert" role="alert">
                  {seatError || getAuthErrorMessage(seatMutationError)}
                </p>
              )}
              <div className="dialog-actions">
                <button
                  className="secondary-action"
                  type="button"
                  disabled={addSeats.isPending}
                  onClick={closeDialog}
                >
                  Close
                </button>
                <button
                  className="filter-submit"
                  type="submit"
                  disabled={addSeats.isPending}
                >
                  {addSeats.isPending ? "Adding…" : "Add seats"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {mode === "delete" && selectedEvent && (
        <div className="dialog-backdrop">
          <section
            className="confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-heading"
            aria-describedby="delete-description"
          >
            <h2 id="delete-heading">Delete this event?</h2>
            <p id="delete-description">
              Delete {selectedEvent.name}? It will be removed from public event
              listings.
            </p>
            {deleteEvent.isError && (
              <p className="form-alert" role="alert">
                {getAuthErrorMessage(deleteEvent.error)}
              </p>
            )}
            <div className="dialog-actions">
              <button
                className="secondary-action"
                type="button"
                disabled={deleteEvent.isPending}
                onClick={closeDialog}
              >
                Keep event
              </button>
              <button
                className="danger-action"
                type="button"
                disabled={deleteEvent.isPending}
                onClick={confirmDelete}
              >
                {deleteEvent.isPending ? "Deleting…" : "Confirm deletion"}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}

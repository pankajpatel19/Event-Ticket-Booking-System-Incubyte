import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { getUpcomingEvents, searchUpcomingEvents } from "./events.api";
import { EventCard } from "./EventCard";
import { EventSearchForm } from "./EventSearchForm";
import type { EventFilters } from "./events.types";

const filterKeys = [
  "name",
  "venue",
  "category",
  "startDate",
  "endDate",
  "minPrice",
  "maxPrice",
] as const;

function getFilters(searchParams: URLSearchParams): EventFilters {
  return Object.fromEntries(
    filterKeys.flatMap((key) => {
      const value = searchParams.get(key)?.trim();
      return value ? [[key, value]] : [];
    }),
  );
}

const EMPTY_EVENTS: Awaited<ReturnType<typeof getUpcomingEvents>> = [];

export function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const searchString = searchParams.toString();
  const filters = getFilters(new URLSearchParams(searchString));
  const hasFilters = filterKeys.some((key) => Boolean(filters[key]));
  const upcomingQuery = useQuery({
    queryKey: ["events", "upcoming"],
    queryFn: getUpcomingEvents,
    staleTime: 60_000,
  });
  const filteredQuery = useQuery({
    queryKey: ["events", "search", filters],
    queryFn: () => searchUpcomingEvents(filters),
    enabled: hasFilters,
    staleTime: 60_000,
  });

  const activeQuery = hasFilters ? filteredQuery : upcomingQuery;
  const events = activeQuery.data ?? EMPTY_EVENTS;
  const categories = useMemo(
    () =>
      [
        ...new Set(
          (upcomingQuery.data ?? activeQuery.data ?? EMPTY_EVENTS).map(
            (event) => event.category,
          ),
        ),
      ].sort((a, b) => a.localeCompare(b)),
    [upcomingQuery.data, activeQuery.data],
  );

  function applyFilters(nextFilters: EventFilters) {
    const params = new URLSearchParams();
    for (const key of filterKeys) {
      const value = nextFilters[key]?.trim();
      if (value) params.set(key, value);
    }
    setSearchParams(params);
  }

  function clearFilters() {
    setSearchParams({});
  }

  return (
    <main className="events-main">
      <section className="events-intro">
        <p className="eyebrow">Find a date worth looking forward to</p>
        <div className="events-intro-row">
          <div>
            <h1>Find your next favorite thing.</h1>
            <p>Live music, new places, and good company start with a plan.</p>
          </div>
          <span className="events-count-badge">
            {activeQuery.isSuccess
              ? `${events.length} ${events.length === 1 ? "event" : "events"}`
              : "Upcoming events"}
          </span>
        </div>
      </section>

      <EventSearchForm
        key={searchParams.toString()}
        initialFilters={filters}
        categories={categories}
        onApply={applyFilters}
        onClear={clearFilters}
      />

      <section className="event-results" aria-live="polite">
        <div className="results-heading">
          <div>
            <p className="eyebrow">On the calendar</p>
            <h2>{hasFilters ? "Your matches" : "Coming up"}</h2>
          </div>
        </div>
        {activeQuery.isPending && (
          <div className="event-grid" aria-label="Loading events">
            {[0, 1, 2].map((item) => (
              <div className="event-card event-card-skeleton" key={item} />
            ))}
          </div>
        )}
        {activeQuery.isError && (
          <div className="events-message events-error" role="alert">
            <h3>We couldn’t load the events.</h3>
            <p>Check your connection and try again.</p>
            <button type="button" onClick={() => void activeQuery.refetch()}>
              Try again
            </button>
          </div>
        )}
        {activeQuery.isSuccess && events.length === 0 && (
          <div className="events-message events-empty">
            <span className="empty-spark" aria-hidden="true">
              ✳
            </span>
            <h3>
              {hasFilters
                ? "No events match those filters."
                : "Nothing on the calendar just yet."}
            </h3>
            <p>
              {hasFilters
                ? "Try a wider date or price range, or clear your filters to see all upcoming events."
                : "Check back soon for new ways to get together."}
            </p>
            {hasFilters && (
              <button type="button" onClick={clearFilters}>
                Clear filters
              </button>
            )}
          </div>
        )}
        {activeQuery.isSuccess && events.length > 0 && (
          <div className="event-grid">
            {events.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

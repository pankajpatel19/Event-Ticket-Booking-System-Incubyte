import { useState, type FormEvent } from "react";
import type { EventFilters } from "./events.types";

export function EventSearchForm({
  initialFilters,
  categories,
  onApply,
  onClear,
}: {
  initialFilters: EventFilters;
  categories: string[];
  onApply: (filters: EventFilters) => void;
  onClear: () => void;
}) {
  const [filters, setFilters] = useState<EventFilters>(initialFilters);
  const [validationError, setValidationError] = useState("");

  function update(field: keyof EventFilters, value: string) {
    setFilters((current) => ({ ...current, [field]: value }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidationError("");
    if (
      filters.startDate &&
      filters.endDate &&
      filters.startDate > filters.endDate
    ) {
      setValidationError("End date must be on or after the start date.");
      return;
    }
    const minPrice = filters.minPrice ? Number(filters.minPrice) : undefined;
    const maxPrice = filters.maxPrice ? Number(filters.maxPrice) : undefined;
    if (
      (minPrice !== undefined &&
        (!Number.isFinite(minPrice) || minPrice < 0)) ||
      (maxPrice !== undefined && (!Number.isFinite(maxPrice) || maxPrice < 0))
    ) {
      setValidationError("Enter a valid price of zero or more.");
      return;
    }
    if (
      minPrice !== undefined &&
      maxPrice !== undefined &&
      minPrice > maxPrice
    ) {
      setValidationError("Maximum price must be at least the minimum price.");
      return;
    }
    onApply(filters);
  }

  function handleClear() {
    setValidationError("");
    onClear();
  }

  return (
    <form className="event-filter-panel" onSubmit={handleSubmit}>
      <div className="event-filter-grid">
        <label className="filter-field filter-field-wide">
          <span>Event name</span>
          <input
            name="name"
            type="search"
            maxLength={200}
            placeholder="Search by event name"
            value={filters.name ?? ""}
            onChange={(event) => update("name", event.target.value)}
          />
        </label>
        <label className="filter-field filter-field-wide">
          <span>Venue</span>
          <input
            name="venue"
            type="search"
            maxLength={200}
            placeholder="Search by venue"
            value={filters.venue ?? ""}
            onChange={(event) => update("venue", event.target.value)}
          />
        </label>
        <label className="filter-field">
          <span>Category</span>
          <select
            name="category"
            value={filters.category ?? ""}
            onChange={(event) => update("category", event.target.value)}
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </label>
        <label className="filter-field">
          <span>From</span>
          <input
            name="startDate"
            type="date"
            value={filters.startDate ?? ""}
            onChange={(event) => update("startDate", event.target.value)}
          />
        </label>
        <label className="filter-field">
          <span>To</span>
          <input
            name="endDate"
            type="date"
            value={filters.endDate ?? ""}
            onChange={(event) => update("endDate", event.target.value)}
          />
        </label>
        <label className="filter-field">
          <span>Minimum price</span>
          <input
            name="minPrice"
            type="number"
            min="0"
            max="99999999.99"
            step="0.01"
            inputMode="decimal"
            placeholder="No minimum"
            value={filters.minPrice ?? ""}
            onChange={(event) => update("minPrice", event.target.value)}
          />
        </label>
        <label className="filter-field">
          <span>Maximum price</span>
          <input
            name="maxPrice"
            type="number"
            min="0"
            max="99999999.99"
            step="0.01"
            inputMode="decimal"
            placeholder="No maximum"
            value={filters.maxPrice ?? ""}
            onChange={(event) => update("maxPrice", event.target.value)}
          />
        </label>
      </div>
      {validationError && (
        <p className="filter-error" role="alert">
          {validationError}
        </p>
      )}
      <div className="filter-actions">
        <button className="filter-submit" type="submit">
          <span aria-hidden="true">⌕</span> Search events
        </button>
        <button className="filter-clear" type="button" onClick={handleClear}>
          Clear filters
        </button>
        <p>Use any combination of filters to find the right event.</p>
      </div>
    </form>
  );
}

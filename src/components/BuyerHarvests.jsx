import { useEffect, useState } from "react";
import { lagosAreas } from "../data/lagosAreas.js";
import { demoHarvestsKey, readDemoHarvests } from "../data/demoHarvests.js";
import { productCategories } from "../data/productCatalog.js";
import { formatQuantity } from "../utils/formatQuantity.js";
import "./BuyerHarvests.css";

function todayAsDateInput() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

function formatDate(value) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-NG", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function BuyerHarvests({ onBack }) {
  const [savedData, setSavedData] = useState(readDemoHarvests);
  const [filters, setFilters] = useState({
    search: "",
    category: "",
    location: "",
    availableDate: "",
  });
  const upcomingHarvests = savedData.harvests
    .filter((harvest) => harvest.availableDate >= todayAsDateInput())
    .sort((first, second) =>
      first.availableDate.localeCompare(second.availableDate),
    );
  const searchTerm = filters.search.trim().toLowerCase();
  const visibleHarvests = upcomingHarvests.filter((harvest) => {
    const matchesSearch = harvest.product.toLowerCase().includes(searchTerm);
    const matchesCategory =
      !filters.category || harvest.category === filters.category;
    const matchesLocation =
      !filters.location || harvest.location === filters.location;
    const matchesDate =
      !filters.availableDate || harvest.availableDate === filters.availableDate;

    return matchesSearch && matchesCategory && matchesLocation && matchesDate;
  });
  const hasFilters = Object.values(filters).some(Boolean);

  useEffect(() => {
    function refreshHarvests(event) {
      if (event.key !== demoHarvestsKey && event.key !== null) return;
      setSavedData(readDemoHarvests());
    }

    window.addEventListener("storage", refreshHarvests);
    return () => window.removeEventListener("storage", refreshHarvests);
  }, []);

  function updateFilter(event) {
    const { name, value } = event.target;
    setFilters((currentFilters) => ({ ...currentFilters, [name]: value }));
  }

  function clearFilters() {
    setFilters({ search: "", category: "", location: "", availableDate: "" });
  }

  return (
    <div className="buyer-harvests">
      <button className="buyer-harvests-back" type="button" onClick={onBack}>
        <span aria-hidden="true">←</span> Back to profile
      </button>

      <header className="buyer-harvests-heading">
        <span className="buyer-harvests-eyebrow">FARMER HARVEST SCHEDULE</span>
        <h2>Plan ahead for fresh produce</h2>
        <p>See what farmers across Lagos expect to harvest soon.</p>
      </header>

      {savedData.error ? (
        <p className="buyer-harvests-error" role="alert">{savedData.error}</p>
      ) : (
        <>
          <div className="buyer-harvests-filters" aria-label="Filter harvests">
            <label className="buyer-harvests-search">
              <span className="buyer-harvests-visually-hidden">
                Search by produce
              </span>
              <input
                autoComplete="off"
                name="search"
                onChange={updateFilter}
                placeholder="Search produce"
                type="search"
                value={filters.search}
              />
            </label>

            <label className="buyer-harvests-filter">
              <span className="buyer-harvests-visually-hidden">
                Filter by category
              </span>
              <select
                name="category"
                onChange={updateFilter}
                value={filters.category}
              >
                <option value="">All categories</option>
                {productCategories.map((category) => (
                  <option key={category.value} value={category.value}>
                    {category.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="buyer-harvests-filter">
              <span className="buyer-harvests-visually-hidden">
                Filter by Lagos location
              </span>
              <select
                name="location"
                onChange={updateFilter}
                value={filters.location}
              >
                <option value="">All Lagos locations</option>
                {lagosAreas.map((area) => (
                  <option key={area} value={area}>{area}</option>
                ))}
              </select>
            </label>

            <label className="buyer-harvests-date">
              <span className="buyer-harvests-visually-hidden">
                Filter by availability date
              </span>
              <input
                min={todayAsDateInput()}
                name="availableDate"
                onChange={updateFilter}
                type="date"
                value={filters.availableDate}
              />
            </label>
          </div>

          <div className="buyer-harvests-results" aria-live="polite">
            <strong>
              {visibleHarvests.length}{" "}
              {visibleHarvests.length === 1 ? "upcoming harvest" : "upcoming harvests"}
            </strong>
            {hasFilters && (
              <button type="button" onClick={clearFilters}>
                Clear filters
              </button>
            )}
          </div>

          {visibleHarvests.length > 0 ? (
            <div className="buyer-harvests-list">
              {visibleHarvests.map((harvest) => {
                const category = productCategories.find(
                  (item) => item.value === harvest.category,
                );

                return (
                  <article className="buyer-harvest-card" key={harvest.id}>
                    <div className="buyer-harvest-card-top">
                      <span>{category.label}</span>
                      <time dateTime={harvest.availableDate}>
                        {formatDate(harvest.availableDate)}
                      </time>
                    </div>
                    <h3>{harvest.product}</h3>
                    <p className="buyer-harvest-farmer">
                      Expected from {harvest.farmerName}
                    </p>
                    <dl>
                      <div>
                        <dt>Expected quantity</dt>
                        <dd>{formatQuantity(harvest.quantity, harvest.unit, harvest.product, harvest.category)}</dd>
                      </div>
                      <div>
                        <dt>Location</dt>
                        <dd>{harvest.location}, Lagos</dd>
                      </div>
                    </dl>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="buyer-harvests-empty">
              <h3>
                {upcomingHarvests.length === 0
                  ? "No upcoming harvests yet"
                  : "No harvests match these filters"}
              </h3>
              <p>
                {upcomingHarvests.length === 0
                  ? "Farmers' future availability dates will appear here."
                  : "Try another produce, category, location, or date."}
              </p>
              {upcomingHarvests.length > 0 && hasFilters && (
                <button type="button" onClick={clearFilters}>
                  Clear filters
                </button>
              )}
            </div>
          )}
        </>
      )}

      <p className="buyer-harvests-note">
        Expected harvest dates are not confirmed product listings.
      </p>
    </div>
  );
}

export default BuyerHarvests;

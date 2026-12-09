"use client";

import React, { useState } from "react";
import { INDIAN_FOODS, KITCHEN_SWAPS } from "@/lib/nutrition-data";

export default function NutritionPage() {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState(false);
  const INITIAL_LIMIT = 4;

  const filtered = INDIAN_FOODS.filter(f => {
    const matchCat = filter === "all" || (filter === "pro" && f.pro >= 15) || f.cat === filter;
    const q = search.trim().toLowerCase();
    const matchQ = !q || f.name.toLowerCase().includes(q) || f.note.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const shown = expanded || search.trim() ? filtered : filtered.slice(0, INITIAL_LIMIT);

  return (
    <div className="wrap">
      <section style={{ padding: "32px 0 64px" }}>
        <div className="fs-food-guide-wrap fs-reveal">
          <div className="fs-food-guide-header">
            <span className="eyebrow">Indian Nutrition Intelligence</span>
            <h2>High-Protein Indian Food &amp; Smart Swaps</h2>
            <p className="lead">
              Hitting your protein goals in India is straightforward when you know the numbers. Browse high-protein vegetarian, eggetarian and lean staples.
            </p>
          </div>

          <div className="fs-food-toolbar">
            <input
              type="search"
              className="search fs-food-search"
              placeholder="Search food, e.g. paneer, soya, dal..."
              aria-label="Search Indian foods"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            <div className="chips fs-food-filter-chips" role="group" aria-label="Filter food type">
              {[
                ["all", "All Foods (15)"],
                ["pro", "High Protein (≥15g)"],
                ["veg", "Pure Veg"],
                ["egg", "Eggs"],
                ["nonveg", "Non-Veg"],
                ["snack", "Healthy Snacks"]
              ].map(([id, label]) => (
                <button key={id} type="button" className={`chip${filter === id ? " active" : ""}`} onClick={() => setFilter(id)}>
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="fs-food-grid">
            {shown.length === 0 ? (
              <div className="card" style={{ gridColumn: "1/-1", textAlign: "center", padding: 32 }}>
                <p className="lead">No foods found matching &ldquo;{search}&rdquo;. Try soya, paneer, or egg.</p>
              </div>
            ) : (
              shown.map(item => (
                <div key={item.name} className="card fs-food-item">
                  <div className="fs-food-item-head">
                    <span className="fs-food-tag">{item.tag}</span>
                    <span className={`fs-food-cat-pill cat-${item.cat}`}>{item.cat.toUpperCase()}</span>
                  </div>
                  <h4>{item.name}</h4>
                  <p className="fs-food-note">{item.note}</p>
                  <div className="fs-food-macros">
                    <div className="fs-macro-chip pro">
                      <b>{item.pro}g</b>
                      <span>Protein</span>
                    </div>
                    <div className="fs-macro-chip">
                      <b>{item.kcal}</b>
                      <span>Calories</span>
                    </div>
                    <div className="fs-macro-chip">
                      <b>{item.carb}g</b>
                      <span>Carbs</span>
                    </div>
                    <div className="fs-macro-chip">
                      <b>{item.fat}g</b>
                      <span>Fats</span>
                    </div>
                  </div>
                  <div className="fs-food-footer">
                    <small>per 100g raw portion</small>
                    <span className="fs-food-eff">{Math.round((item.pro / item.kcal) * 100)}% protein efficiency</span>
                  </div>
                </div>
              ))
            )}
          </div>

          {filtered.length > INITIAL_LIMIT && !search.trim() && (
            <div className="fs-food-more-wrap" style={{ display: "flex", justifyContent: "center", marginTop: 20 }}>
              <button
                type="button"
                className="btn ghost fs-food-more-btn"
                style={{ padding: "10px 24px", fontSize: "0.9rem" }}
                onClick={() => setExpanded(v => !v)}
              >
                {expanded ? "Show Less ▴" : `View All ${filtered.length} Foods ▾`}
              </button>
            </div>
          )}

          <div className="fs-swaps-section">
            <h3>Smart Indian Kitchen Swaps for Fat Loss &amp; Health</h3>
            <div className="fs-swaps-grid">
              {KITCHEN_SWAPS.map(s => (
                <div key={s.bad} className="card fs-swap-card">
                  <div className="fs-swap-bad">
                    <span className="fs-swap-label bad">INSTEAD OF</span>
                    <p>{s.bad}</p>
                  </div>
                  <div className="fs-swap-arrow">&rarr;</div>
                  <div className="fs-swap-good">
                    <span className="fs-swap-label good">UPGRADE TO</span>
                    <p>
                      <strong>{s.good}</strong>
                    </p>
                  </div>
                  <div className="fs-swap-why">
                    <small>{s.why}</small>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ScanLine } from "lucide-react";
import { INDIAN_FOODS, KITCHEN_SWAPS } from "@/lib/nutrition-data";

type SortKey = "pro" | "kcal" | "ratio" | "name";

const FILTERS: [string, string][] = [
  ["all", "All"],
  ["veg", "Vegetarian"],
  ["egg", "Eggs"],
  ["nonveg", "Non-veg"],
  ["snack", "Snacks"]
];

export default function NutritionPage() {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("pro");
  const [dir, setDir] = useState<1 | -1>(-1);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const val = (f: (typeof INDIAN_FOODS)[number]) => (sort === "ratio" ? (f.pro * 100) / f.kcal : sort === "name" ? 0 : f[sort]);
    return INDIAN_FOODS.filter(f => (filter === "all" || f.cat === filter) && (!q || `${f.name} ${f.note} ${f.tag}`.toLowerCase().includes(q))).sort((a, b) =>
      sort === "name" ? a.name.localeCompare(b.name) * -dir : (val(a) - val(b)) * dir
    );
  }, [filter, search, sort, dir]);

  const maxPro = Math.max(...INDIAN_FOODS.map(f => f.pro));

  const th = (k: SortKey, label: string, num = true) => (
    <th
      className={num ? "n" : ""}
      aria-sort={sort === k ? (dir === -1 ? "descending" : "ascending") : "none"}
      onClick={() => (sort === k ? setDir(d => (d === 1 ? -1 : 1)) : (setSort(k), setDir(k === "name" ? 1 : -1)))}
      onKeyDown={e => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          sort === k ? setDir(d => (d === 1 ? -1 : 1)) : (setSort(k), setDir(k === "name" ? 1 : -1));
        }
      }}
      tabIndex={0}
      scope="col"
    >
      {label} {sort === k ? (dir === -1 ? "↓" : "↑") : ""}
    </th>
  );

  return (
    <div className="shell page">
      <div className="ph">
        <h1>Protein in Indian food</h1>
        <p className="lead">Per 100 g, cooked or as eaten. Tap a column to sort. Protein per 100 kcal shows which foods give the most protein for their calories.</p>
      </div>

      <div className="spread" style={{ flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
        <div className="cat-scroller" role="group" aria-label="Food type">
          {FILTERS.map(([k, l]) => (
            <button key={k} type="button" className="opt opt-sm" aria-pressed={filter === k} onClick={() => setFilter(k)}>
              {l}
            </button>
          ))}
        </div>
        <input className="input" style={{ maxWidth: 280 }} type="search" placeholder="Search, e.g. paneer" aria-label="Search foods" value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      <div className="data-table-wrap" style={{ marginBottom: 48 }}>
        <table className="food-table">
          <thead>
            <tr>
              {th("name", "Food", false)}
              {th("pro", "Protein g")}
              {th("kcal", "kcal")}
              {th("ratio", "Protein per 100 kcal")}
              <th className="n" scope="col">
                Carbs g
              </th>
              <th className="n" scope="col">
                Fat g
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(f => (
              <tr key={f.name}>
                <td>
                  <div className="fname">
                    {f.name} <span className="pill">{f.tag}</span>
                  </div>
                  <div className="fnote">{f.note}</div>
                </td>
                <td className="n">
                  <span className="pbar" style={{ width: Math.round((f.pro / maxPro) * 48) }} aria-hidden="true" />
                  {f.pro}
                </td>
                <td className="n">{f.kcal}</td>
                <td className="n">{((f.pro * 100) / f.kcal).toFixed(1)}</td>
                <td className="n">{f.carb}</td>
                <td className="n">{f.fat}</td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={6} className="muted" style={{ textAlign: "center", padding: 28 }}>
                  No food matches. Try another word.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <section aria-labelledby="swap-h">
        <div className="sec-head spread">
          <h2 id="swap-h">Easy kitchen swaps</h2>
          <Link href="/scanner" className="btn btn-quiet btn-sm">
            <ScanLine size={16} /> Scan your meal
          </Link>
        </div>
        <div className="panel">
          {KITCHEN_SWAPS.map(s => (
            <div key={s.bad} className="swap">
              <span className="from">{s.bad.replace(" · ", ", ")}</span>
              <ArrowRight size={20} aria-label="swap for" />
              <span className="to">{s.good.replace(" · ", ", ")}</span>
              <span className="why">{s.why}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

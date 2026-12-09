"use client";

import CalculatorWidget from "@/components/CalculatorWidget";

export default function CalculatorPage() {
  return (
    <div className="wrap">
      <section style={{ padding: "28px 0 64px" }} className="fs-reveal">
        <CalculatorWidget />
      </section>
    </div>
  );
}

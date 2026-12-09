"use client";

import CalculatorWidget from "@/components/CalculatorWidget";

export default function CalculatorPage() {
  return (
    <div className="shell page">
      <div className="ph">
        <h1>Body calculator</h1>
        <p className="lead">Daily calories, protein, BMI with Asian cut-offs, and heart-rate zones. Move the sliders, the numbers update as you go.</p>
      </div>
      <CalculatorWidget />
    </div>
  );
}

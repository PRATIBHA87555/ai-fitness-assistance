import React from "react";

/** FitSaathi mark: an indigo tile with a marigold progress arc and a figure mid-stride. */
export function BrandMark({ size = 32, className = "brand-mark" }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="18" fill="#2A2F8F" />
      <path d="M14 42a20 20 0 0 1 36-12" fill="none" stroke="#F2A31B" strokeWidth="6" strokeLinecap="round" />
      <circle cx="40" cy="17" r="5.5" fill="#fff" />
      <path
        d="M33 26l-7 9 7 4-4 12M33 26l7 7 7-2M29 51"
        fill="none"
        stroke="#fff"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Wordmark() {
  return (
    <>
      <BrandMark />
      <span>FitSaathi</span>
    </>
  );
}

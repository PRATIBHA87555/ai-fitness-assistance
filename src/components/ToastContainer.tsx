"use client";

import React from "react";
import { useApp } from "@/context/AppContext";

export default function ToastContainer() {
  const { toasts } = useApp();
  if (!toasts.length) return null;

  return (
    <div className="fs-toast-stack">
      {toasts.map(t => (
        <div key={t.id} className={`fs-toast fs-toast-${t.type} fs-toast-in`}>
          <span className="fs-toast-ico">{t.icon}</span>
          <span className="fs-toast-msg">{t.msg}</span>
        </div>
      ))}
    </div>
  );
}

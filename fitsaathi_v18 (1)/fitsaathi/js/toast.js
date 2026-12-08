/* FitSaathi Toast Notification System: sleek, non-intrusive feedback */
(()=>{
  let box = null;
  function init() {
    if (box) return box;
    box = document.createElement("div");
    box.className = "fs-toast-container";
    box.setAttribute("role", "status");
    box.setAttribute("aria-live", "polite");
    document.body.appendChild(box);
    return box;
  }

  window.FSToast = {
    show(message, icon = "✓", type = "good", duration = 3200) {
      const container = init();
      const toast = document.createElement("div");
      toast.className = `fs-toast fs-toast-${type}`;
      toast.innerHTML = `<span class="fs-toast-ico">${icon}</span><span class="fs-toast-txt">${message}</span>`;
      container.appendChild(toast);
      
      requestAnimationFrame(() => {
        toast.classList.add("fs-toast-in");
      });

      setTimeout(() => {
        toast.classList.remove("fs-toast-in");
        toast.classList.add("fs-toast-out");
        setTimeout(() => toast.remove(), 350);
      }, duration);
    }
  };

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    });
  }
})();


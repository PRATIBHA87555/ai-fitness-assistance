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

  // Floating Back-to-Top button across all pages
  document.addEventListener("DOMContentLoaded", () => {
    if (document.getElementById("fsScrollTop")) return;
    const topBtn = document.createElement("button");
    topBtn.id = "fsScrollTop";
    topBtn.type = "button";
    topBtn.className = "fs-scroll-top";
    topBtn.setAttribute("aria-label", "Scroll back to top");
    topBtn.title = "Back to top";
    topBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 15l-6-6-6 6"/></svg><span>Top</span>`;
    document.body.appendChild(topBtn);

    const onScroll = () => {
      topBtn.classList.toggle("visible", window.scrollY > 300);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    topBtn.onclick = () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
  });
})();


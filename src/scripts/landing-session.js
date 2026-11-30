(() => {
  const key = "bba-landing-entered";
  const rememberEntry = document.documentElement.dataset.landingPersistence === "true" &&
    location.origin === document.documentElement.dataset.productionOrigin;
  let stored = false;
  if (rememberEntry) {
    try { stored = localStorage.getItem(key) === "1"; } catch { /* Storage may be disabled. */ }
    try { stored = stored || sessionStorage.getItem(key) === "1"; } catch { /* Keep existing session flags as a fallback. */ }
  }
  const navigation = performance.getEntriesByType("navigation")[0];
  // Memory survives Astro navigation; persistent state is production-only.
  const entered = Boolean(window.__bbaLanding?.entered || (rememberEntry && (stored || history.state?.bbaLandingEntered)));
  const isHome = location.pathname === "/" || document.documentElement.dataset.previewHome === "true";
  const show = !entered && isHome && !location.hash && navigation?.type !== "back_forward";
  window.__bbaLanding = {
    entered: entered || !show,
    enter() {
      this.entered = true;
      if (!rememberEntry) return;
      try { localStorage.setItem(key, "1"); } catch { /* Session/history remain useful. */ }
      try { sessionStorage.setItem(key, "1"); } catch { /* Memory/history remain useful. */ }
      // Do not create a partial state before ClientRouter initialises its index.
      try {
        if (Number.isFinite(history.state?.index)) history.replaceState({ ...history.state, bbaLandingEntered: true }, "");
      } catch { /* Restricted history must not prevent entry. */ }
    },
  };
  document.documentElement.toggleAttribute("data-bba-landing", show);
  if (show) document.documentElement.setAttribute("data-bba-landing", "open");
  else window.__bbaLanding.enter();
  if (!window.__bbaLandingNavigationBound) {
    window.__bbaLandingNavigationBound = true;
    document.addEventListener("astro:page-load", () => {
      if (window.__bbaLanding.entered) window.__bbaLanding.enter();
    });
    document.addEventListener("astro:before-swap", (event) => {
      window.__bbaLanding.enter();
      event.newDocument.documentElement.removeAttribute("data-bba-landing");
    });
  }
})();

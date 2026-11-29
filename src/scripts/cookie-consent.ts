type CookiePreference = "accepted" | "rejected";

type ConsentWindow = Window & {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  __bbaCookieConsentListenerBound?: boolean;
  [key: `ga-disable-${string}`]: boolean | undefined;
};

// One lifetime per browser document, including Astro's client-side navigations.
export function initCookieConsent() {
  const consentWindow = window as unknown as ConsentWindow;
  if (consentWindow.__bbaCookieConsentListenerBound) return;
  consentWindow.__bbaCookieConsentListenerBound = true;

  const preferenceCookie = "bba_cookie_consent";
  const preferenceMaxAge = 60 * 60 * 24 * 180;
  let analyticsStarted = false;
  let stopping = false;
  let analyticsScript: HTMLScriptElement | undefined;
  const measurementId = document.documentElement.dataset.googleAnalyticsId?.trim() ?? "";

  const readPreference = (): CookiePreference | undefined => {
    const value = document.cookie.split(";").map((entry) => entry.trim())
      .find((entry) => entry.startsWith(`${preferenceCookie}=`))?.split("=")[1];
    return value === "accepted" || value === "rejected" ? value : undefined;
  };

  const writePreference = (preference: CookiePreference) => {
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${preferenceCookie}=${preference}; Max-Age=${preferenceMaxAge}; Path=/; SameSite=Lax${secure}`;
  };

  const clearAnalyticsCookies = () => {
    const names = document.cookie.split(";").map((entry) => entry.trim().split("=")[0])
      .filter((name) => /^(_ga(?:_|$)|_gid$|_gat(?:_|$)|_gac_)/.test(name));
    const hostname = window.location.hostname;
    const rootDomain = hostname.replace(/^www\./, "");
    for (const name of names) {
      for (const domain of ["", `; Domain=${hostname}`, `; Domain=.${rootDomain}`]) {
        document.cookie = `${name}=; Max-Age=0; Path=/${domain}; SameSite=Lax`;
      }
    }
  };

  const disableAnalytics = () => {
    if (measurementId) consentWindow[`ga-disable-${measurementId}`] = true;
    // Discard commands still waiting for gtag.js if consent is withdrawn while loading.
    consentWindow.dataLayer?.splice(0);
    clearAnalyticsCookies();
    if (analyticsStarted && !stopping) {
      stopping = true;
      analyticsScript?.remove();
      // Removing a script cannot unload its listeners/timers. Reload with the saved
      // rejection to completely unload GA; the disable flag blocks unload beacons.
      window.location.reload();
    }
  };

  const loadAnalytics = () => {
    const config = document.documentElement.dataset;
    if (stopping || analyticsStarted || config.analyticsEnabled !== "true" ||
      window.location.origin !== config.productionOrigin || !/^G-[A-Z0-9]+$/.test(measurementId)) return;

    analyticsStarted = true;
    consentWindow[`ga-disable-${measurementId}`] = false;
    consentWindow.dataLayer = consentWindow.dataLayer ?? [];
    // Use the standard gtag arguments object, as expected by Google's queue.
    consentWindow.gtag = function () { consentWindow.dataLayer!.push(arguments); };
    consentWindow.gtag("consent", "default", {
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
    consentWindow.gtag("js", new Date());
    // Enhanced measurement owns both the initial and History API page views.
    // Never reconfigure on astro:page-load or send manual page_view events.
    consentWindow.gtag("config", measurementId, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      cookie_path: "/",
    });
    analyticsScript = document.createElement("script");
    analyticsScript.async = true;
    analyticsScript.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
    analyticsScript.dataset.bbaGoogleAnalytics = "true";
    document.head.appendChild(analyticsScript);
  };

  const setup = () => {
    const banner = document.querySelector<HTMLElement>("[data-cookie-banner]");
    const preference = readPreference();
    // Also stop on a route without a banner if saved consent has expired/changed.
    if (preference !== "accepted") disableAnalytics();
    if (preference === "accepted") loadAnalytics();
    if (!banner) return;
    banner.classList.toggle("hidden", Boolean(preference));

    banner.querySelectorAll<HTMLButtonElement>("[data-cookie-choice]").forEach((button) => {
      if (button.dataset.cookieBound === "true") return;
      button.dataset.cookieBound = "true";
      button.addEventListener("click", () => {
        const nextPreference = button.dataset.cookieChoice;
        if (nextPreference !== "accepted" && nextPreference !== "rejected") return;
        writePreference(nextPreference);
        banner.classList.add("hidden");
        if (nextPreference === "accepted" && readPreference() === "accepted") loadAnalytics();
        else disableAnalytics();
      });
    });

    document.querySelectorAll<HTMLButtonElement>("[data-cookie-settings]").forEach((button) => {
      if (button.dataset.cookieBound === "true") return;
      button.dataset.cookieBound = "true";
      button.addEventListener("click", () => {
        banner.classList.remove("hidden");
        banner.querySelector<HTMLButtonElement>("[data-cookie-choice]")?.focus();
      });
    });
  };

  document.addEventListener("astro:page-load", setup);
  // Recheck consent changed in another tab, or while the document was in bfcache.
  window.addEventListener("focus", setup);
  window.addEventListener("pageshow", setup);
  setup();
}

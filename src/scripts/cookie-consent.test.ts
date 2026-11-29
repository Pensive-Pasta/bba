import assert from "node:assert/strict";
import test from "node:test";
import { initCookieConsent } from "./cookie-consent.ts";
import { resolveDeployment } from "../lib/deployment.ts";

const origin = "https://www.wearebba.co.uk";
const id = "G-BFFV43RLQZ";

class Element extends EventTarget {
  dataset: Record<string, string> = {};
  classes = new Set(["hidden"]);
  classList = {
    add: (name: string) => this.classes.add(name),
    remove: (name: string) => this.classes.delete(name),
    toggle: (name: string, force: boolean) => force ? this.classes.add(name) : this.classes.delete(name),
  };
  children: Element[] = [];
  focused = false;
  removed = false;
  src = "";
  async = false;
  querySelectorAll() { return this.children; }
  querySelector() { return this.children[0]; }
  focus() { this.focused = true; }
  remove() { this.removed = true; }
  click() { this.dispatchEvent(new Event("click")); }
}

function browser(options: { preference?: string; origin?: string; enabled?: boolean; blockedCookies?: boolean; hideBanner?: boolean } = {}) {
  const cookies = new Map<string, string>();
  if (options.preference) cookies.set("bba_cookie_consent", options.preference);
  const writes: string[] = [], scripts: Element[] = [];
  let reloads = 0;
  const location = Object.assign(new URL(options.origin ?? origin), { reload() { reloads++; } });
  const window: any = Object.assign(new EventTarget(), { location });
  let banner: Element | undefined;
  let accept: Element, reject: Element, settings: Element;
  const mount = () => {
    banner = new Element();
    accept = new Element(); accept.dataset.cookieChoice = "accepted";
    reject = new Element(); reject.dataset.cookieChoice = "rejected";
    settings = new Element();
    banner.children = [reject, accept];
  };
  mount();
  if (options.hideBanner) banner = undefined;
  const config = new Element();
  config.dataset = { googleAnalyticsId: id, analyticsEnabled: String(options.enabled ?? true), productionOrigin: origin };
  const document = Object.assign(new EventTarget(), {
    documentElement: config,
    querySelector: () => banner,
    querySelectorAll: () => [settings],
    createElement: () => new Element(),
    head: { appendChild(script: Element) { scripts.push(script); } },
  });
  // Model cookie writes separately from the visible cookie header.
  Object.defineProperty(document, "cookie", {
    get: () => [...cookies].map(([name, value]) => `${name}=${value}`).join("; "),
    set: (value: string) => {
      writes.push(value);
      if (options.blockedCookies) return;
      const [name, content] = value.split(";")[0].split("=");
      if (value.includes("Max-Age=0")) cookies.delete(name);
      else cookies.set(name, content);
    },
  });
  for (const [key, value] of Object.entries({ window, document })) {
    Object.defineProperty(globalThis, key, { configurable: true, value });
  }
  initCookieConsent();
  const commands = () => (window.dataLayer ?? []).map((args: any) => Array.from(args) as any[]);
  return {
    window, document, cookies, writes, scripts, commands,
    get banner() { return banner!; }, get accept() { return accept; }, get reject() { return reject; }, get settings() { return settings; },
    get reloads() { return reloads; },
    navigate(path: string, hideBanner = false) {
      location.pathname = path;
      mount();
      if (hideBanner) banner = undefined;
      document.dispatchEvent(new Event("astro:page-load"));
    },
  };
}

test("first-time or invalid saved preference shows the existing banner without loading or queuing GA", () => {
  for (const preference of [undefined, "invalid"]) {
    const env = browser({ preference });
    assert.equal(env.banner.classes.has("hidden"), false);
    assert.equal(env.scripts.length, 0);
    assert.equal(env.window.gtag, undefined);
    assert.equal(env.window.dataLayer, undefined);
    assert.equal(env.window[`ga-disable-${id}`], true);
    env.navigate("/work/copper-house/");
    assert.equal(env.scripts.length, 0);
  }
});

test("explicit acceptance saves the existing secure 180-day cookie and loads/configures GA once", () => {
  const env = browser();
  env.accept.click();
  assert.equal(env.cookies.get("bba_cookie_consent"), "accepted");
  assert.ok(env.writes.includes("bba_cookie_consent=accepted; Max-Age=15552000; Path=/; SameSite=Lax; Secure"));
  assert.equal(env.banner.classes.has("hidden"), true);
  assert.equal(env.scripts.length, 1);
  assert.equal(env.scripts[0].src, `https://www.googletagmanager.com/gtag/js?id=${id}`);
  assert.equal(env.scripts[0].async, true);
  assert.equal(env.window[`ga-disable-${id}`], false);
  assert.deepEqual(env.commands().map((command: any[]) => command[0]), ["consent", "js", "config"]);
  assert.equal(env.commands()[0][2].analytics_storage, "granted");
  assert.equal(env.commands()[0][2].ad_storage, "denied");
  assert.equal(env.commands()[2][1], id);
  assert.equal(env.commands()[2][2].allow_google_signals, false);
  assert.equal(env.commands()[2][2].send_page_view, undefined);
  env.accept.click();
  initCookieConsent();
  env.document.dispatchEvent(new Event("astro:page-load"));
  assert.equal(env.scripts.length, 1);
  assert.equal(env.commands().length, 3);
});

test("rejecting optional cookies never loads GA and returning rejected visitors stay rejected", () => {
  const env = browser();
  env.reject.click();
  assert.equal(env.cookies.get("bba_cookie_consent"), "rejected");
  assert.equal(env.scripts.length, 0);
  assert.equal(env.reloads, 0);
  const returning = browser({ preference: env.cookies.get("bba_cookie_consent") });
  assert.equal(returning.banner.classes.has("hidden"), true);
  assert.equal(returning.scripts.length, 0);
  returning.settings.click();
  assert.equal(returning.banner.classes.has("hidden"), false);
  assert.equal(returning.reject.focused, true);
  returning.accept.click();
  assert.equal(returning.scripts.length, 1);
});

test("returning accepted visitors initialise once across Astro routes, back navigation and replaced script nodes", () => {
  const env = browser({ preference: "accepted" });
  assert.equal(env.banner.classes.has("hidden"), true);
  assert.equal(env.scripts.length, 1);
  env.scripts[0].remove(); // Astro may remove the dynamic head node; the library stays in memory.
  for (const path of ["/work/", "/work/copper-house/", "/studio/", "/work/copper-house/", "/work/"]) {
    env.navigate(path);
    initCookieConsent();
  }
  env.navigate("/initial-project-brief/", true);
  assert.equal(env.scripts.length, 1);
  assert.equal(env.commands().filter((command: any[]) => command[0] === "config").length, 1);
  assert.equal(env.commands().some((command: any[]) => command[0] === "event"), false);
  env.navigate("/work/");
  env.settings.click();
  assert.equal(env.banner.classes.has("hidden"), false);
});

test("withdrawal disables GA synchronously, clears GA cookies/queued commands and reloads without reinitialising", () => {
  const env = browser({ preference: "accepted" });
  for (const name of ["_ga", "_ga_BFFV43RLQZ", "_gid", "_gat", "_gat_example", "_gac_example", "essential"]) env.cookies.set(name, "value");
  env.settings.click();
  env.reject.click(); // Includes withdrawal before the async tag has finished loading.
  assert.equal(env.window[`ga-disable-${id}`], true);
  assert.equal(env.cookies.get("bba_cookie_consent"), "rejected");
  assert.deepEqual([...env.cookies.keys()].sort(), ["bba_cookie_consent", "essential"]);
  assert.ok(env.writes.some((value) => value.startsWith("_ga=;") && value.includes("Domain=.wearebba.co.uk")));
  assert.ok(env.writes.some((value) => value.startsWith("_ga=;") && value.includes("Domain=www.wearebba.co.uk")));
  assert.ok(env.writes.some((value) => value.startsWith("_ga=;") && !value.includes("Domain=")));
  assert.equal(env.commands().length, 0);
  assert.equal(env.scripts[0].removed, true);
  assert.equal(env.reloads, 1);
  env.navigate("/work/");
  assert.equal(env.scripts.length, 1);
  assert.equal(env.reloads, 1);
  assert.equal(browser({ preference: "rejected" }).scripts.length, 0);
});

test("expired or externally withdrawn consent stops an active document on focus/pageshow/navigation", () => {
  for (const trigger of ["focus", "pageshow", "navigate"]) {
    const env = browser({ preference: "accepted" });
    env.cookies.delete("bba_cookie_consent");
    if (trigger === "navigate") env.navigate("/initial-project-brief/", true);
    else env.window.dispatchEvent(new Event(trigger));
    assert.equal(env.window[`ga-disable-${id}`], true);
    assert.equal(env.reloads, 1);
  }
});

test("both the deployment context and the exact production origin are required even with saved consent", () => {
  assert.equal(resolveDeployment({ PUBLIC_PRODUCTION_SITE_URL: origin, CONTEXT: "production" }).allowAnalytics, true);
  for (const context of [undefined, "deploy-preview", "branch-deploy", "preview-server", "development", "staging"]) {
    const deployment = resolveDeployment({ PUBLIC_PRODUCTION_SITE_URL: origin, CONTEXT: context });
    assert.equal(deployment.allowAnalytics, false);
    const env = browser({ preference: "accepted", enabled: deployment.allowAnalytics });
    env.accept.click();
    assert.equal(env.scripts.length, 0);
    assert.equal(env.window.gtag, undefined);
  }
  assert.equal(resolveDeployment({ PUBLIC_PRODUCTION_SITE_URL: origin, CONTEXT: "production", NETLIFY_PREVIEW_SERVER: "true" }).allowAnalytics, false);
  assert.equal(resolveDeployment({ PUBLIC_PRODUCTION_SITE_URL: "https://other.example", CONTEXT: "production" }).allowAnalytics, false);
  for (const url of ["http://localhost:4321", "https://staging.wearebba.co.uk", "https://example.netlify.app", "https://wearebba.co.uk", `${origin}:444`]) {
    const env = browser({ preference: "accepted", origin: url });
    env.accept.click();
    assert.equal(env.scripts.length, 0);
  }
  assert.equal(browser({ preference: "accepted", enabled: false }).scripts.length, 0);
});

test("blocked preference storage fails closed", () => {
  const env = browser({ blockedCookies: true });
  env.accept.click();
  assert.equal(env.scripts.length, 0);
  assert.equal(env.window.gtag, undefined);
});

test("the shared layout respects saved consent on direct routes that omit the banner", () => {
  assert.equal(browser({ preference: "accepted", hideBanner: true }).scripts.length, 1);
  assert.equal(browser({ preference: "rejected", hideBanner: true }).scripts.length, 0);
  assert.equal(browser({ hideBanner: true }).scripts.length, 0);
});

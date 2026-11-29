import assert from "node:assert/strict";
import test from "node:test";
import { initHeroVideo } from "./hero-video.ts";

class Element extends EventTarget {
  dataset: Record<string, string> = {};
  classes = new Set(["opacity-0"]);
  classList = {
    add: (name: string) => { this.classes.add(name); },
    remove: (name: string) => { this.classes.delete(name); },
  };
  attributes = new Map<string, string>();
  textContent = "";
  hidden = true;
  setAttribute(name: string, value: string) { this.attributes.set(name, value); }
  hasAttribute(name: string) { return this.attributes.has(name); }
  removeAttribute(name: string) { this.attributes.delete(name); }
}

class Video extends Element {
  currentSrc = "";
  readyState = 0;
  paused = true;
  muted = false;
  error = null;
  rejectPlayback = false;
  sources = [{ src: "desktop.mp4", remove: () => { this.sources = []; } }];
  set src(value: string) { this.setAttribute("src", value); }
  querySelector() { return this.sources[0]; }
  querySelectorAll() { return this.sources; }
  pause() { this.paused = true; this.dispatchEvent(new Event("pause")); }
  load() { this.readyState = 0; }
  async play() {
    if (this.rejectPlayback) throw new Error("Autoplay blocked");
    this.paused = false;
  }
}

function environment({ blocked = false, reducedMotion = false, iconControls = false } = {}) {
  const video = new Video(), button = new Element();
  if (iconControls) {
    button.setAttribute("data-hero-icon-controls", "");
    button.textContent = "icons";
  }
  video.rejectPlayback = blocked;
  const desktop = Object.assign(new EventTarget(), { matches: true });
  const reduced = Object.assign(new EventTarget(), { matches: reducedMotion });
  const document = Object.assign(new EventTarget(), { hidden: false });
  const root = Object.assign(new Element(), {
    querySelector: (selector: string) => selector === "video" ? video : button,
  });
  root.dataset.desktopVideo = "desktop.mp4";
  for (const [key, value] of Object.entries({
    window: {}, document,
    matchMedia: (query: string) => query.includes("reduced-motion") ? reduced : desktop,
  })) Object.defineProperty(globalThis, key, { configurable: true, value });
  const dispose = initHeroVideo(root as unknown as HTMLElement)!;
  return { video, button, root, desktop, reduced, document, dispose };
}

test("the photograph remains visible until a video frame is ready, then video fades in", () => {
  const env = environment();
  assert.equal(env.video.classes.has("opacity-0"), true);
  env.video.dispatchEvent(new Event("playing"));
  assert.equal(env.video.classes.has("opacity-0"), true);
  env.video.readyState = 2;
  env.video.dispatchEvent(new Event("playing"));
  assert.equal(env.video.classes.has("opacity-0"), false);
  env.dispose();
});

test("blocked autoplay retains the photograph even when video data has loaded; manual play can reveal it", async () => {
  const env = environment({ blocked: true });
  await Promise.resolve();
  env.video.readyState = 2;
  env.video.dispatchEvent(new Event("loadeddata"));
  assert.equal(env.video.classes.has("opacity-0"), true);
  assert.equal(env.button.hidden, false);
  assert.equal(env.button.textContent, "Play video");
  env.video.rejectPlayback = false;
  env.button.dispatchEvent(new Event("click"));
  env.video.dispatchEvent(new Event("playing"));
  assert.equal(env.video.classes.has("opacity-0"), false);
  env.dispose();
});

test("video failure restores the photograph and reduced motion never reveals video", () => {
  const env = environment();
  env.video.readyState = 2;
  env.video.dispatchEvent(new Event("playing"));
  env.video.dispatchEvent(new Event("error"));
  assert.equal(env.video.classes.has("opacity-0"), true);
  assert.equal(env.root.dataset.videoFallback, "true");
  env.dispose();

  const reduced = environment({ reducedMotion: true });
  reduced.video.readyState = 2;
  reduced.video.dispatchEvent(new Event("playing"));
  assert.equal(reduced.video.classes.has("opacity-0"), true);
  assert.equal(reduced.button.hidden, true);
  reduced.dispose();
});

test("navigation removes playback listeners and hides any previous video frame", () => {
  const env = environment();
  env.video.readyState = 2;
  env.video.dispatchEvent(new Event("playing"));
  env.document.dispatchEvent(new Event("astro:before-swap"));
  assert.equal(env.video.classes.has("opacity-0"), true);
  assert.equal(env.root.dataset.videoReady, undefined);
  env.video.readyState = 2;
  env.video.paused = false;
  env.video.dispatchEvent(new Event("playing"));
  assert.equal(env.video.classes.has("opacity-0"), true);
});

test("project controls preserve icons and toggle playback with accessible action labels", () => {
  const env = environment({ iconControls: true });
  assert.equal(env.button.attributes.get("data-playing"), "true");
  assert.equal(env.button.attributes.get("aria-label"), "Pause background video");
  const click = new Event("click");
  let stopped = false;
  click.stopPropagation = () => { stopped = true; };
  env.button.dispatchEvent(click);
  assert.equal(stopped, true);
  assert.equal(env.video.paused, true);
  assert.equal(env.button.attributes.get("data-playing"), "false");
  assert.equal(env.button.attributes.get("aria-label"), "Play background video");
  env.button.dispatchEvent(new Event("click"));
  assert.equal(env.video.paused, false);
  assert.equal(env.button.attributes.get("data-playing"), "true");
  assert.equal(env.button.attributes.get("aria-label"), "Pause background video");
  assert.equal(env.button.textContent, "icons");
  env.dispose();
});

test("project click and tap feedback expires, survives pointerleave and clears on navigation", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const env = environment({ iconControls: true });
  env.button.dispatchEvent(new Event("click"));
  env.button.dispatchEvent(new Event("click"));
  assert.equal(env.button.hasAttribute("data-feedback"), true);
  env.button.dispatchEvent(Object.assign(new Event("pointerleave"), { pointerType: "touch" }));
  assert.equal(env.button.hasAttribute("data-feedback"), true);
  t.mock.timers.tick(900);
  assert.equal(env.button.hasAttribute("data-feedback"), false);
  assert.equal(env.button.attributes.get("data-playing"), "true");
  env.button.dispatchEvent(new Event("click"));
  env.button.dispatchEvent(Object.assign(new Event("pointerleave"), { pointerType: "mouse" }));
  assert.equal(env.button.hasAttribute("data-feedback"), true);
  t.mock.timers.tick(900);
  assert.equal(env.button.hasAttribute("data-feedback"), false);
  assert.equal(env.button.attributes.get("data-playing"), "false");
  env.button.dispatchEvent(new Event("click"));
  env.document.dispatchEvent(new Event("astro:before-swap"));
  assert.equal(env.button.hasAttribute("data-feedback"), false);
  t.mock.timers.tick(900);
});

test("project controls follow responsive sources, including a video at only one breakpoint", () => {
  const env = environment({ iconControls: true });
  env.desktop.matches = false;
  env.desktop.dispatchEvent(new Event("change"));
  assert.equal(env.button.hidden, true);
  assert.equal(env.video.paused, true);
  env.root.dataset.mobileVideo = "mobile.mp4";
  env.desktop.dispatchEvent(new Event("change"));
  assert.equal(env.button.hidden, false);
  assert.equal(env.video.attributes.get("src"), "mobile.mp4");
  assert.equal(env.button.attributes.get("data-playing"), "true");
  delete env.root.dataset.desktopVideo;
  env.desktop.matches = true;
  env.desktop.dispatchEvent(new Event("change"));
  assert.equal(env.button.hidden, true);
  assert.equal(env.video.paused, true);
  env.dispose();
});

import assert from "node:assert/strict";
import test from "node:test";

// Exercise the actual custom element without a browser dependency or YouTube requests.
class Element extends EventTarget {
  dataset: Record<string, string> = {};
  nodes = new Map<string, Element>();
  children: Element[] = [];
  hidden = false;
  focused = false;
  tagName = "";
  src = "";
  title = "";
  allow = "";
  allowFullscreen = false;
  referrerPolicy = "";
  querySelector(selector: string) { return selector === "iframe" ? this.children.find((node) => node.tagName === "iframe") : this.nodes.get(selector); }
  replaceChildren(...nodes: Element[]) { this.children = nodes; }
  focus() { this.focused = true; }
  click() { this.dispatchEvent(new Event("click")); }
}
const registry = new Map<string, any>();
const created: Element[] = [];
Object.defineProperty(globalThis, "HTMLElement", { configurable: true, value: Element });
Object.defineProperty(globalThis, "customElements", { configurable: true, value: {
  get: (name: string) => registry.get(name), define: (name: string, ctor: unknown) => registry.set(name, ctor),
} });
Object.defineProperty(globalThis, "document", { configurable: true, value: {
  createElement(tagName: string) { const node = new Element(); node.tagName = tagName; created.push(node); return node; },
} });
await import("./youtube-video.ts");

function embed(id = "7RHrlLThTTo") {
  const host = new (registry.get("bba-youtube"))();
  host.dataset = { videoId: id, videoTitle: "Project tour" };
  const frame = new Element(), load = new Element(), stop = new Element();
  stop.hidden = true;
  frame.children = [load];
  host.nodes = new Map([["[data-youtube-frame]", frame], ["[data-youtube-load]", load], ["[data-youtube-stop]", stop]]);
  host.connectedCallback();
  return { host, frame, load, stop };
}

test("no player is created before explicit activation; instances load independently", () => {
  const start = created.length;
  const first = embed(), second = embed();
  assert.equal(created.length, start);
  first.load.click();
  const iframe = first.frame.children[0];
  assert.equal(created.length, start + 1);
  assert.equal(iframe.src, "https://www.youtube-nocookie.com/embed/7RHrlLThTTo?autoplay=1&playsinline=1&rel=0");
  assert.equal(iframe.title, "Project tour");
  assert.equal(iframe.allowFullscreen, true);
  assert.equal(iframe.focused, true);
  assert.equal(first.stop.hidden, false);
  assert.deepEqual(second.frame.children, [second.load]);
  first.load.click();
  assert.equal(created.length, start + 1);
  second.load.click();
  assert.equal(created.length, start + 2);
});

test("stop unloads only its player, returns keyboard focus and requires fresh activation", () => {
  const first = embed(), second = embed();
  first.load.click(); second.load.click();
  first.stop.click();
  assert.deepEqual(first.frame.children, [first.load]);
  assert.equal(first.stop.hidden, true);
  assert.equal(first.load.focused, true);
  assert.equal(second.frame.children[0].tagName, "iframe");
  first.load.click();
  assert.equal(first.frame.children[0].tagName, "iframe");
});

test("Astro disconnect cleans up players and listeners; reconnection binds once", () => {
  const video = embed();
  video.host.connectedCallback();
  video.load.click();
  video.host.disconnectedCallback();
  assert.deepEqual(video.frame.children, [video.load]);
  video.load.click();
  assert.deepEqual(video.frame.children, [video.load]);
  video.host.connectedCallback();
  const start = created.length;
  video.load.click();
  assert.equal(created.length, start + 1);
});

test("invalid IDs fail closed even if the DOM is edited", () => {
  const video = embed('bad\" onload=alert(1)');
  const start = created.length;
  video.load.click();
  assert.equal(created.length, start);
});

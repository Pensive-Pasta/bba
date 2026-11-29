class BbaYouTube extends HTMLElement {
  private controller?: AbortController;
  private reset?: () => void;

  connectedCallback() {
    if (this.controller) return;
    const videoId = this.dataset.videoId;
    const frame = this.querySelector<HTMLElement>("[data-youtube-frame]");
    const load = this.querySelector<HTMLButtonElement>("[data-youtube-load]");
    const stop = this.querySelector<HTMLButtonElement>("[data-youtube-stop]");
    if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId) || !frame || !load || !stop) return;
    this.controller = new AbortController();
    const { signal } = this.controller;
    this.reset = () => {
      frame.replaceChildren(load);
      stop.hidden = true;
    };

    load.addEventListener("click", () => {
      if (frame.querySelector("iframe")) return;
      // This per-video choice never reads or changes the analytics preference.
      const iframe = document.createElement("iframe");
      iframe.src = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&playsinline=1&rel=0`;
      iframe.title = this.dataset.videoTitle || "YouTube video";
      iframe.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = "strict-origin-when-cross-origin";
      frame.replaceChildren(iframe);
      stop.hidden = false;
      iframe.focus();
    }, { signal });

    stop.addEventListener("click", () => {
      this.reset?.();
      load.focus();
    }, { signal });
  }

  disconnectedCallback() {
    this.reset?.();
    this.reset = undefined;
    this.controller?.abort();
    this.controller = undefined;
  }
}

// Connects independently for every embed, including Astro ClientRouter swaps.
if (!customElements.get("bba-youtube")) customElements.define("bba-youtube", BbaYouTube);

export {};

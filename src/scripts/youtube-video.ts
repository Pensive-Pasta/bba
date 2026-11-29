class BbaYouTube extends HTMLElement {
  private controller?: AbortController;
  private reset?: () => void;

  connectedCallback() {
    if (this.controller) return;
    const videoId = this.dataset.videoId;
    const thumbnail = this.querySelector<HTMLElement>("[data-youtube-thumbnail]");
    const player = this.querySelector<HTMLElement>("[data-youtube-player]");
    const panel = this.querySelector<HTMLElement>("[data-youtube-consent]");
    const load = this.querySelector<HTMLButtonElement>("[data-youtube-load]");
    const accept = this.querySelector<HTMLButtonElement>("[data-youtube-accept]");
    const cancel = this.querySelector<HTMLButtonElement>("[data-youtube-cancel]");
    if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId) ||
      !thumbnail || !player || !panel || !load || !accept || !cancel) return;
    this.controller = new AbortController();
    const { signal } = this.controller;
    const isPlaying = () => Boolean(player.querySelector("iframe"));
    const closePanel = () => {
      panel.hidden = true;
      load.hidden = false;
      load.setAttribute("aria-expanded", "false");
    };
    const showPanel = () => {
      if (isPlaying()) return;
      panel.hidden = false;
      load.hidden = true;
      load.setAttribute("aria-expanded", "true");
      accept.focus();
    };
    const dismiss = () => { closePanel(); load.focus(); };
    this.reset = () => {
      player.replaceChildren();
      player.hidden = true;
      thumbnail.hidden = false;
      closePanel();
    };

    load.addEventListener("click", showPanel, { signal });
    cancel.addEventListener("click", dismiss, { signal });
    this.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || panel.hidden) return;
      event.preventDefault();
      dismiss();
    }, { signal });

    accept.addEventListener("click", () => {
      if (panel.hidden || isPlaying()) return;
      // Consent applies only to this player and never changes analytics preferences.
      const iframe = document.createElement("iframe");
      iframe.src = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&playsinline=1&rel=0`;
      iframe.title = this.dataset.videoTitle || "YouTube video";
      iframe.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = "strict-origin-when-cross-origin";
      player.replaceChildren(iframe);
      thumbnail.hidden = true;
      player.hidden = false;
      closePanel();
      iframe.focus();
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

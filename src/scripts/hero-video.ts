// Keep the still underneath until playback has submitted a frame to the compositor.
// Older browsers fall back to `playing` plus an available current frame.
export function setupVideoReveal(video: HTMLVideoElement, signal: AbortSignal, canReveal: () => boolean) {
  let frame: number | undefined;
  const cancelFrame = () => {
    if (frame !== undefined) video.cancelVideoFrameCallback(frame);
    frame = undefined;
  };
  const hide = () => {
    cancelFrame();
    video.classList.add("opacity-0");
  };
  const ready = () => !signal.aborted && canReveal() && !video.paused && video.readyState >= 2;
  const reveal = () => {
    frame = undefined;
    if (ready()) video.classList.remove("opacity-0");
  };
  video.addEventListener("playing", () => {
    cancelFrame();
    if (!ready()) return;
    if (typeof video.requestVideoFrameCallback === "function") frame = video.requestVideoFrameCallback(reveal);
    else reveal();
  }, { signal });
  video.addEventListener("pause", cancelFrame, { signal });
  video.addEventListener("emptied", hide, { signal });
  signal.addEventListener("abort", hide, { once: true });
  return hide;
}

// Astro 7.0's ClientRouter adopts DOMParser-created media without initialising
// its media stack in some browsers. Re-create only the swapped hero video in
// the live document, before initHeroVideo attaches any listeners.
// https://github.com/withastro/astro/pull/17603
export function prepareSwappedHeroVideo() {
  const video = document.querySelector<HTMLVideoElement>("[data-hero-media] video");
  if (!video) return;
  const fresh = document.createElement("video");
  for (const attribute of video.attributes) fresh.setAttribute(attribute.name, attribute.value);
  fresh.innerHTML = video.innerHTML;
  video.replaceWith(fresh);
}

// Adopt the browser-selected source; keep one video across responsive changes.
export function initHeroVideo(root: HTMLElement) {
  const video = root.querySelector<HTMLVideoElement>("video");
  const button = root.querySelector<HTMLButtonElement>("[data-hero-playback]");
  if (!video || !button || root.dataset.videoReady) return;
  root.dataset.videoReady = "true";
  // Also cover native <source> selection, which bypasses the src assignment below.
  video.muted = true;

  const events = new AbortController();
  const options = { signal: events.signal };
  const desktop = matchMedia("(min-width: 768px)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const expectedSource = () => reduced.matches ? "" :
    (desktop.matches ? root.dataset.desktopVideo : root.dataset.mobileVideo) || "";
  let selected = video.currentSrc || Array.from(video.querySelectorAll("source"))
    .find((source) => source.src === expectedSource())?.src || "";
  let inView = !("IntersectionObserver" in window);
  let userPaused = false;
  let blocked = false;
  let generation = 0;
  const iconControls = button.hasAttribute("data-hero-icon-controls");
  let feedbackTimer: ReturnType<typeof setTimeout> | undefined;
  const hideVideo = setupVideoReveal(video, events.signal, () =>
    Boolean(selected) && !reduced.matches && !root.dataset.videoFallback &&
    inView && !document.hidden && !userPaused && !blocked);

  function clearFeedback() {
    clearTimeout(feedbackTimer);
    button!.removeAttribute("data-feedback");
  }

  function label() {
    const playing = !video!.paused;
    if (iconControls) button!.setAttribute("data-playing", String(playing));
    else button!.textContent = playing ? "Pause video" : "Play video";
    button!.setAttribute("aria-label", playing ? "Pause background video" : "Play background video");
  }

  function unload() {
    generation++;
    video!.pause();
    hideVideo();
    const hasSource = video!.hasAttribute("src") || Boolean(video!.querySelector("source"));
    video!.removeAttribute("src");
    video!.querySelectorAll("source").forEach((source) => source.remove());
    if (hasSource) {
      video!.load();
    }
  }

  async function play() {
    if (!selected || reduced.matches || userPaused || blocked || !inView || document.hidden) return;
    if (!video!.paused) return;
    const attempt = generation;
    if (!video!.hasAttribute("src") && !video!.querySelector("source")) {
      video!.src = selected;
    }
    try {
      await video!.play();
    } catch {
      if (attempt !== generation) return;
      // Autoplay rejection keeps the photograph visible and a Play button.
      blocked = true;
      hideVideo();
      label();
    }
  }

  function update() {
    const next = expectedSource();
    if (next !== selected) {
      unload();
      selected = next;
      blocked = false;
      delete root.dataset.videoFallback;
    }
    button!.hidden = !selected;
    if (!inView || document.hidden || userPaused || !selected) {
      generation++;
      video!.pause();
    } else void play();
    label();
  }

  video.addEventListener("playing", () => {
    // A late event after a resize/preference change must not reveal stale media.
    if (!selected || reduced.matches || !inView || document.hidden || userPaused) {
      video.pause();
      return;
    }
    label();
  }, options);
  video.addEventListener("pause", label, options);
  function showFallback() {
    if (!selected) return;
    blocked = true;
    root.dataset.videoFallback = "true";
    unload();
    label();
  }
  video.addEventListener("error", (event) => {
    if (event.target !== video && (event.target as HTMLSourceElement).src !== selected) return;
    showFallback();
  }, { ...options, capture: true });
  button.addEventListener("click", (event) => {
    if (iconControls) {
      event.stopPropagation();
      clearFeedback();
      button.setAttribute("data-feedback", "");
      feedbackTimer = setTimeout(clearFeedback, 900);
    }
    userPaused = !video.paused;
    if (userPaused) {
      generation++;
      video.pause();
    }
    else {
      blocked = false;
      delete root.dataset.videoFallback;
      void play();
    }
    label();
  }, options);
  desktop.addEventListener("change", update, options);
  reduced.addEventListener("change", update, options);
  document.addEventListener("visibilitychange", update, options);

  const observer = "IntersectionObserver" in window ? new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    update();
  }) : undefined;
  observer?.observe(root);
  const dispose = () => {
    clearFeedback();
    observer?.disconnect();
    events.abort();
    unload();
    delete root.dataset.videoReady;
  };
  document.addEventListener("astro:before-swap", dispose, { once: true, signal: events.signal });
  // A cached failed response can arrive before the component script runs.
  if (video.error && selected) showFallback();
  update();
  return dispose;
}

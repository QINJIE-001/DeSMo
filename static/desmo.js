const mediaPath = "static/desmo/";

function markSelection(buttons, selected) {
  for (const button of buttons) {
    button.setAttribute("aria-pressed", String(button === selected));
  }
}

function loadClip(video, filename) {
  video.poster = mediaPath + filename + ".jpg";
  video.src = mediaPath + filename + ".mp4";
}

function playClip(video) {
  video.play().catch(() => {
    // Native controls remain available if autoplay is blocked.
  });
}

const caseButtons = document.querySelectorAll("[data-case]");
const comparisons = document.querySelectorAll("video[data-method]");
for (const button of caseButtons) {
  button.addEventListener("click", () => {
    const name = button.dataset.case;
    markSelection(caseButtons, button);
    for (const video of comparisons) {
      loadClip(video, name + "-" + video.dataset.method);
      playClip(video);
    }
  });
}

const showcase = document.querySelector(".showcase");
const showcaseShell = document.querySelector(".showcase-shell");
const showcaseScrollbar = document.querySelector(".showcase-scrollbar");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const showcaseGroup = document.createElement("div");
showcaseGroup.className = "showcase-group";
showcaseGroup.append(...showcase.children);
showcase.append(showcaseGroup);

// The second identical group makes the wrap back to the first imperceptible.
const showcaseCopy = showcaseGroup.cloneNode(true);
showcaseCopy.setAttribute("aria-hidden", "true");
for (const element of showcaseCopy.querySelectorAll("video, a, button, [tabindex]")) {
  element.setAttribute("tabindex", "-1");
}
showcase.append(showcaseCopy);

let cycleWidth = showcaseGroup.getBoundingClientRect().width;
let position = showcase.scrollLeft;
let hovered = false;
let touching = false;
let dragging = false;
let keyboardFocus = false;
let visible = false;
let frame = null;
let lastTime = null;

function shouldScroll() {
  return visible && !document.hidden && !reducedMotion.matches &&
    !hovered && !touching && !dragging && !keyboardFocus && cycleWidth > 0;
}

function animateShowcase(time) {
  frame = null;
  if (!shouldScroll()) {
    lastTime = null;
    return;
  }
  if (lastTime !== null) {
    // Keep a fractional position so slow movement stays smooth across frames.
    position = (position + Math.min(time - lastTime, 64) * 0.036) % cycleWidth;
    showcase.scrollLeft = position;
  }
  lastTime = time;
  frame = requestAnimationFrame(animateShowcase);
}

function updateScrolling() {
  if (shouldScroll()) {
    if (frame === null) {
      position = showcase.scrollLeft % cycleWidth;
      lastTime = null;
      frame = requestAnimationFrame(animateShowcase);
    }
  } else {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    lastTime = null;
  }
}

showcaseShell.addEventListener("pointerenter", (event) => {
  if (event.pointerType === "mouse" || event.pointerType === "pen") hovered = true;
  updateScrolling();
});
showcaseShell.addEventListener("pointerleave", () => {
  hovered = false;
  updateScrolling();
});
showcaseShell.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "touch") touching = true;
  updateScrolling();
});
for (const eventName of ["pointerup", "pointercancel"]) {
  window.addEventListener(eventName, () => {
    touching = false;
    dragging = false;
    updateScrolling();
  });
}
showcaseShell.addEventListener("focusin", (event) => {
  keyboardFocus = event.target.matches(":focus-visible");
  updateScrolling();
});
showcaseShell.addEventListener("focusout", (event) => {
  if (!showcaseShell.contains(event.relatedTarget)) keyboardFocus = false;
  updateScrolling();
});
showcase.addEventListener("scroll", () => {
  showcaseScrollbar.value = String(showcase.scrollLeft % cycleWidth);
  if (!shouldScroll()) {
    position = showcase.scrollLeft;
  }
}, { passive: true });
showcaseScrollbar.addEventListener("pointerdown", () => {
  dragging = true;
  updateScrolling();
});
showcaseScrollbar.addEventListener("input", () => {
  position = Number(showcaseScrollbar.value);
  showcase.scrollLeft = position;
});
new ResizeObserver(() => {
  const width = showcaseGroup.getBoundingClientRect().width;
  position = cycleWidth ? position / cycleWidth * width : 0;
  cycleWidth = width;
  showcaseScrollbar.max = String(Math.floor(cycleWidth));
  showcaseScrollbar.style.setProperty("--thumb-width",
    Math.max(44, Math.min(showcase.clientWidth / 2,
      showcase.clientWidth * showcase.clientWidth / cycleWidth)) + "px");
  showcase.scrollLeft = position;
  updateScrolling();
}).observe(showcaseGroup);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  updateScrolling();
}).observe(showcase);
document.addEventListener("visibilitychange", updateScrolling);

// Decode and play only the gallery videos that are actually on screen.
const galleryVideoObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (entry.isIntersecting && !reducedMotion.matches && !document.hidden) {
      playClip(entry.target);
    } else {
      entry.target.pause();
    }
  }
}, { root: showcase });
for (const video of showcase.querySelectorAll("video")) {
  video.autoplay = false;
  video.pause();
  galleryVideoObserver.observe(video);
}

function updateMotionPreference() {
  updateScrolling();
  if (!reducedMotion.matches) return;
  for (const video of document.querySelectorAll("video[autoplay]")) {
    video.autoplay = false;
    video.pause();
  }
  for (const video of showcase.querySelectorAll("video")) video.pause();
}
reducedMotion.addEventListener("change", updateMotionPreference);
updateMotionPreference();

const copyBibtex = document.querySelector(".copy-bibtex-btn");
if (copyBibtex && navigator.clipboard) {
  const citation = document.querySelector("#bibtex-code");
  const status = document.querySelector("#bibtex-status");
  copyBibtex.hidden = false;
  copyBibtex.addEventListener("click", async () => {
    status.textContent = "";
    try {
      await navigator.clipboard.writeText(citation.textContent);
      status.textContent = "Copied";
    } catch {
      status.textContent = "Select the citation to copy it.";
    }
  });
}

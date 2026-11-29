const mediaPath = "static/desmo/";
const motionLabels = {
  static: "M = +1 · Static mode",
  "half-static": "M = +0.5",
  "half-dynamic": "M = −0.5",
  dynamic: "M = −1 · Dynamic mode",
  wan: "M = 0 · Original WAN",
};

const cases = {
  shirt: {
    prompt: "A T-shirt lies on a rock as a gust lifts its loose hem and pulls the fabric taut.",
    alt: "T-shirt reference image",
    ext: "jpg",
  },
  exercise: {
    prompt: "A woman straightens up after exercise as her shoulders settle and her expression relaxes.",
    alt: "Reference image of a woman exercising",
    ext: "png",
  },
  ornament: {
    prompt: "A shop-window ornament turns slowly on its stand until its original side faces the camera again.",
    alt: "Shop-window ornament reference image",
    ext: "jpg",
  },
  crown: {
    prompt: "A crowned woman raises her head and turns towards the camera, her earrings swaying.",
    alt: "Reference image of a crowned woman",
    ext: "jpg",
  },
};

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

const motionButtons = document.querySelectorAll("[data-motion]");
const motionVideo = document.querySelector("#motion-video");
const motionDescription = document.querySelector("#motion-description");
for (const button of motionButtons) {
  button.addEventListener("click", () => {
    const scale = button.dataset.motion;
    markSelection(motionButtons, button);
    motionDescription.textContent = motionLabels[scale];
    loadClip(motionVideo, "motion-" + scale);
    playClip(motionVideo);
  });
}

const caseButtons = document.querySelectorAll("[data-case]");
const prompt = document.querySelector("#comparison-prompt");
const reference = document.querySelector("#comparison-reference");
const comparisons = document.querySelectorAll("video[data-method]");
for (const button of caseButtons) {
  button.addEventListener("click", () => {
    const name = button.dataset.case;
    const example = cases[name];
    markSelection(caseButtons, button);
    prompt.textContent = example.prompt;
    reference.src = mediaPath + name + "-ref." + example.ext;
    reference.alt = example.alt;
    for (const video of comparisons) {
      loadClip(video, name + "-" + video.dataset.method);
      playClip(video);
    }
  });
}

const showcase = document.querySelector(".showcase");
showcase.addEventListener("wheel", (event) => {
  if (event.ctrlKey || event.shiftKey || !event.cancelable || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) {
    return;
  }

  const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 :
    event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? showcase.clientWidth : 1;
  const last = showcase.scrollWidth - showcase.clientWidth;
  const position = Math.max(0, Math.min(last, showcase.scrollLeft + event.deltaY * unit));
  if (Math.abs(position - showcase.scrollLeft) >= 1) {
    event.preventDefault();
    showcase.scrollLeft = position;
  }
}, { passive: false });

if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  for (const video of document.querySelectorAll("video[autoplay]")) {
    video.autoplay = false;
    video.pause();
  }
}

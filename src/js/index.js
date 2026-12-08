import gsap from "gsap";
import { FilmstripApp } from "@/js/scene/filmstrip-app";

function showStatus(statusElement, message) {
  if (!statusElement) {
    return;
  }

  statusElement.textContent = message;
  statusElement.hidden = false;
}

function revealScene(canvas) {
  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  if (prefersReducedMotion) {
    canvas.style.opacity = "1";
    return;
  }

  gsap.to(canvas, {
    opacity: 1,
    duration: 0.9,
    ease: "power2.out",
  });

  gsap.from("[nav-anim]", {
    y: 12,
    opacity: 0,
    duration: 0.75,
    stagger: 0.08,
    ease: "power3.out",
    clearProps: "transform",
  });
}

async function init() {
  const stage = document.getElementById("filmstrip-stage");
  const statusElement = document.getElementById("filmstrip-status");

  if (!stage) {
    document.body.classList.remove("loading");
    return;
  }

  let app = null;

  try {
    app = new FilmstripApp({
      container: stage,
      onError: (message) => showStatus(statusElement, message),
    });

    await app.loadAssets();
    document.body.classList.remove("loading");
    app.start();
    revealScene(app.canvas);

    if (import.meta.hot) {
      import.meta.hot.dispose(() => {
        app?.destroy();
      });
    }
  } catch (error) {
    document.body.classList.remove("loading");
    const message =
      error instanceof Error
        ? error.message
        : "Unable to initialize the WebGL filmstrip.";
    showStatus(statusElement, message);
  }
}

init();

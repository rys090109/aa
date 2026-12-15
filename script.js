document.documentElement.classList.add("js");

const menuToggle = document.querySelector(".menu-toggle");
const primaryNav = document.querySelector(".primary-nav");
const progressBar = document.querySelector(".scroll-progress");
const yearLabel = document.querySelector("#current-year");
const sceneLabel = document.querySelector(".scene-chapter");

if (yearLabel) {
  yearLabel.textContent = new Date().getFullYear();
}

if (menuToggle && primaryNav) {
  const closeMenu = () => {
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "메뉴 열기");
    primaryNav.classList.remove("is-open");
  };

  menuToggle.addEventListener("click", () => {
    const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
    menuToggle.setAttribute("aria-expanded", String(!isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? "메뉴 열기" : "메뉴 닫기");
    primaryNav.classList.toggle("is-open", !isOpen);
  });

  primaryNav.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("a")) {
      closeMenu();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenu();
  });
}

const updateProgress = () => {
  if (!progressBar) return;
  const scrollableHeight = document.documentElement.scrollHeight - window.innerHeight;
  const progress = scrollableHeight > 0 ? window.scrollY / scrollableHeight : 0;
  progressBar.style.width = `${Math.min(progress * 100, 100)}%`;
};

window.addEventListener("scroll", updateProgress, { passive: true });
window.addEventListener("resize", updateProgress);
updateProgress();

const revealItems = document.querySelectorAll("[data-reveal]");
if ("IntersectionObserver" in window) {
  const revealObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.14 },
  );
  revealItems.forEach((item) => revealObserver.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add("is-visible"));
}

const chapters = document.querySelectorAll(".story-chapter");
const sceneState = { chapter: 0, targetChapter: 0, pointerX: 0, pointerY: 0, targetX: 0, targetY: 0 };

if ("IntersectionObserver" in window && chapters.length > 0) {
  const chapterObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const index = Number(entry.target.getAttribute("data-chapter"));
        if (!Number.isInteger(index)) return;
        sceneState.targetChapter = index;
        chapters.forEach((chapter) => {
          chapter.classList.toggle("is-active", chapter === entry.target);
        });
        if (sceneLabel) sceneLabel.textContent = `${String(index + 1).padStart(2, "0")} / 05`;
      });
    },
    { rootMargin: "-120px 0px -120px 0px", threshold: 0 },
  );
  chapters.forEach((chapter) => chapterObserver.observe(chapter));
}

const navLinks = document.querySelectorAll(".primary-nav a[href^='#']");
const navSections = [...navLinks]
  .map((link) => document.querySelector(link.getAttribute("href")))
  .filter((section) => section instanceof HTMLElement);

if ("IntersectionObserver" in window && navSections.length > 0) {
  const navObserver = new IntersectionObserver(
    (entries) => {
      const currentSection = entries.find((entry) => entry.isIntersecting)?.target;
      if (!currentSection) return;
      navLinks.forEach((link) => {
        if (link.getAttribute("href") === `#${currentSection.id}`) {
          link.setAttribute("aria-current", "location");
        } else {
          link.removeAttribute("aria-current");
        }
      });
    },
    { rootMargin: "-150px 0px -150px 0px", threshold: 0 },
  );
  navSections.forEach((section) => navObserver.observe(section));
}

const canvases = [...document.querySelectorAll(".scene-canvas")];
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const colors = [
  [196, 240, 107],
  [129, 199, 236],
  [226, 151, 190],
  [167, 193, 244],
  [231, 177, 105],
];
const particleCount = 210;
const particles = Array.from({ length: particleCount }, (_, index) => {
  const y = 1 - (index / (particleCount - 1)) * 2;
  const radius = Math.sqrt(1 - y * y);
  const angle = Math.PI * (3 - Math.sqrt(5)) * index;
  return { x: Math.cos(angle) * radius, y, z: Math.sin(angle) * radius };
});
const connections = [];
for (let first = 0; first < particles.length; first += 1) {
  for (let second = first + 1; second < particles.length; second += 1) {
    const dx = particles[first].x - particles[second].x;
    const dy = particles[first].y - particles[second].y;
    const dz = particles[first].z - particles[second].z;
    if (dx * dx + dy * dy + dz * dz < 0.055) connections.push([first, second]);
  }
}

const canvasStates = new Map(
  canvases.map((canvas) => [
    canvas,
    { visible: true, width: 0, height: 0, ratio: 0, context: canvas.getContext("2d") },
  ]),
);

if ("IntersectionObserver" in window && canvases.length > 0) {
  const canvasObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const state = canvasStates.get(entry.target);
        if (state) state.visible = entry.isIntersecting;
      });
    },
    { rootMargin: "100px" },
  );
  canvases.forEach((canvas) => canvasObserver.observe(canvas));
}

if (!reducedMotion) {
  canvases.forEach((canvas) => {
    const host = canvas.parentElement;
    if (!host) return;
    host.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch" && event.buttons === 0) return;
      const bounds = host.getBoundingClientRect();
      sceneState.targetX = ((event.clientX - bounds.left) / bounds.width - 0.5) * 2;
      sceneState.targetY = ((event.clientY - bounds.top) / bounds.height - 0.5) * 2;
    });
    host.addEventListener("pointerleave", () => {
      sceneState.targetX = 0;
      sceneState.targetY = 0;
    });
    host.addEventListener("pointerup", () => {
      sceneState.targetX = 0;
      sceneState.targetY = 0;
    });
  });
}

const mix = (from, to, amount) => from + (to - from) * amount;
const renderScene = (time) => {
  if (document.visibilityState === "visible") {
    sceneState.pointerX = mix(sceneState.pointerX, sceneState.targetX, 0.045);
    sceneState.pointerY = mix(sceneState.pointerY, sceneState.targetY, 0.045);
    sceneState.chapter = reducedMotion
      ? sceneState.targetChapter
      : mix(sceneState.chapter, sceneState.targetChapter, 0.035);
    const colorIndex = Math.floor(sceneState.chapter);
    const colorProgress = sceneState.chapter - colorIndex;
    const startColor = colors[colorIndex] || colors[0];
    const endColor = colors[Math.min(colorIndex + 1, colors.length - 1)];
    const currentColor = startColor.map((value, channel) =>
      Math.round(mix(value, endColor[channel], colorProgress)),
    );
    const rotation = reducedMotion ? 0 : time * 0.00012;
    const rotateY = rotation + sceneState.pointerX * 0.42;
    const rotateX = (reducedMotion ? 0 : Math.sin(time * 0.00022) * 0.06) + sceneState.pointerY * 0.28;
    const cosY = Math.cos(rotateY);
    const sinY = Math.sin(rotateY);
    const cosX = Math.cos(rotateX);
    const sinX = Math.sin(rotateX);

    canvases.forEach((canvas) => {
      const state = canvasStates.get(canvas);
      if (!state?.visible || !state.context) return;

      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.75);
      if (!width || !height) return;
      if (state.width !== width || state.height !== height || state.ratio !== ratio) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        state.width = width;
        state.height = height;
        state.ratio = ratio;
        state.context.setTransform(ratio, 0, 0, ratio, 0, 0);
      }

      const { context } = state;
      const centerX = width / 2;
      const centerY = height / 2;
      const radius = Math.min(width, height) * 0.34;
      const projected = particles.map((particle) => {
        const rotatedY = particle.y * cosX - particle.z * sinX;
        const rotatedZ = particle.y * sinX + particle.z * cosX;
        const x = particle.x * cosY + rotatedZ * sinY;
        const z = -particle.x * sinY + rotatedZ * cosY;
        const perspective = 2.7 / (2.7 - z);
        return {
          x: centerX + x * radius * perspective,
          y: centerY + rotatedY * radius * perspective,
          z,
          size: 0.65 + (z + 1) * 0.85,
        };
      });

      context.clearRect(0, 0, width, height);
      context.beginPath();
      context.ellipse(centerX, centerY, radius * 1.23, radius * 0.47, -0.5, 0, Math.PI * 2);
      context.strokeStyle = `rgba(${currentColor.join(",")}, 0.22)`;
      context.lineWidth = 0.7;
      context.stroke();

      context.beginPath();
      connections.forEach(([first, second]) => {
        const a = projected[first];
        const b = projected[second];
        if (a.z < -0.45 && b.z < -0.45) return;
        context.moveTo(a.x, a.y);
        context.lineTo(b.x, b.y);
      });
      context.strokeStyle = `rgba(${currentColor.join(",")}, 0.17)`;
      context.lineWidth = 0.65;
      context.stroke();

      projected.forEach((particle) => {
        const alpha = 0.24 + (particle.z + 1) * 0.36;
        context.beginPath();
        context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        context.fillStyle = `rgba(${currentColor.join(",")}, ${alpha})`;
        context.fill();
      });
    });
  }
  window.requestAnimationFrame(renderScene);
};

if (canvases.length > 0) window.requestAnimationFrame(renderScene);

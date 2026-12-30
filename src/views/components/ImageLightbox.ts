import { setIcon } from "obsidian";
import { t } from "../../i18n";
import { isSvgImagePath } from "../../parser/imageUtils";
import { prefersReducedMotion } from "./yearVisuals";

export interface LightboxImageItem {
  src: string;
  alt: string;
  isSvg?: boolean;
}

export interface LightboxOptions {
  images: LightboxImageItem[];
  initialIndex?: number;
  title?: string;
  enableBackdropBlur?: boolean;
  onClose?: () => void;
  /** On-page element an image was opened from; drives the shared-element zoom on open/close. */
  getOriginEl?: (index: number) => HTMLElement | null;
}

interface RectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
const EASE_SPRING = "cubic-bezier(0.32, 0.72, 0, 1)";
const SETTLE_MS = 340;
const AXIS_LOCK_PX = 8;
const SWIPE_DISTANCE_RATIO = 0.2;
const SWIPE_VELOCITY = 0.45;
const DISMISS_DISTANCE = 110;
const DISMISS_VELOCITY = 0.6;

function getVisibleOriginRect(el: HTMLElement | null | undefined): DOMRect | null {
  if (!el || !el.isConnected) return null;
  const rect = el.getBoundingClientRect();
  if (rect.width < 4 || rect.height < 4) return null;
  if (
    rect.bottom <= 0 ||
    rect.right <= 0 ||
    rect.top >= window.innerHeight ||
    rect.left >= window.innerWidth
  ) {
    return null;
  }
  return rect;
}

/** Transform (origin: center) that maps `base` onto `target`. `cover` fills the target like object-fit: cover. */
function transformBetween(base: RectLike, target: RectLike, cover: boolean): string {
  if (base.width <= 0 || base.height <= 0) return "none";
  const sx = target.width / base.width;
  const sy = target.height / base.height;
  const scale = cover ? Math.max(sx, sy) : Math.min(sx, sy);
  const dx = target.left + target.width / 2 - (base.left + base.width / 2);
  const dy = target.top + target.height / 2 - (base.top + base.height / 2);
  return `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
}

function scaleRectAroundCenter(rect: RectLike, scale: number, offsetY: number): RectLike {
  const width = rect.width * scale;
  const height = rect.height * scale;
  return {
    left: rect.left + (rect.width - width) / 2,
    top: rect.top + (rect.height - height) / 2 + offsetY,
    width,
    height,
  };
}

/** iOS-style rubber band resistance. */
function rubberBand(distance: number, dimension: number): number {
  if (dimension <= 0) return 0;
  const abs = Math.abs(distance);
  const result = (1 - 1 / ((abs * 0.55) / dimension + 1)) * dimension;
  return Math.sign(distance) * result;
}

function waitForImage(img: HTMLImageElement, timeoutMs: number): Promise<void> {
  if (img.complete && img.naturalWidth > 0) return Promise.resolve();
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve();
    };
    img.addEventListener("load", finish, { once: true });
    img.addEventListener("error", finish, { once: true });
    window.setTimeout(finish, timeoutMs);
  });
}

export function openImageLightbox(options: LightboxOptions): void {
  const { images } = options;
  if (images.length === 0) return;

  activeDocument.body.querySelectorAll(".fyc-lightbox-backdrop").forEach((el) => el.remove());

  const strings = t();
  const total = images.length;
  const isMulti = total > 1;
  const reduceMotion = prefersReducedMotion();
  const canAnimate = !reduceMotion && typeof HTMLElement.prototype.animate === "function";
  const clampIndex = (idx: number) => Math.max(0, Math.min(total - 1, idx));
  let currentIndex = clampIndex(options.initialIndex ?? 0);
  let isClosed = false;

  const backdrop = activeDocument.body.createDiv({
    cls:
      options.enableBackdropBlur === false
        ? "fyc-lightbox-backdrop is-no-blur is-entering"
        : "fyc-lightbox-backdrop is-entering",
    attr: {
      role: "dialog",
      "aria-modal": "true",
      "aria-label": options.title ?? strings.viewImagesTitle(total),
    },
  });

  const veil = backdrop.createDiv({
    cls: "fyc-lightbox-veil",
    attr: { "aria-hidden": "true" },
  });

  const closeBtn = backdrop.createEl("button", {
    cls: "fyc-lightbox-close",
    attr: { type: "button", title: strings.closeTitle, "aria-label": strings.closeTitle },
  });
  setIcon(closeBtn, "x");

  const stage = backdrop.createDiv({ cls: "fyc-lightbox-stage" });
  const track = stage.createDiv({ cls: "fyc-lightbox-track" });
  const slides: HTMLElement[] = [];
  const imgEls: HTMLImageElement[] = [];
  images.forEach((item) => {
    const slide = track.createDiv({ cls: "fyc-lightbox-slide" });
    const isSvg = Boolean(item.isSvg || isSvgImagePath(item.src));
    const img = slide.createEl("img", {
      cls: isSvg ? "fyc-lightbox-img is-vector-svg" : "fyc-lightbox-img",
      attr: { alt: item.alt, draggable: "false", decoding: "async" },
    });
    slides.push(slide);
    imgEls.push(img);
  });

  const footer = backdrop.createDiv({ cls: "fyc-lightbox-footer" });
  const captionRow = footer.createDiv({ cls: "fyc-lightbox-caption" });
  if (options.title) {
    captionRow.createSpan({ cls: "fyc-lightbox-title", text: options.title });
  }
  const counterEl = captionRow.createSpan({ cls: "fyc-lightbox-counter" });

  const thumbButtons: HTMLButtonElement[] = [];
  if (total >= 2 && total <= 12) {
    const thumbsEl = footer.createDiv({ cls: "fyc-lightbox-thumbs" });
    images.forEach((item, idx) => {
      const thumbBtn = thumbsEl.createEl("button", {
        cls: "fyc-lightbox-thumb",
        attr: { type: "button", "aria-label": `${idx + 1} / ${total}` },
      });
      thumbBtn.createEl("img", {
        cls: "fyc-lightbox-thumb-img",
        attr: { src: item.src, alt: item.alt, loading: "lazy", decoding: "async", draggable: "false" },
      });
      thumbBtn.addEventListener("click", (evt) => {
        evt.stopPropagation();
        goTo(idx);
      });
      thumbButtons.push(thumbBtn);
    });
  }

  const chromeEls: HTMLElement[] = [closeBtn, footer];

  // ---------- state helpers ----------
  const ensureLoaded = (idx: number) => {
    for (const i of [idx, idx + 1, idx - 1]) {
      if (i < 0 || i >= total) continue;
      const img = imgEls[i];
      if (!img.getAttribute("src")) img.setAttribute("src", images[i].src);
    }
  };

  const setTrack = (offsetPx: number) => {
    track.setCssProps({
      "--fyc-lb-index": String(currentIndex),
      "--fyc-lb-offset": `${offsetPx.toFixed(2)}px`,
    });
  };

  const setDragPose = (dy: number, scale: number, fade: number) => {
    backdrop.setCssProps({
      "--fyc-lb-dy": `${dy.toFixed(2)}px`,
      "--fyc-lb-scale": scale.toFixed(4),
      "--fyc-lb-fade": fade.toFixed(4),
    });
  };

  let settleTimer = 0;
  const settle = () => {
    if (!canAnimate) return;
    backdrop.addClass("is-settling");
    window.clearTimeout(settleTimer);
    settleTimer = window.setTimeout(() => backdrop.removeClass("is-settling"), SETTLE_MS + 40);
  };

  const renderChrome = (animateCounter: boolean) => {
    counterEl.setText(`${currentIndex + 1} / ${total}`);
    slides.forEach((slide, idx) => slide.toggleClass("is-current", idx === currentIndex));
    thumbButtons.forEach((btn, idx) => btn.toggleClass("is-active", idx === currentIndex));
    if (animateCounter && canAnimate) {
      counterEl.animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 220, easing: EASE_OUT });
    }
  };

  const resetZoom = () => {
    imgEls.forEach((img) => img.removeClass("is-zoomed"));
  };

  const goTo = (nextIdx: number) => {
    if (isClosed) return;
    const target = clampIndex(nextIdx);
    settle();
    if (target === currentIndex) {
      setTrack(0);
      return;
    }
    resetZoom();
    currentIndex = target;
    ensureLoaded(currentIndex);
    setTrack(0);
    renderChrome(true);
  };

  let nudgeTimer = 0;
  const nudge = (delta: -1 | 1) => {
    if (!canAnimate) return;
    settle();
    setTrack(-delta * 28);
    window.clearTimeout(nudgeTimer);
    nudgeTimer = window.setTimeout(() => {
      if (isClosed) return;
      settle();
      setTrack(0);
    }, 140);
  };

  const step = (delta: -1 | 1) => {
    if (!isMulti) return;
    const target = currentIndex + delta;
    if (target < 0 || target >= total) {
      nudge(delta);
      return;
    }
    goTo(target);
  };

  // ---------- close ----------
  let closeNotified = false;
  const cleanupAndRemove = () => {
    window.removeEventListener("keydown", onKeyDown, true);
    window.clearTimeout(settleTimer);
    window.clearTimeout(nudgeTimer);
    backdrop.remove();
    if (!closeNotified) {
      closeNotified = true;
      options.onClose?.();
    }
  };

  const close = () => {
    if (isClosed) return;
    isClosed = true;
    window.removeEventListener("keydown", onKeyDown, true);
    if (!canAnimate) {
      cleanupAndRemove();
      return;
    }

    const img = imgEls[currentIndex];
    const visualRect = img.getBoundingClientRect();
    const veilOpacity = Number(window.getComputedStyle(veil).opacity) || 1;
    const chromeOpacity = Number(window.getComputedStyle(footer).opacity);

    // Freeze the current pose, then reset layout so the image can be animated from its visual rect.
    backdrop.removeClass("is-dragging");
    backdrop.removeClass("is-settling");
    backdrop.addClass("is-closing");
    img.removeClass("is-zoomed");
    setDragPose(0, 1, 0);
    setTrack(0);
    const baseRect = img.getBoundingClientRect();
    const fromTransform = transformBetween(baseRect, visualRect, false);
    const originRect = getVisibleOriginRect(options.getOriginEl?.(currentIndex));
    const duration = originRect ? 340 : 240;

    const animations: Animation[] = [
      veil.animate([{ opacity: veilOpacity }, { opacity: 0 }], {
        duration,
        easing: EASE_OUT,
        fill: "forwards",
      }),
      ...chromeEls.map((el) =>
        el.animate([{ opacity: Number.isFinite(chromeOpacity) ? chromeOpacity : 1 }, { opacity: 0 }], {
          duration: 140,
          easing: "ease-out",
          fill: "forwards",
        })
      ),
    ];

    if (originRect && baseRect.width > 0 && img.naturalWidth > 0) {
      animations.push(
        img.animate(
          [
            { transform: fromTransform, opacity: 1 },
            { opacity: 1, offset: 0.72 },
            { transform: transformBetween(baseRect, originRect, true), opacity: 0 },
          ],
          { duration, easing: EASE_SPRING, fill: "forwards" }
        )
      );
    } else {
      const endRect = scaleRectAroundCenter(visualRect, 0.92, 28);
      animations.push(
        img.animate(
          [
            { transform: fromTransform, opacity: 1 },
            { transform: transformBetween(baseRect, endRect, false), opacity: 0 },
          ],
          { duration, easing: EASE_OUT, fill: "forwards" }
        )
      );
    }

    void Promise.all(animations.map((anim) => anim.finished))
      .catch(() => undefined)
      .then(() => cleanupAndRemove());
  };

  // ---------- keyboard ----------
  const onKeyDown = (evt: KeyboardEvent) => {
    if (isClosed) return;
    if (evt.key === "Escape") {
      evt.preventDefault();
      evt.stopImmediatePropagation();
      close();
      return;
    }
    if (isMulti && evt.key === "ArrowLeft") {
      evt.preventDefault();
      evt.stopImmediatePropagation();
      step(-1);
      return;
    }
    if (isMulti && evt.key === "ArrowRight") {
      evt.preventDefault();
      evt.stopImmediatePropagation();
      step(1);
    }
  };

  // ---------- pointer gestures: horizontal swipe + swipe-down dismiss ----------
  let activePointer: number | null = null;
  let axis: "none" | "x" | "y" = "none";
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let lastT = 0;
  let velX = 0;
  let velY = 0;
  let dragDy = 0;
  let suppressClick = false;

  const stageWidth = () => stage.clientWidth || window.innerWidth;
  const stageHeight = () => stage.clientHeight || window.innerHeight;

  stage.addEventListener("pointerdown", (evt) => {
    if (isClosed || activePointer !== null) return;
    if (evt.pointerType === "mouse" && evt.button !== 0) return;
    suppressClick = false;
    if (imgEls[currentIndex].hasClass("is-zoomed")) return;
    activePointer = evt.pointerId;
    axis = "none";
    startX = lastX = evt.clientX;
    startY = lastY = evt.clientY;
    lastT = evt.timeStamp;
    velX = 0;
    velY = 0;
    dragDy = 0;
  });

  stage.addEventListener("pointermove", (evt) => {
    if (evt.pointerId !== activePointer || isClosed) return;
    const dx = evt.clientX - startX;
    const dy = evt.clientY - startY;

    if (axis === "none") {
      if (Math.hypot(dx, dy) < AXIS_LOCK_PX) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        if (!isMulti) {
          activePointer = null;
          return;
        }
        axis = "x";
      } else if (evt.pointerType !== "mouse") {
        axis = "y";
      } else {
        activePointer = null;
        return;
      }
      suppressClick = true;
      window.clearTimeout(settleTimer);
      backdrop.removeClass("is-settling");
      backdrop.addClass("is-dragging");
      try {
        stage.setPointerCapture(evt.pointerId);
      } catch {
        // Pointer capture is best-effort.
      }
    }

    const dt = Math.max(1, evt.timeStamp - lastT);
    velX = 0.8 * ((evt.clientX - lastX) / dt) + 0.2 * velX;
    velY = 0.8 * ((evt.clientY - lastY) / dt) + 0.2 * velY;
    lastX = evt.clientX;
    lastY = evt.clientY;
    lastT = evt.timeStamp;

    if (axis === "x") {
      const atEdge = (currentIndex === 0 && dx > 0) || (currentIndex === total - 1 && dx < 0);
      setTrack(atEdge ? rubberBand(dx, stageWidth()) : dx);
      return;
    }

    dragDy = dy > 0 ? dy : rubberBand(dy, stageHeight()) * 0.5;
    const progress = Math.min(1, Math.max(0, dragDy) / (stageHeight() * 0.45));
    setDragPose(dragDy, 1 - progress * 0.28, progress);
  });

  const endDrag = (evt: PointerEvent, cancelled: boolean) => {
    if (evt.pointerId !== activePointer) return;
    activePointer = null;
    if (axis === "none") return;
    const usedAxis = axis;
    axis = "none";
    backdrop.removeClass("is-dragging");
    if (evt.timeStamp - lastT > 90) {
      velX = 0;
      velY = 0;
    }

    if (usedAxis === "x") {
      const dx = evt.clientX - startX;
      const threshold = stageWidth() * SWIPE_DISTANCE_RATIO;
      let target = currentIndex;
      if (!cancelled) {
        if (velX < -SWIPE_VELOCITY || (dx < -threshold && velX <= SWIPE_VELOCITY)) {
          target = currentIndex + 1;
        } else if (velX > SWIPE_VELOCITY || (dx > threshold && velX >= -SWIPE_VELOCITY)) {
          target = currentIndex - 1;
        }
      }
      goTo(target);
      return;
    }

    const dy = dragDy;
    dragDy = 0;
    if (!cancelled && (dy > DISMISS_DISTANCE || (velY > DISMISS_VELOCITY && dy > 24))) {
      close();
      return;
    }
    settle();
    setDragPose(0, 1, 0);
  };

  stage.addEventListener("pointerup", (evt) => endDrag(evt, false));
  stage.addEventListener("pointercancel", (evt) => endDrag(evt, true));

  // ---------- trackpad horizontal swipe (desktop) ----------
  if (isMulti) {
    let wheelAccum = 0;
    let wheelLocked = false;
    let wheelQuietTimer = 0;
    stage.addEventListener(
      "wheel",
      (evt) => {
        if (isClosed || Math.abs(evt.deltaX) <= Math.abs(evt.deltaY)) return;
        evt.preventDefault();
        window.clearTimeout(wheelQuietTimer);
        wheelQuietTimer = window.setTimeout(() => {
          wheelLocked = false;
          wheelAccum = 0;
        }, 180);
        if (wheelLocked || imgEls[currentIndex].hasClass("is-zoomed")) return;
        wheelAccum += evt.deltaX;
        if (Math.abs(wheelAccum) >= 60) {
          step(wheelAccum > 0 ? 1 : -1);
          wheelAccum = 0;
          wheelLocked = true;
        }
      },
      { passive: false }
    );
  }

  // ---------- clicks ----------
  backdrop.addEventListener("pointerdown", (evt) => {
    evt.stopPropagation();
  });

  stage.addEventListener("click", (evt) => {
    evt.stopPropagation();
    if (suppressClick) {
      suppressClick = false;
      evt.preventDefault();
      return;
    }
    const target = evt.target;
    if (target instanceof HTMLImageElement && target.hasClass("fyc-lightbox-img")) {
      target.toggleClass("is-zoomed", !target.hasClass("is-zoomed"));
      return;
    }
    close();
  });

  veil.addEventListener("click", (evt) => {
    evt.stopPropagation();
    close();
  });

  closeBtn.addEventListener("click", (evt) => {
    evt.stopPropagation();
    close();
  });

  // ---------- open ----------
  ensureLoaded(currentIndex);
  setTrack(0);
  setDragPose(0, 1, 0);
  renderChrome(false);
  window.addEventListener("keydown", onKeyDown, true);

  const playOpen = async () => {
    const originRect = canAnimate
      ? getVisibleOriginRect(options.getOriginEl?.(currentIndex))
      : null;
    const img = imgEls[currentIndex];
    if (originRect) await waitForImage(img, 180);
    if (isClosed) return;
    backdrop.removeClass("is-entering");
    if (!canAnimate) return;

    veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: EASE_OUT });
    chromeEls.forEach((el) => {
      el.animate(
        [
          { opacity: 0, transform: "translateY(6px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 260, delay: 90, easing: EASE_OUT, fill: "backwards" }
      );
    });

    const baseRect = img.getBoundingClientRect();
    if (originRect && img.naturalWidth > 0 && baseRect.width > 0) {
      img.animate(
        [
          { transform: transformBetween(baseRect, originRect, true), opacity: 0.4 },
          { opacity: 1, offset: 0.3 },
          { transform: "none", opacity: 1 },
        ],
        { duration: 380, easing: EASE_SPRING }
      );
    } else {
      stage.animate(
        [
          { opacity: 0, transform: "scale(0.94)" },
          { opacity: 1, transform: "scale(1)" },
        ],
        { duration: 260, easing: EASE_OUT }
      );
    }
  };
  void playOpen();
}

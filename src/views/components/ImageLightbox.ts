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
}

export function openImageLightbox(options: LightboxOptions): void {
  const { images } = options;
  if (images.length === 0) return;

  activeDocument.body.querySelectorAll(".fyc-lightbox-backdrop").forEach((el) => el.remove());

  const strings = t();
  let currentIndex = Math.max(0, Math.min(images.length - 1, options.initialIndex ?? 0));
  let isClosed = false;
  let touchStartX: number | null = null;
  let touchStartY: number | null = null;

  const backdrop = activeDocument.body.createDiv({
    cls:
      options.enableBackdropBlur === false
        ? "fyc-lightbox-backdrop is-no-blur"
        : "fyc-lightbox-backdrop",
    attr: {
      role: "dialog",
      "aria-modal": "true",
      "aria-label": options.title ?? strings.viewImagesTitle(images.length),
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

  let prevBtn: HTMLButtonElement | null = null;
  let nextBtn: HTMLButtonElement | null = null;
  if (images.length > 1) {
    prevBtn = stage.createEl("button", {
      cls: "fyc-lightbox-nav is-prev",
      attr: {
        type: "button",
        title: strings.lightboxPrevTitle,
        "aria-label": strings.lightboxPrevTitle,
      },
    });
    setIcon(prevBtn, "chevron-left");
  }

  const imgEl = stage.createEl("img", {
    cls: "fyc-lightbox-img",
    attr: { draggable: "false" },
  });

  if (images.length > 1) {
    nextBtn = stage.createEl("button", {
      cls: "fyc-lightbox-nav is-next",
      attr: {
        type: "button",
        title: strings.lightboxNextTitle,
        "aria-label": strings.lightboxNextTitle,
      },
    });
    setIcon(nextBtn, "chevron-right");
  }

  const footer = backdrop.createDiv({ cls: "fyc-lightbox-footer" });
  const captionRow = footer.createDiv({ cls: "fyc-lightbox-caption" });
  if (options.title) {
    captionRow.createSpan({ cls: "fyc-lightbox-title", text: options.title });
  }
  const counterEl = captionRow.createSpan({ cls: "fyc-lightbox-counter" });

  const thumbButtons: HTMLButtonElement[] = [];
  if (images.length >= 2 && images.length <= 12) {
    const thumbsEl = footer.createDiv({ cls: "fyc-lightbox-thumbs" });
    images.forEach((item, idx) => {
      const thumbBtn = thumbsEl.createEl("button", {
        cls: "fyc-lightbox-thumb",
        attr: { type: "button", "aria-label": `${idx + 1} / ${images.length}` },
      });
      thumbBtn.createEl("img", {
        cls: "fyc-lightbox-thumb-img",
        attr: { src: item.src, alt: item.alt, loading: "lazy", decoding: "async", draggable: "false" },
      });
      thumbBtn.addEventListener("click", (evt) => {
        evt.stopPropagation();
        showIndex(idx);
      });
      thumbButtons.push(thumbBtn);
    });
  }

  const renderCurrent = () => {
    const item = images[currentIndex];
    imgEl.removeClass("is-zoomed");
    imgEl.toggleClass("is-vector-svg", Boolean(item.isSvg || isSvgImagePath(item.src)));
    imgEl.src = item.src;
    imgEl.alt = item.alt;
    counterEl.setText(`${currentIndex + 1} / ${images.length}`);
    thumbButtons.forEach((btn, idx) => {
      btn.toggleClass("is-active", idx === currentIndex);
    });
  };

  const showIndex = (nextIdx: number) => {
    if (isClosed || images.length <= 1) return;
    currentIndex = (nextIdx + images.length) % images.length;
    renderCurrent();
  };

  const step = (delta: -1 | 1) => {
    showIndex(currentIndex + delta);
  };

  let closeNotified = false;
  const cleanupAndRemove = () => {
    window.removeEventListener("keydown", onKeyDown, true);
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
    if (prefersReducedMotion() || typeof backdrop.animate !== "function") {
      cleanupAndRemove();
      return;
    }
    const veilAnim = veil.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 150,
      easing: "ease-out",
      fill: "forwards",
    });
    const imgAnim = stage.animate(
      [
        { opacity: 1, transform: "scale(1)" },
        { opacity: 0, transform: "scale(0.96)" },
      ],
      {
        duration: 150,
        easing: "ease-out",
        fill: "forwards",
      }
    );
    void Promise.all([veilAnim.finished, imgAnim.finished])
      .catch(() => undefined)
      .then(() => {
        cleanupAndRemove();
      });
  };

  const onKeyDown = (evt: KeyboardEvent) => {
    if (isClosed) return;
    if (evt.key === "Escape") {
      evt.preventDefault();
      evt.stopImmediatePropagation();
      close();
      return;
    }
    if (images.length > 1 && evt.key === "ArrowLeft") {
      evt.preventDefault();
      evt.stopImmediatePropagation();
      step(-1);
      return;
    }
    if (images.length > 1 && evt.key === "ArrowRight") {
      evt.preventDefault();
      evt.stopImmediatePropagation();
      step(1);
    }
  };

  backdrop.addEventListener("pointerdown", (evt) => {
    evt.stopPropagation();
  });

  imgEl.addEventListener("click", (evt) => {
    evt.stopPropagation();
    imgEl.toggleClass("is-zoomed", !imgEl.hasClass("is-zoomed"));
  });

  veil.addEventListener("click", (evt) => {
    evt.stopPropagation();
    close();
  });

  stage.addEventListener("click", (evt) => {
    if (evt.target === stage) {
      evt.stopPropagation();
      close();
    }
  });

  closeBtn.addEventListener("click", (evt) => {
    evt.stopPropagation();
    close();
  });

  prevBtn?.addEventListener("click", (evt) => {
    evt.stopPropagation();
    step(-1);
  });

  nextBtn?.addEventListener("click", (evt) => {
    evt.stopPropagation();
    step(1);
  });

  if (images.length > 1) {
    stage.addEventListener(
      "touchstart",
      (evt) => {
        const touch = evt.touches[0];
        if (!touch) return;
        touchStartX = touch.clientX;
        touchStartY = touch.clientY;
      },
      { passive: true }
    );
    stage.addEventListener(
      "touchend",
      (evt) => {
        const touch = evt.changedTouches[0];
        if (!touch || touchStartX === null || touchStartY === null) return;
        const dx = touch.clientX - touchStartX;
        const dy = touch.clientY - touchStartY;
        touchStartX = null;
        touchStartY = null;
        if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) {
          step(dx < 0 ? 1 : -1);
        }
      },
      { passive: true }
    );
  }

  renderCurrent();
  window.addEventListener("keydown", onKeyDown, true);

  if (!prefersReducedMotion() && typeof backdrop.animate === "function") {
    veil.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 180,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
    });
    stage.animate(
      [
        { opacity: 0, transform: "scale(0.95)" },
        { opacity: 1, transform: "scale(1)" },
      ],
      {
        duration: 180,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      }
    );
  }
}

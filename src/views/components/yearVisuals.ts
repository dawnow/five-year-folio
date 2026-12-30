import { Platform } from "obsidian";
import { t } from "../../i18n";
import { MAX_YEAR_SLOTS } from "../../palette";
import { DayEntry } from "../../types";

export function getYearSlotIndex(year: number, configuredYears: number[]): number {
  const idx = configuredYears.indexOf(year);
  return idx >= 0 ? idx % MAX_YEAR_SLOTS : 0;
}

export function getYearRelationBadge(year: number, focusYear: number): string | null {
  const strings = t();
  if (year === focusYear) return strings.badgeThisYear;
  if (year === focusYear - 1) return strings.badgeLastYear;
  return null;
}

export function renderYearDotsRow(
  container: HTMLElement,
  entry: DayEntry | undefined,
  configuredYears: number[],
  focusYear: number,
  size: "sm" | "xs" = "sm"
): void {
  const strings = t();
  const dotsEl = container.createDiv({
    cls: `fyc-year-dots ${size === "xs" ? "fyc-year-dots-xs" : ""}`,
  });

  for (const year of configuredYears) {
    const section = entry?.sections.get(year);
    const hasContent = Boolean(section?.hasContent);
    const slot = getYearSlotIndex(year, configuredYears);
    const isFocus = year === focusYear;

    const dot = dotsEl.createSpan({
      cls: [
        "fyc-dot",
        `fyc-year-slot-${slot}`,
        hasContent ? "is-filled" : "is-empty",
        isFocus ? "is-focus-year" : "",
      ]
        .filter(Boolean)
        .join(" "),
    });
    const label = hasContent
      ? strings.dotFilledTitle(year, section?.charCount ?? 0)
      : strings.dotEmptyTitle(year);
    dot.setAttr("title", label);
  }
}

/**
 * Triggers a callback on desktop double-click or mobile double-tap while preventing text selection.
 */
export function bindDoubleTap(el: HTMLElement, onDoubleActivate: () => void): void {
  let lastTriggerAt = 0;
  let lastTouchTapAt = 0;

  const fire = () => {
    const now = Date.now();
    if (now - lastTriggerAt < 350) return;
    lastTriggerAt = now;
    onDoubleActivate();
  };

  el.addEventListener("dblclick", (evt) => {
    evt.preventDefault();
    fire();
  });

  el.addEventListener("pointerup", (evt) => {
    if (evt.pointerType !== "touch") return;
    const now = Date.now();
    if (now - lastTouchTapAt <= 320) {
      lastTouchTapAt = 0;
      evt.preventDefault();
      fire();
    } else {
      lastTouchTapAt = now;
    }
  });
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export async function playPageTurnOut(
  el: HTMLElement,
  direction: "to-right" | "to-left",
  onHidden?: () => void
): Promise<void> {
  if (prefersReducedMotion() || typeof el.animate !== "function") {
    onHidden?.();
    return;
  }

  const origin = direction === "to-right" ? "left center" : "right center";
  const tx = direction === "to-right" ? -18 : 18;
  const rot = direction === "to-right" ? -56 : 56;

  el.addClass("is-page-turning");
  const anim = el.animate(
    [
      {
        opacity: 1,
        transform: "perspective(1400px) translate3d(0, 0, 0) rotateY(0deg) scale(1)",
        transformOrigin: origin,
      },
      {
        opacity: 0,
        transform: `perspective(1400px) translate3d(${tx}px, 0, 0) rotateY(${rot}deg) scale(0.985)`,
        transformOrigin: origin,
      },
    ],
    {
      duration: 210,
      easing: "cubic-bezier(0.4, 0, 0.7, 0.2)",
      fill: "forwards",
    }
  );

  try {
    await anim.finished.catch(() => undefined);
    onHidden?.();
    anim.cancel();
  } finally {
    el.removeClass("is-page-turning");
  }
}

export function playPageTurnIn(el: HTMLElement, direction: "to-right" | "to-left"): void {
  if (prefersReducedMotion() || typeof el.animate !== "function") return;

  const origin = direction === "to-right" ? "left center" : "right center";
  const tx = direction === "to-right" ? 24 : -24;
  const rot = direction === "to-right" ? 62 : -62;

  el.addClass("is-page-turning");
  const anim = el.animate(
    [
      {
        opacity: 0.1,
        transform: `perspective(1400px) translate3d(${tx}px, 0, 0) rotateY(${rot}deg) scale(0.985)`,
        transformOrigin: origin,
      },
      {
        opacity: 1,
        transform: "perspective(1400px) translate3d(0, 0, 0) rotateY(0deg) scale(1)",
        transformOrigin: origin,
      },
    ],
    {
      duration: 400,
      easing: "cubic-bezier(0.18, 0.89, 0.28, 1)",
    }
  );
  const cleanup = () => {
    el.removeClass("is-page-turning");
  };
  anim.onfinish = cleanup;
  anim.oncancel = cleanup;
}

/**
 * Samples an analytical underdamped harmonic oscillator response (0 -> 1)
 * so Web Animations API can render a continuous, organic spring curve with linear easing.
 */
export function sampleSpringProgress(
  steps = 18,
  stiffness = 240,
  damping = 24,
  durationSec = 0.42
): number[] {
  const w0 = Math.sqrt(stiffness);
  const zeta = damping / (2 * w0);
  const wd = w0 * Math.sqrt(Math.max(0.01, 1 - zeta * zeta));
  const samples: number[] = [];

  for (let i = 0; i <= steps; i++) {
    if (i === 0) {
      samples.push(0);
      continue;
    }
    if (i === steps) {
      samples.push(1);
      continue;
    }
    const tSec = (i / steps) * durationSec;
    const envelope = Math.exp(-zeta * w0 * tSec);
    const val = 1 - envelope * (Math.cos(wd * tSec) + ((zeta * w0) / wd) * Math.sin(wd * tSec));
    samples.push(val);
  }
  return samples;
}

export interface CardHeightAnimEntry {
  cardEl: HTMLElement;
  bodyEl: HTMLElement;
  heightAnim: Animation | null;
  cancelPendingHeightAnim?: (() => void) | null;
}

export interface AnimateCardHeightsOptions {
  durationMs: number;
  reducedMotion?: boolean;
  alignToNextFrame?: boolean;
  revealEl?: Element | null;
  revealFromOpacity?: number;
  revealTranslateY?: number;
  onComplete?: () => void;
}

function clearCardHeightAnimStyles(cardEl: HTMLElement): void {
  cardEl.removeClass("is-card-height-animating");
  cardEl.removeClass("is-height-anim-pending");
  cardEl.setCssProps({
    "--fyc-anim-from-h": "",
    "--fyc-anim-body-h": "",
  });
}

export function stopCardHeightAnimEntry(entry: CardHeightAnimEntry): void {
  if (entry.cancelPendingHeightAnim) {
    const cancelPending = entry.cancelPendingHeightAnim;
    entry.cancelPendingHeightAnim = null;
    cancelPending();
  }
  if (entry.heightAnim) {
    const anim = entry.heightAnim;
    entry.heightAnim = null;
    anim.cancel();
  }
  clearCardHeightAnimStyles(entry.cardEl);
}

/**
 * Animates sibling year-card heights together in two strict passes (pure DOM reads,
 * then pure DOM writes) while locking the editing card body height so CodeMirror 6
 * does not reflow on every frame.
 */
export function animateCardHeightTransitions(
  entries: Iterable<[number, CardHeightAnimEntry]>,
  beforeHeights: Map<number, number>,
  options: AnimateCardHeightsOptions
): Promise<void> {
  if (options.reducedMotion || options.durationMs <= 0) {
    options.onComplete?.();
    return Promise.resolve();
  }

  interface CardHeightTarget {
    entry: CardHeightAnimEntry;
    fromHeight: number;
    toHeight: number;
    bodyHeight: number;
  }

  // Pass 1: Pure DOM read phase (avoids layout thrashing across cards)
  const targets: CardHeightTarget[] = [];
  for (const [cardYear, entry] of entries) {
    const fromHeight = beforeHeights.get(cardYear) ?? 0;
    const toHeight = entry.cardEl.getBoundingClientRect().height;
    if (
      typeof entry.cardEl.animate !== "function" ||
      fromHeight <= 0 ||
      toHeight <= 0 ||
      Math.abs(toHeight - fromHeight) < 2
    ) {
      continue;
    }
    const bodyHeight = entry.cardEl.hasClass("is-editing")
      ? entry.bodyEl.getBoundingClientRect().height
      : 0;
    targets.push({ entry, fromHeight, toHeight, bodyHeight });
  }

  if (targets.length === 0) {
    options.onComplete?.();
    return Promise.resolve();
  }

  // Pass 2: Pure DOM write phase
  for (const target of targets) {
    target.entry.cardEl.setCssProps({
      "--fyc-anim-from-h": `${target.fromHeight.toFixed(1)}px`,
      "--fyc-anim-body-h": target.bodyHeight > 0 ? `${target.bodyHeight.toFixed(1)}px` : "",
    });
    target.entry.cardEl.addClass("is-card-height-animating");
    if (options.alignToNextFrame) {
      target.entry.cardEl.addClass("is-height-anim-pending");
    }
  }

  const easing = "cubic-bezier(0.2, 0.9, 0.25, 1)";

  return new Promise<void>((resolve) => {
    let resolved = false;
    const finishResolve = () => {
      if (resolved) return;
      resolved = true;
      resolve();
    };

    const launch = () => {
      for (const target of targets) {
        target.entry.cancelPendingHeightAnim = null;
        target.entry.cardEl.removeClass("is-height-anim-pending");
      }

      if (options.revealEl && typeof options.revealEl.animate === "function") {
        const fromOpacity = options.revealFromOpacity ?? 0.4;
        const translateY = options.revealTranslateY ?? 0;
        const keyframes: Keyframe[] =
          translateY !== 0
            ? [
                { opacity: fromOpacity, transform: `translate3d(0, ${translateY}px, 0)` },
                { opacity: 1, transform: "translate3d(0, 0, 0)" },
              ]
            : [{ opacity: fromOpacity }, { opacity: 1 }];
        options.revealEl.animate(keyframes, {
          duration: Math.min(180, options.durationMs),
          easing,
        });
      }

      let remaining = targets.length;
      let anyCancelled = false;

      const onTargetDone = () => {
        remaining--;
        if (remaining <= 0) {
          if (!anyCancelled) {
            options.onComplete?.();
          }
          finishResolve();
        }
      };

      for (const target of targets) {
        if (!target.entry.cardEl.isConnected) {
          clearCardHeightAnimStyles(target.entry.cardEl);
          onTargetDone();
          continue;
        }

        const anim = target.entry.cardEl.animate(
          [
            { height: `${target.fromHeight.toFixed(1)}px` },
            { height: `${target.toHeight.toFixed(1)}px` },
          ],
          {
            duration: options.durationMs,
            easing,
            fill: "forwards",
          }
        );
        target.entry.heightAnim = anim;

        let settled = false;
        const settle = (cancelled: boolean) => {
          if (settled) return;
          settled = true;
          anim.onfinish = null;
          anim.oncancel = null;
          if (cancelled) {
            anyCancelled = true;
          }
          if (target.entry.heightAnim === anim) {
            target.entry.heightAnim = null;
          }
          clearCardHeightAnimStyles(target.entry.cardEl);
          if (!cancelled) {
            anim.cancel();
          }
          onTargetDone();
        };

        anim.onfinish = () => settle(false);
        anim.oncancel = () => settle(true);
      }
    };

    if (options.alignToNextFrame) {
      let rafId: number | null = window.requestAnimationFrame(() => {
        rafId = null;
        launch();
      });
      const cancelPending = () => {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        for (const target of targets) {
          target.entry.cancelPendingHeightAnim = null;
          clearCardHeightAnimStyles(target.entry.cardEl);
        }
        finishResolve();
      };
      for (const target of targets) {
        target.entry.cancelPendingHeightAnim = cancelPending;
      }
    } else {
      launch();
    }
  });
}

export interface AlignAboveMobileKeyboardOptions {
  behavior?: ScrollBehavior;
  reducedMotion?: boolean;
  bottomGap?: number;
  topGap?: number;
}

/**
 * Scrolls `scrollContainer` so the bottom of `targetEl` sits just above Obsidian's
 * `.mobile-toolbar` (or the soft keyboard's visualViewport bottom), while protecting
 * tall cards from pushing their header past the container's top edge.
 */
export function alignElementAboveMobileKeyboard(
  scrollContainer: HTMLElement,
  targetEl: HTMLElement,
  options?: AlignAboveMobileKeyboardOptions
): void {
  const scrollRect = scrollContainer.getBoundingClientRect();
  const targetRect = targetEl.getBoundingClientRect();
  if (scrollRect.height <= 0 || targetRect.height <= 0) return;

  const visibleTop = scrollRect.top;
  const vv = window.visualViewport;
  let visibleBottom = Math.min(
    scrollRect.bottom,
    vv ? vv.offsetTop + vv.height : window.innerHeight
  );

  const mobileToolbar = activeDocument.querySelector(".mobile-toolbar");
  if (mobileToolbar && mobileToolbar.instanceOf(HTMLElement)) {
    const tbStyle = window.getComputedStyle(mobileToolbar);
    const tbVisible =
      tbStyle.display !== "none" &&
      tbStyle.visibility !== "hidden" &&
      parseFloat(tbStyle.opacity) > 0.05;
    if (tbVisible) {
      const tbRect = mobileToolbar.getBoundingClientRect();
      if (tbRect.height > 0 && tbRect.top > visibleTop + 80 && tbRect.top < visibleBottom) {
        visibleBottom = tbRect.top;
      }
    }
  }

  const bottomGap = options?.bottomGap ?? 8;
  const topGap = options?.topGap ?? 8;
  const targetBottom = visibleBottom - bottomGap;
  let deltaY = targetRect.bottom - targetBottom;

  const minDeltaY = targetRect.top - (visibleTop + topGap);
  if (deltaY > minDeltaY) {
    deltaY = minDeltaY;
  }

  if (Math.abs(deltaY) <= 4) return;

  const maxScrollTop = Math.max(0, scrollContainer.scrollHeight - scrollContainer.clientHeight);
  const targetTop = Math.min(maxScrollTop, Math.max(0, scrollContainer.scrollTop + deltaY));
  if (Math.abs(targetTop - scrollContainer.scrollTop) <= 4) return;

  scrollContainer.scrollTo({
    top: targetTop,
    behavior: options?.reducedMotion ? "auto" : (options?.behavior ?? "smooth"),
  });
}

export interface MobileKeyboardAlignerOptions {
  getScrollContainer: () => HTMLElement | null;
  getTargetEl: () => HTMLElement | null;
  isActive?: () => boolean;
  reducedMotion?: () => boolean;
  windowMs?: number;
}

export interface MobileKeyboardAligner {
  alignNow: (behavior?: ScrollBehavior) => void;
  schedule: () => void;
  cancel: () => void;
  handleTouchMove: () => void;
  destroy: () => void;
}

export function createMobileKeyboardAligner(
  options: MobileKeyboardAlignerOptions
): MobileKeyboardAligner {
  let timers: number[] = [];
  let alignWindowUntil = 0;
  let lastViewportHeight = window.visualViewport?.height ?? window.innerHeight;
  let destroyed = false;
  const windowMs = options.windowMs ?? 1000;

  const isEnabled = () =>
    !destroyed && Platform.isMobile && (options.isActive ? options.isActive() : true);

  const cancel = () => {
    for (const timerId of timers) {
      window.clearTimeout(timerId);
    }
    timers = [];
    alignWindowUntil = 0;
  };

  const alignNow = (behavior: ScrollBehavior = "smooth") => {
    if (!isEnabled()) return;
    const scrollContainer = options.getScrollContainer();
    const targetEl = options.getTargetEl();
    if (!scrollContainer || !targetEl) return;
    alignElementAboveMobileKeyboard(scrollContainer, targetEl, {
      behavior,
      reducedMotion: options.reducedMotion ? options.reducedMotion() : prefersReducedMotion(),
    });
  };

  const schedule = () => {
    if (!isEnabled()) return;
    cancel();
    alignWindowUntil = Date.now() + windowMs;
    window.requestAnimationFrame(() => alignNow("smooth"));
    for (const delayMs of [180, 340, 540]) {
      const timerId = window.setTimeout(() => {
        alignNow("smooth");
      }, delayMs);
      timers.push(timerId);
    }
  };

  const onViewportResize = () => {
    if (destroyed || !Platform.isMobile) return;
    const currentHeight = window.visualViewport?.height ?? window.innerHeight;
    if (
      (options.isActive ? options.isActive() : true) &&
      (Date.now() < alignWindowUntil || currentHeight < lastViewportHeight - 60)
    ) {
      alignNow("smooth");
    }
    lastViewportHeight = currentHeight;
  };

  const handleTouchMove = () => {
    cancel();
    alignWindowUntil = 0;
  };

  if (Platform.isMobile) {
    window.addEventListener("resize", onViewportResize);
    window.visualViewport?.addEventListener("resize", onViewportResize);
  }

  return {
    alignNow,
    schedule,
    cancel,
    handleTouchMove,
    destroy: () => {
      destroyed = true;
      cancel();
      if (Platform.isMobile) {
        window.removeEventListener("resize", onViewportResize);
        window.visualViewport?.removeEventListener("resize", onViewportResize);
      }
    },
  };
}

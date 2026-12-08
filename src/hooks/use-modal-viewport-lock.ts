import { useEffect, useState } from "react";
import type { SxProps, Theme } from "@mui/material/styles";

interface SavedBodyStyles {
  scrollX: number;
  scrollY: number;
  htmlOverflow: string;
  htmlOverscrollBehavior: string;
  bodyPosition: string;
  bodyTop: string;
  bodyLeft: string;
  bodyRight: string;
  bodyWidth: string;
  bodyOverflow: string;
  bodyOverscrollBehavior: string;
}

let activeLockCount = 0;
let savedStyles: SavedBodyStyles | null = null;

/**
 * Locks background document scrolling using a reference-counted `position: fixed`
 * strategy so iOS Safari cannot scroll the background page behind open modals.
 */
export function useLockBodyScroll(locked: boolean): void {
  useEffect(() => {
    if (!locked || typeof window === "undefined") {
      return;
    }

    if (activeLockCount === 0) {
      const html = document.documentElement;
      const body = document.body;
      const scrollX = window.scrollX || window.pageXOffset || 0;
      const scrollY = window.scrollY || window.pageYOffset || 0;

      savedStyles = {
        scrollX,
        scrollY,
        htmlOverflow: html.style.overflow,
        htmlOverscrollBehavior: html.style.overscrollBehavior,
        bodyPosition: body.style.position,
        bodyTop: body.style.top,
        bodyLeft: body.style.left,
        bodyRight: body.style.right,
        bodyWidth: body.style.width,
        bodyOverflow: body.style.overflow,
        bodyOverscrollBehavior: body.style.overscrollBehavior,
      };

      html.style.overflow = "hidden";
      html.style.overscrollBehavior = "none";

      body.style.position = "fixed";
      body.style.top = `-${scrollY}px`;
      body.style.left = "0";
      body.style.right = "0";
      body.style.width = "100%";
      body.style.overflow = "hidden";
      body.style.overscrollBehavior = "none";
    }

    activeLockCount += 1;

    return () => {
      activeLockCount = Math.max(0, activeLockCount - 1);
      if (activeLockCount === 0 && savedStyles) {
        const html = document.documentElement;
        const body = document.body;
        const toRestore = savedStyles;
        savedStyles = null;

        html.style.overflow = toRestore.htmlOverflow;
        html.style.overscrollBehavior = toRestore.htmlOverscrollBehavior;

        body.style.position = toRestore.bodyPosition;
        body.style.top = toRestore.bodyTop;
        body.style.left = toRestore.bodyLeft;
        body.style.right = toRestore.bodyRight;
        body.style.width = toRestore.bodyWidth;
        body.style.overflow = toRestore.bodyOverflow;
        body.style.overscrollBehavior = toRestore.bodyOverscrollBehavior;

        window.scrollTo(toRestore.scrollX, toRestore.scrollY);
      }
    };
  }, [locked]);
}

interface VisualViewportState {
  height: number | null;
  offsetTop: number;
}

/**
 * Tracks `window.visualViewport` dimensions while a modal is open so iOS Safari
 * keeps the dialog sized above the software keyboard without shifting the page.
 */
export function useVisualViewport(active: boolean): VisualViewportState {
  const [viewport, setViewport] = useState<VisualViewportState>({
    height: null,
    offsetTop: 0,
  });

  useEffect(() => {
    if (!active || typeof window === "undefined" || !window.visualViewport) {
      setViewport({ height: null, offsetTop: 0 });
      return;
    }

    const vv = window.visualViewport;
    const sync = () => {
      const nextHeight = Math.round(vv.height);
      const nextOffsetTop = Math.round(vv.offsetTop);
      setViewport((prev) =>
        prev.height === nextHeight && prev.offsetTop === nextOffsetTop
          ? prev
          : { height: nextHeight, offsetTop: nextOffsetTop }
      );
    };

    sync();
    vv.addEventListener("resize", sync);
    vv.addEventListener("scroll", sync);

    return () => {
      vv.removeEventListener("resize", sync);
      vv.removeEventListener("scroll", sync);
    };
  }, [active]);

  return viewport;
}

/**
 * Ensures a newly focused form field stays visible inside the modal's scroll
 * container when the mobile keyboard opens, without scrolling the outer page.
 */
export function scrollModalFieldIntoView(
  container: HTMLElement | null,
  target: EventTarget | null
): void {
  if (!container || !(target instanceof HTMLElement)) {
    return;
  }

  const tag = target.tagName;
  if (tag !== "INPUT" && tag !== "SELECT" && tag !== "TEXTAREA") {
    return;
  }

  window.setTimeout(() => {
    if (!container.contains(target)) {
      return;
    }
    const containerRect = container.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    if (
      targetRect.top < containerRect.top + 8 ||
      targetRect.bottom > containerRect.bottom - 8
    ) {
      target.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, 150);
}

export const MODAL_BACKDROP_SX: SxProps<Theme> = {
  touchAction: "none",
  overscrollBehavior: "none",
};

export const MODAL_DIALOG_CONTENT_SX: SxProps<Theme> = {
  flex: "1 1 auto",
  overflowY: "auto",
  WebkitOverflowScrolling: "touch",
  overscrollBehavior: "contain",
  touchAction: "pan-y",
  px: { xs: 1.5, sm: 3 },
  pt: { xs: 1, sm: 1.5 },
  pb: { xs: 2.5, sm: 3 },
};

export function getResponsiveDialogSx(
  viewportHeight: number | null,
  viewportOffsetTop: number
): SxProps<Theme> {
  return {
    "& .MuiDialog-container": {
      overscrollBehavior: "none",
      "@media (max-width:599.95px)": {
        position: "fixed",
        top: `${viewportOffsetTop}px`,
        left: 0,
        right: 0,
        height: viewportHeight ? `${viewportHeight}px` : "100dvh",
        alignItems: "center",
        justifyContent: "center",
      },
    },
    "& .MuiDialog-paper": {
      display: "flex",
      flexDirection: "column",
      overflow: "hidden",
      borderRadius: "12px",
      m: { xs: 1.5, sm: 4 },
      width: { xs: "calc(100% - 24px)", sm: "100%" },
      maxHeight: { xs: "calc(100% - 24px)", sm: "calc(100vh - 64px)" },
    },
  };
}

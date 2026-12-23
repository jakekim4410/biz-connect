"use client";
import { useEffect, useRef } from "react";
export default function EarthVideo({ paused }: { paused: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const lite = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection?.saveData;
    let visible = false;
    function sync() {
      if (paused || !visible || document.hidden || motion.matches || lite) {
        el.pause();
        return;
      }
      if (!el.hasAttribute("src")) el.src = "/scenes/earth.mp4";
      el.play().catch(() => {});
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(el);
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      el.pause();
    };
  }, [paused]);
  return (
    <video
      ref={ref}
      preload="none"
      muted
      loop
      playsInline
      disablePictureInPicture
      poster="/scenes/earth.webp"
      aria-hidden="true"
    />
  );
}

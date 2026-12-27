"use client";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, type RefObject } from "react";

/** Scroll-driven entrances for the card page. The markup already holds its final
 *  state, so without scripts or with reduced motion everything is simply there.
 *  data-count counts a number up, data-grow="x|y" grows a bar, data-rise slides in. */
export function useMotion(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = root.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      const when = (t: Element) => ({ trigger: t, start: "top 88%", once: true });
      gsap.utils.toArray<HTMLElement>("[data-chapter]").forEach((ch) => {
        gsap.utils.toArray<HTMLElement>("[data-rise]", ch).forEach((x) =>
          gsap.from(x, { y: 46, autoAlpha: 0, duration: 0.9, ease: "expo.out", scrollTrigger: when(x) }));
        gsap.utils.toArray<HTMLElement>("[data-count]", ch).forEach((x) => {
          const end = Number(x.dataset.count), v = { n: 0 };
          const write = () => { x.textContent = Math.round(v.n).toLocaleString("en"); };
          gsap.to(v, { n: end, duration: 1.3, ease: "power3.out", onStart: write, onUpdate: write, scrollTrigger: when(x) });
        });
        gsap.utils.toArray<HTMLElement>("[data-grow]", ch).forEach((x) => {
          const y = x.dataset.grow === "y";
          gsap.from(x, { [y ? "scaleY" : "scaleX"]: 0, duration: 1.2, delay: Number(x.dataset.delay ?? 0), ease: "expo.out", scrollTrigger: when(y ? x.closest("ol")! : x) });
        });
      });
    }, el);
    return () => ctx.revert();
  }, [root]);
}

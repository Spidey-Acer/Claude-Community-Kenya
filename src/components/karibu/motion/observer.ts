// Server-rendered content remains readable while JS loads. Only hide sections
// the observer has positively identified as below the fold.
let observer: IntersectionObserver | null = null;

export function register(el: Element): void {
  if (typeof IntersectionObserver === "undefined") return;
  observer ??= new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const { target, isIntersecting, boundingClientRect, rootBounds } = entry;
      if (isIntersecting) {
        target.classList.remove("reveal-pending");
        target.classList.add("in-view");
        observer?.unobserve(target);
      } else if (rootBounds && boundingClientRect.top >= rootBounds.bottom) {
        target.classList.add("reveal-pending");
      }
    }
  });
  observer.observe(el);
}

export function unregister(el: Element): void {
  observer?.unobserve(el);
  el.classList.remove("reveal-pending");
}

/** Delete/Backspace may remove the selected relationship only from the page body or inside the canvas. */
export function isCanvasKeyTarget(target: EventTarget | null): boolean {
  if (typeof Element === "undefined" || !(target instanceof Element)) return false;
  if (target === document.body) return true;
  const el = target as HTMLElement;
  if (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)) return false;
  return target.closest(".react-flow") !== null;
}

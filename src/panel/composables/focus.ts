import { type ComponentPublicInstance } from "vue";

/** What a template ref gives for an element or a Naive UI component. */
export type FocusTarget = Element | ComponentPublicInstance | null | undefined;

/** Focuses an element, or the root element of a component such as `NButton` or `NInput`. */
export function focusElement(target: FocusTarget): void {
  if (!target) return;
  const component = target as ComponentPublicInstance & { focus?: () => void };
  // NInput exposes focus() that targets its inner field; buttons focus their root element.
  if (typeof component.focus === "function") component.focus();
  else (component.$el as HTMLElement | undefined)?.focus();
}

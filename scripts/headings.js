export const HEADINGS = 'h1, h2, h3, h4, h5, h6';

/**
 * Finds the nearest heading before an element, ignoring headings that
 * blocks generate themselves (accordion questions, tab panel titles).
 * @param {Element} el The element
 * @returns {Element|undefined} The heading
 */
export function getPreviousHeading(el) {
  const scope = el.closest('main') || document.body;
  return [...scope.querySelectorAll(HEADINGS)]
    .filter((h) => !h.closest('.accordion-item, .tabs-panel'))
    // eslint-disable-next-line no-bitwise
    .filter((h) => h.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)
    .pop();
}

/**
 * Heading level for headings a block creates: one below the nearest
 * heading before it, so the outline never skips a level (WCAG 1.3.1).
 * @param {Element} el The block element
 * @returns {number} Heading level, 2 to 6
 */
export function getNextHeadingLevel(el) {
  const previous = getPreviousHeading(el);
  return previous ? Math.min(6, Number(previous.tagName[1]) + 1) : 2;
}

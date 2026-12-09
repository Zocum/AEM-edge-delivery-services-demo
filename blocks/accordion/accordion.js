const HEADINGS = 'h1, h2, h3, h4, h5, h6';

let instanceCount = 0;

/**
 * Picks the heading level for the questions: one below the nearest heading
 * before the block, so the outline never skips a level (WCAG 1.3.1).
 * Headings inside other accordions don't count.
 * @param {Element} block The block element
 * @returns {number} Heading level, 2 to 6
 */
function getHeadingLevel(block) {
  const scope = block.closest('main') || document.body;
  const previous = [...scope.querySelectorAll(HEADINGS)]
    .filter((h) => !h.closest('.accordion'))
    // eslint-disable-next-line no-bitwise
    .filter((h) => h.compareDocumentPosition(block) & Node.DOCUMENT_POSITION_FOLLOWING)
    .pop();
  return previous ? Math.min(6, Number(previous.tagName[1]) + 1) : 2;
}

/**
 * Returns the inline content of the question cell. Authors may type plain
 * text, a paragraph or even a heading; only the phrasing content is kept,
 * since it goes inside a <button>.
 * @param {Element} cell The question cell
 * @returns {Node[]} Inline nodes
 */
function getQuestionContent(cell) {
  const only = cell.children.length === 1 ? cell.firstElementChild : null;
  const source = only && only.matches(`p, ${HEADINGS}`) ? only : cell;
  return [...source.childNodes];
}

/**
 * Splits a row into question and answer. Rows usually have two cells;
 * a single-cell row uses its first element as the question.
 * @param {Element} row The block row
 * @returns {{ question: Node[], answer: Node[] } | null}
 */
function readRow(row) {
  const cells = [...row.children];
  if (cells.length >= 2) {
    return {
      question: getQuestionContent(cells[0]),
      answer: cells.slice(1).flatMap((c) => [...c.childNodes]),
    };
  }
  if (cells.length === 1 && cells[0].firstElementChild) {
    const [first, ...rest] = [...cells[0].children];
    return { question: getQuestionContent(first), answer: rest };
  }
  return null;
}

/**
 * loads and decorates the accordion
 * @param {Element} block The accordion block element
 */
export default function decorate(block) {
  instanceCount += 1;
  const level = getHeadingLevel(block);
  const items = [...block.children].map(readRow)
    .filter((item) => item && item.question.some((n) => n.textContent.trim()));

  const setExpanded = (button, panel, expanded) => {
    button.setAttribute('aria-expanded', String(expanded));
    // until-found: closed answers stay searchable with the browser's find-in-page
    if (expanded) panel.removeAttribute('hidden');
    else panel.setAttribute('hidden', 'until-found');
  };

  const elements = items.map(({ question, answer }, i) => {
    const id = `accordion-${instanceCount}-${i + 1}`;

    const item = document.createElement('div');
    item.className = 'accordion-item';

    const heading = document.createElement(`h${level}`);
    heading.className = 'accordion-heading';

    const button = document.createElement('button');
    button.type = 'button';
    button.id = `${id}-button`;
    button.setAttribute('aria-controls', `${id}-panel`);
    const label = document.createElement('span');
    label.className = 'accordion-label';
    label.append(...question);
    const icon = document.createElement('span');
    icon.className = 'accordion-icon';
    icon.setAttribute('aria-hidden', 'true');
    button.append(label, icon);
    heading.append(button);

    const panel = document.createElement('div');
    panel.className = 'accordion-panel';
    panel.id = `${id}-panel`;
    const body = document.createElement('div');
    body.className = 'accordion-panel-body';
    body.append(...answer);
    panel.append(body);

    setExpanded(button, panel, false);
    button.addEventListener('click', () => {
      setExpanded(button, panel, button.getAttribute('aria-expanded') !== 'true');
    });
    // the browser found a match inside a closed answer: open it for real
    panel.addEventListener('beforematch', () => setExpanded(button, panel, true));

    item.append(heading, panel);
    return item;
  });

  block.replaceChildren(...elements);
}

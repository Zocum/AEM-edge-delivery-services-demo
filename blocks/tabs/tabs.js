import { toClassName } from '../../scripts/aem.js';
import { HEADINGS, getPreviousHeading, getNextHeadingLevel } from '../../scripts/headings.js';

let instanceCount = 0;

/**
 * Returns the inline content of a label cell (it goes inside a tab button).
 * @param {Element} cell The label cell
 * @returns {Node[]} Inline nodes
 */
function getLabelContent(cell) {
  const only = cell.children.length === 1 ? cell.firstElementChild : null;
  const source = only && only.matches(`p, ${HEADINGS}`) ? only : cell;
  return [...source.childNodes];
}

/**
 * Step 1: plain sections (heading + content). This is what readers get if
 * the enhancement below fails, and what prints.
 * @param {Element} block The block element
 * @param {number} id Instance number, for unique ids
 * @returns {Element[]} The panels
 */
function buildSections(block, id) {
  const level = getNextHeadingLevel(block);
  const used = new Set();
  return [...block.children].map((row, i) => {
    const [labelCell, ...contentCells] = [...row.children];
    if (!labelCell || !labelCell.textContent.trim()) return null;
    const label = getLabelContent(labelCell);
    let slug = toClassName(labelCell.textContent) || `${i + 1}`;
    if (used.has(slug)) slug = `${slug}-${i + 1}`;
    used.add(slug);

    const panel = document.createElement('div');
    panel.className = 'tabs-panel';
    panel.id = `tabs-${id}-${slug}-panel`;
    const heading = document.createElement(`h${level}`);
    heading.className = 'tabs-panel-heading';
    heading.append(...label);
    panel.append(heading, ...contentCells.flatMap((cell) => [...cell.childNodes]));
    return panel;
  }).filter(Boolean);
}

/**
 * Step 2: WAI-ARIA APG tabs with automatic activation.
 * https://www.w3.org/WAI/ARIA/apg/patterns/tabs/
 * @param {Element} block The block element
 * @param {Element[]} panels The panels
 * @param {number} id Instance number, for unique ids
 */
function enhance(block, panels, id) {
  const tablist = document.createElement('div');
  tablist.className = 'tabs-list';
  tablist.setAttribute('role', 'tablist');
  const title = getPreviousHeading(block);
  if (title) {
    title.id = title.id || `tabs-${id}-title`;
    tablist.setAttribute('aria-labelledby', title.id);
  }

  const tabs = panels.map((panel) => {
    const heading = panel.querySelector('.tabs-panel-heading');
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'tabs-tab';
    tab.id = panel.id.replace(/-panel$/, '-tab');
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    tab.append(...[...heading.childNodes].map((n) => n.cloneNode(true)));
    // the tab names the panel now; the heading stays for print only
    heading.hidden = true;

    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    // lets keyboard users reach panels whose content has nothing focusable
    panel.tabIndex = 0;
    tablist.append(tab);
    return tab;
  });

  const select = (index, focus) => {
    tabs.forEach((tab, i) => {
      const selected = i === index;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1; // roving tabindex: one tab stop for the list
      panels[i].hidden = !selected;
    });
    if (focus) tabs[index].focus();
  };

  tablist.addEventListener('click', (e) => {
    const tab = e.target.closest('[role="tab"]');
    if (tab) select(tabs.indexOf(tab), false);
  });

  tablist.addEventListener('keydown', (e) => {
    const current = tabs.indexOf(document.activeElement);
    if (current < 0) return;
    const last = tabs.length - 1;
    const next = {
      ArrowRight: current === last ? 0 : current + 1,
      ArrowLeft: current === 0 ? last : current - 1,
      Home: 0,
      End: last,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    select(next, true); // automatic activation: focus selects
  });

  // a link to a tab (#…-tab or #…-panel) opens it
  const fromHash = panels.findIndex((p) => `#${p.id}` === window.location.hash
    || `#${p.id.replace(/-panel$/, '-tab')}` === window.location.hash);
  select(Math.max(0, fromHash), false);
  block.prepend(tablist);
}

/**
 * loads and decorates the tabs
 * @param {Element} block The tabs block element
 */
export default function decorate(block) {
  instanceCount += 1;
  const panels = buildSections(block, instanceCount);
  block.replaceChildren(...panels);
  // one tab is not a tab interface: leave it as a plain section
  if (panels.length > 1) enhance(block, panels, instanceCount);
}

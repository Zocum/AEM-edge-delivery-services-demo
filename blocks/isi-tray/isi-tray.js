import { getMetadata } from '../../scripts/aem.js';
import { loadFragment } from '../fragment/fragment.js';

const DEFAULT_FRAGMENT = '/fragments/isi';
const DEFAULT_TITLE = 'Important Safety Information';
const HEADINGS = 'h1, h2, h3, h4, h5, h6';
const FOCUS_GAP = 8;

let instanceCount = 0;

/**
 * Resolves where the ISI content lives: a link authored in the block,
 * then the page's `isi` metadata, then the site-wide default fragment.
 * @param {Element} block The block element
 * @returns {string} The fragment path
 */
function getFragmentPath(block) {
  const link = block.querySelector('a[href]');
  const source = link ? link.getAttribute('href') : getMetadata('isi');
  if (!source) return DEFAULT_FRAGMENT;
  try {
    return new URL(source, window.location).pathname;
  } catch {
    return DEFAULT_FRAGMENT;
  }
}

/**
 * Collects the ISI content nodes. Authors can either put the ISI text
 * straight into the block, or point the block at a fragment (preferred:
 * one source of truth for every page).
 * @param {Element} block The block element
 * @returns {Promise<Element[]>} The content elements
 */
async function getContent(block) {
  const cells = [...block.querySelectorAll(':scope > div > div')];
  const authored = cells.flatMap((cell) => [...cell.children]);
  const isOnlyLink = authored.length === 1
    && authored[0].querySelectorAll('a').length === 1
    && authored[0].textContent.trim() === authored[0].querySelector('a').textContent.trim();
  if (authored.length && !isOnlyLink) return authored;
  if (!authored.length && cells.some((cell) => cell.textContent.trim())) {
    // plain text with no wrapping element
    const p = document.createElement('p');
    p.textContent = block.textContent.trim();
    return [p];
  }

  const fragment = await loadFragment(getFragmentPath(block));
  if (!fragment) return [];
  return [...fragment.querySelectorAll(':scope > .section > div')]
    .flatMap((wrapper) => [...wrapper.children]);
}

/**
 * Re-levels headings so the ISI title is an h2 and sub-headings follow
 * without skipping levels (WCAG 1.3.1).
 * @param {Element[]} nodes The content elements
 * @returns {Element[]} The content with adjusted headings
 */
function normalizeHeadings(nodes) {
  const first = nodes.find((n) => n.matches(HEADINGS))
    || nodes.map((n) => n.querySelector(HEADINGS)).find(Boolean);
  if (!first) return nodes;
  const shift = 2 - Number(first.tagName[1]);
  if (!shift) return nodes;
  const retag = (heading) => {
    const level = Math.min(6, Math.max(2, Number(heading.tagName[1]) + shift));
    const replacement = document.createElement(`h${level}`);
    [...heading.attributes].forEach(({ name, value }) => replacement.setAttribute(name, value));
    replacement.append(...heading.childNodes);
    heading.replaceWith(replacement);
    return replacement;
  };
  return nodes.map((node) => {
    if (node.matches(HEADINGS)) return retag(node);
    node.querySelectorAll(HEADINGS).forEach(retag);
    return node;
  });
}

/**
 * Builds the inline ISI: the full text, in the normal reading order of the page.
 * @param {Element[]} nodes The content elements
 * @param {string} id Unique id suffix
 * @returns {{ inline: Element, title: string }}
 */
function buildInline(nodes, id) {
  const inline = document.createElement('section');
  inline.className = 'isi-tray-inline';

  let heading = nodes[0] && nodes[0].matches('h2') ? nodes[0] : null;
  if (!heading) {
    heading = document.createElement('h2');
    heading.textContent = DEFAULT_TITLE;
    nodes.unshift(heading);
  }
  heading.id = heading.id || `isi-title-${id}`;
  // lets us move focus here if the tray hides while it holds focus
  heading.tabIndex = -1;
  inline.setAttribute('aria-labelledby', heading.id);
  inline.append(...nodes);
  return { inline, title: heading.textContent.trim() || DEFAULT_TITLE };
}

/**
 * Builds the fixed tray: a toggle button and a copy of the ISI body.
 * @param {Element} inline The inline ISI section
 * @param {string} title The ISI title
 * @param {string} id Unique id suffix
 * @returns {{ tray: Element, toggle: Element, content: Element }}
 */
function buildTray(inline, title, id) {
  const tray = document.createElement('aside');
  tray.className = 'isi-tray-panel';
  tray.setAttribute('aria-label', title);
  tray.dataset.visible = 'false';
  tray.dataset.expanded = 'false';

  const content = document.createElement('div');
  content.className = 'isi-tray-content';
  content.id = `isi-tray-content-${id}`;
  [...inline.children].slice(1).forEach((node) => {
    const copy = node.cloneNode(true);
    copy.removeAttribute('id');
    copy.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
    content.append(copy);
  });
  // collapsed preview is visual only; the full text is one click away
  content.inert = true;

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'isi-tray-toggle';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', content.id);
  const label = document.createElement('span');
  label.className = 'isi-tray-title';
  label.textContent = title;
  const icon = document.createElement('span');
  icon.className = 'isi-tray-icon';
  icon.setAttribute('aria-hidden', 'true');
  toggle.append(label, icon);

  tray.append(toggle, content);
  return { tray, toggle, content };
}

/**
 * Wires up expand/collapse, Esc, visibility and the focus-not-obscured offset.
 */
function bindTray({
  tray, toggle, content, inline,
}) {
  const root = document.documentElement;
  const isExpanded = () => toggle.getAttribute('aria-expanded') === 'true';
  const isVisible = () => tray.dataset.visible === 'true';

  // WCAG 2.4.11: keep the collapsed tray height as scroll padding, so the
  // browser never scrolls a focused element underneath the tray.
  let collapsedHeight = 0;
  const updateOffset = () => {
    // + a small gap so focus outlines and sub-pixel rounding stay clear of the tray
    root.style.scrollPaddingBottom = isVisible() ? `${collapsedHeight + FOCUS_GAP}px` : '';
  };
  new ResizeObserver(() => {
    if (isExpanded()) return;
    collapsedHeight = Math.ceil(tray.getBoundingClientRect().height);
    updateOffset();
  }).observe(tray);

  const setExpanded = (expanded) => {
    toggle.setAttribute('aria-expanded', String(expanded));
    tray.dataset.expanded = String(expanded);
    content.inert = !expanded;
    if (expanded) {
      content.tabIndex = 0; // the expanded body scrolls; keyboard users need to reach it
      content.scrollTop = 0;
    } else {
      content.removeAttribute('tabindex');
    }
  };

  toggle.addEventListener('click', () => setExpanded(!isExpanded()));

  tray.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isExpanded()) {
      e.preventDefault();
      setExpanded(false);
      toggle.focus();
    }
  });

  // the expanded tray covers part of the page: close it when keyboard focus
  // moves on, so the newly focused element is never hidden behind it
  tray.addEventListener('focusout', (e) => {
    if (isExpanded() && e.relatedTarget && !tray.contains(e.relatedTarget)) {
      setExpanded(false);
    }
  });

  const setVisible = (visible) => {
    if (visible === isVisible()) return;
    if (!visible) {
      if (tray.contains(document.activeElement)) inline.querySelector('h2').focus();
      setExpanded(false);
    }
    tray.dataset.visible = String(visible);
    updateOffset();
  };

  // hide the tray once the inline ISI is on screen (or already scrolled past)
  new IntersectionObserver(([entry]) => {
    setVisible(!entry.isIntersecting && entry.boundingClientRect.top > 0);
  }).observe(inline);
}

/**
 * loads and decorates the ISI tray
 * @param {Element} block The isi-tray block element
 */
export default async function decorate(block) {
  instanceCount += 1;
  const id = String(instanceCount);
  const nodes = normalizeHeadings(await getContent(block));
  block.textContent = '';
  if (!nodes.length) return;

  const { inline, title } = buildInline(nodes, id);
  block.append(inline);

  // only one tray per page, even if an author adds the block twice
  if (document.querySelector('.isi-tray-panel')) return;
  const { tray, toggle, content } = buildTray(inline, title, id);
  // outside <main>: a complementary landmark must be top level
  const main = block.closest('main') || document.querySelector('main');
  main.after(tray);
  bindTray({
    tray, toggle, content, inline,
  });
}

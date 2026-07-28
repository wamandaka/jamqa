import { DomSnapshotInfo } from '@jamdev/shared';

export function captureDomSnapshot(selectedElement?: HTMLElement | null): DomSnapshotInfo {
  const pageTitle = document.title || 'Untitled Page';
  
  // Clone HTML document element to avoid mutating live DOM
  const clone = document.documentElement.cloneNode(true) as HTMLElement;

  // Strip script and style tags to minimize payload size and avoid security risks
  const scripts = clone.querySelectorAll('script, noscript, style');
  scripts.forEach((node) => node.remove());

  let selectedElementSelector: string | undefined;
  if (selectedElement) {
    selectedElementSelector = getCssSelector(selectedElement);
  }

  return {
    pageTitle,
    htmlTree: clone.outerHTML.slice(0, 500000), // Cap payload size at 500KB
    selectedElementSelector,
  };
}

function getCssSelector(element: HTMLElement): string {
  if (element.id) {
    return `#${element.id}`;
  }
  if (element.className && typeof element.className === 'string') {
    const classes = element.className.split(' ').filter(Boolean).join('.');
    if (classes) return `${element.tagName.toLowerCase()}.${classes}`;
  }
  return element.tagName.toLowerCase();
}

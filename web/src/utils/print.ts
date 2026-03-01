const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const collectStyles = () =>
  Array.from(
    document.querySelectorAll<HTMLLinkElement | HTMLStyleElement>(
      'link[rel="stylesheet"], style',
    ),
  )
    .map((node) => node.outerHTML)
    .join('\n');

export const printElementById = (
  elementId: string,
  options?: { title?: string },
) => {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }

  const source = document.getElementById(elementId);
  if (!source) return false;

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';
  document.body.appendChild(iframe);

  const title = escapeHtml(options?.title || document.title || 'Print');
  const styles = collectStyles();
  const printDoc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!printDoc) {
    iframe.remove();
    return false;
  }

  printDoc.open();
  printDoc.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${title}</title>
    ${styles}
    <style>
      @page { margin: 10mm; }
      body {
        margin: 0;
        padding: 16px;
        background: #fff;
        color: #111827;
      }
      .print-host {
        max-width: 100%;
      }
      .print-export-hide {
        display: none !important;
      }
    </style>
  </head>
  <body>
    <div class="print-host">${source.outerHTML}</div>
  </body>
</html>`);
  printDoc.close();

  const cleanup = () => {
    // Delay removal so print dialog can consume frame content reliably.
    setTimeout(() => iframe.remove(), 800);
  };

  const triggerPrint = () => {
    const frameWindow = iframe.contentWindow;
    if (!frameWindow) {
      cleanup();
      return;
    }
    frameWindow.onafterprint = cleanup;
    frameWindow.focus();
    frameWindow.print();
    // Fallback cleanup for browsers that do not fire afterprint reliably.
    setTimeout(cleanup, 4000);
  };

  if (printDoc.readyState === 'complete') {
    setTimeout(triggerPrint, 120);
  } else {
    iframe.onload = () => setTimeout(triggerPrint, 120);
  }

  return true;
};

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

type PaperSize = 'thermal' | 'a4' | 'a5';

const resolvePaperSize = (source: HTMLElement): PaperSize => {
  const explicit =
    source.getAttribute('data-paper-size') ||
    source.querySelector<HTMLElement>('[data-paper-size]')?.getAttribute('data-paper-size') ||
    '';
  const normalized = explicit.trim().toLowerCase();
  if (normalized === 'thermal' || normalized === 'a4' || normalized === 'a5') {
    return normalized as PaperSize;
  }
  return 'a4';
};

const buildPrintCss = (paperSize: PaperSize) => {
  if (paperSize === 'thermal') {
    return `
      @page { size: 80mm auto; margin: 4mm; }
      html, body {
        overflow: visible !important;
      }
      body {
        margin: 0;
        padding: 0;
        background: #fff;
        color: #111827;
      }
      .print-host {
        width: 80mm;
        margin: 0 auto;
        overflow: visible !important;
      }
      .print-host * {
        scrollbar-width: none !important;
      }
      .print-host *::-webkit-scrollbar {
        width: 0 !important;
        height: 0 !important;
        display: none !important;
      }
      .print-host .overflow-auto,
      .print-host .overflow-y-auto,
      .print-host .overflow-x-auto,
      .print-host .overflow-scroll,
      .print-host .custom-scrollbar {
        overflow: visible !important;
      }
      .print-export-hide {
        display: none !important;
      }
    `;
  }
  if (paperSize === 'a5') {
    return `
      @page { size: A5 portrait; margin: 8mm; }
      html, body {
        overflow: visible !important;
      }
      body {
        margin: 0;
        padding: 10px;
        background: #fff;
        color: #111827;
      }
      .print-host {
        max-width: 100%;
        overflow: visible !important;
      }
      .print-host * {
        scrollbar-width: none !important;
      }
      .print-host *::-webkit-scrollbar {
        width: 0 !important;
        height: 0 !important;
        display: none !important;
      }
      .print-host .overflow-auto,
      .print-host .overflow-y-auto,
      .print-host .overflow-x-auto,
      .print-host .overflow-scroll,
      .print-host .custom-scrollbar {
        overflow: visible !important;
      }
      .print-export-hide {
        display: none !important;
      }
    `;
  }
  return `
    @page { size: A4 portrait; margin: 10mm; }
    html, body {
      overflow: visible !important;
    }
    body {
      margin: 0;
      padding: 16px;
      background: #fff;
      color: #111827;
    }
    .print-host {
      max-width: 100%;
      overflow: visible !important;
    }
    .print-host * {
      scrollbar-width: none !important;
    }
    .print-host *::-webkit-scrollbar {
      width: 0 !important;
      height: 0 !important;
      display: none !important;
    }
    .print-host .overflow-auto,
    .print-host .overflow-y-auto,
    .print-host .overflow-x-auto,
    .print-host .overflow-scroll,
    .print-host .custom-scrollbar {
      overflow: visible !important;
    }
    .print-export-hide {
      display: none !important;
    }
  `;
};

export const printElementById = (
  elementId: string,
  options?: { title?: string },
) => {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }

  const source = document.getElementById(elementId);
  if (!source) return false;
  const paperSize = resolvePaperSize(source);
  const printCss = buildPrintCss(paperSize);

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
      ${printCss}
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

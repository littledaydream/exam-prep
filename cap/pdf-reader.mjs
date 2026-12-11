const pdfLibrary = new URL('./vendor/pdfjs/pdf.min.mjs', import.meta.url);
const pdfWorker = new URL('./vendor/pdfjs/pdf.worker.min.mjs', import.meta.url);
const cMapUrl = new URL('./vendor/pdfjs/cmaps/', import.meta.url).href;
const zoomSteps = [1, 1.25, 1.5, 1.75, 2];
let libraryPromise;

function loadLibrary() {
  libraryPromise ??= import(pdfLibrary.href).then((library) => {
    library.GlobalWorkerOptions.workerSrc = pdfWorker.href;
    return library;
  });
  return libraryPromise;
}

async function readPDF(source, signal) {
  if (source instanceof Blob) return new Uint8Array(await source.arrayBuffer());

  const url = new URL(source, window.location.href);
  if (url.protocol !== 'https:' && url.origin !== window.location.origin) {
    throw new Error('PDF source must use HTTPS or match the page origin');
  }
  const response = await fetch(url, { credentials: 'omit', signal });
  if (!response.ok) throw new Error(`PDF download failed (${response.status})`);
  return new Uint8Array(await response.arrayBuffer());
}

function createButton(text, label) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  if (label) button.setAttribute('aria-label', label);
  button.disabled = true;
  return button;
}

function pageNumber(value) {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) ? Math.max(1, number) : 1;
}

export function mountPDF(container, { source = null, page = 1, enabled = true } = {}) {
  const toolbar = document.createElement('div');
  toolbar.className = 'pdf-toolbar';
  toolbar.setAttribute('role', 'group');
  toolbar.setAttribute('aria-label', '試題本翻頁與縮放');

  const pager = document.createElement('div');
  pager.className = 'pdf-pager';
  const previous = createButton('上一頁');
  const next = createButton('下一頁');
  const positionWrap = document.createElement('label');
  positionWrap.className = 'pdf-page-jump';
  const pageInput = document.createElement('input');
  pageInput.type = 'number';
  pageInput.min = '1';
  pageInput.inputMode = 'numeric';
  pageInput.setAttribute('aria-label', '試題本頁碼');
  const pageTotal = document.createElement('span');
  positionWrap.append('第 ', pageInput, pageTotal);
  pager.append(previous, positionWrap, next);

  const zoomControls = document.createElement('div');
  zoomControls.className = 'pdf-zoom';
  const zoomOut = createButton('−', '縮小題本');
  const zoomReset = createButton('100%', '重設為原始寬度');
  const zoomIn = createButton('＋', '放大題本');
  zoomControls.append(zoomOut, zoomReset, zoomIn);

  toolbar.append(pager, zoomControls);
  toolbar.hidden = true;

  const stage = document.createElement('div');
  stage.className = 'pdf-stage';

  const canvas = document.createElement('canvas');
  canvas.className = 'pdf-page';
  canvas.setAttribute('role', 'img');
  canvas.hidden = true;
  stage.append(canvas);

  const status = document.createElement('p');
  status.className = 'pdf-status';
  status.setAttribute('role', 'status');
  container.replaceChildren(toolbar, status, stage);

  let currentSource;
  let currentPage = pageNumber(page);
  let zoomIndex = 0;
  let loading;
  let loadingTask;
  let pdf;
  let renderTask;
  let renderNumber = 0;
  let renderedWidth = 0;
  let observer;
  let frame;
  let destroyed = false;

  function showStatus(message) {
    status.textContent = message;
    status.hidden = !message;
  }

  function updateToolbar() {
    const zoom = zoomSteps[zoomIndex];
    toolbar.hidden = !pdf;
    previous.disabled = !pdf || currentPage <= 1;
    next.disabled = !pdf || currentPage >= pdf.numPages;
    pageInput.disabled = !pdf;
    pageInput.max = pdf ? String(pdf.numPages) : '1';
    pageInput.value = pdf ? String(currentPage) : '';
    pageTotal.textContent = pdf ? `／${pdf.numPages} 頁` : '';
    zoomOut.disabled = !pdf || zoomIndex <= 0;
    zoomIn.disabled = !pdf || zoomIndex >= zoomSteps.length - 1;
    zoomReset.disabled = !pdf || zoomIndex === 0;
    zoomReset.textContent = `${Math.round(zoom * 100)}%`;
  }

  function reportError(error) {
    if (error?.name === 'AbortError' || error?.name === 'RenderingCancelledException') return;
    showStatus('題本預覽暫時無法顯示，可開啟官方檔案。');
    container.dispatchEvent(new CustomEvent('pdf-reader-error', { detail: error }));
  }

  async function renderPage() {
    if (!pdf || destroyed) return;

    const request = ++renderNumber;
    const requestedPage = currentPage;
    const zoom = zoomSteps[zoomIndex];
    const width = stage.clientWidth || container.clientWidth;
    renderedWidth = container.clientWidth;
    renderTask?.cancel();
    if (!width) return;
    let pdfPage;
    try {
      pdfPage = await pdf.getPage(requestedPage);
      if (request !== renderNumber) return;

      const naturalWidth = pdfPage.getViewport({ scale: 1 }).width;
      const targetCssWidth = width * zoom;
      const pixelWidth = Math.max(560, Math.min(targetCssWidth * (window.devicePixelRatio || 1), 3200));
      const viewport = pdfPage.getViewport({ scale: pixelWidth / naturalWidth });
      const buffer = document.createElement('canvas');
      buffer.width = Math.ceil(viewport.width);
      buffer.height = Math.ceil(viewport.height);
      renderTask = pdfPage.render({ canvas: buffer, viewport });
      await renderTask.promise;
      if (request !== renderNumber) return;

      canvas.width = buffer.width;
      canvas.height = buffer.height;
      canvas.style.width = zoom > 1 ? `${Math.round(zoom * 100)}%` : '100%';
      canvas.style.maxWidth = zoom > 1 ? 'none' : '100%';
      canvas.getContext('2d').drawImage(buffer, 0, 0);
      canvas.setAttribute('aria-label', `官方試題本第 ${requestedPage} 頁`);
      canvas.hidden = false;
      showStatus('');
      container.dispatchEvent(new CustomEvent('pdf-reader-ready', { detail: { page: requestedPage, zoom } }));
    } catch (error) {
      if (request === renderNumber) reportError(error);
    } finally {
      pdfPage?.cleanup();
      if (request === renderNumber) renderTask = undefined;
    }
  }

  function goTo(value) {
    const requestedPage = pageNumber(value);
    const targetPage = pdf ? Math.min(requestedPage, pdf.numPages) : requestedPage;
    if (currentPage === targetPage) {
      if (pdf) pageInput.value = String(currentPage);
      return;
    }
    currentPage = targetPage;
    stage.scrollLeft = 0;
    updateToolbar();
    void renderPage();
  }

  function setZoom(nextIndex) {
    const clamped = Math.max(0, Math.min(zoomSteps.length - 1, nextIndex));
    if (clamped === zoomIndex) return;
    zoomIndex = clamped;
    if (zoomIndex === 0) stage.scrollLeft = 0;
    updateToolbar();
    void renderPage();
  }

  function stopLoading() {
    ++renderNumber;
    loading?.abort();
    loading = undefined;
    renderTask?.cancel();
    renderTask = undefined;
    void loadingTask?.destroy().catch(() => {});
    loadingTask = undefined;
    pdf = undefined;
    renderedWidth = 0;
  }

  async function loadSource() {
    if (!currentSource || loading || pdf || destroyed) return;

    const controller = new AbortController();
    loading = controller;
    showStatus('正在載入官方試題本…');
    try {
      const [library, data] = await Promise.all([
        loadLibrary(),
        readPDF(currentSource, controller.signal),
      ]);
      if (controller.signal.aborted) return;

      loadingTask = library.getDocument({ data, cMapUrl, isEvalSupported: false, useWasm: false });
      const loaded = await loadingTask.promise;
      if (controller.signal.aborted) return;

      pdf = loaded;
      currentPage = Math.min(currentPage, pdf.numPages);
      updateToolbar();
      void renderPage();
    } catch (error) {
      if (!controller.signal.aborted) reportError(error);
    } finally {
      if (loading === controller) loading = undefined;
    }
  }

  function setSource(value) {
    if (destroyed) return;
    if (currentSource !== value) {
      stopLoading();
      currentSource = value;
      canvas.hidden = true;
      updateToolbar();
    }
    if (!value) showStatus('');
    else if (enabled) void loadSource();
  }

  previous.addEventListener('click', () => goTo(currentPage - 1));
  next.addEventListener('click', () => goTo(currentPage + 1));
  pageInput.addEventListener('change', () => goTo(pageInput.value));
  pageInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      goTo(pageInput.value);
    }
  });
  zoomOut.addEventListener('click', () => setZoom(zoomIndex - 1));
  zoomReset.addEventListener('click', () => setZoom(0));
  zoomIn.addEventListener('click', () => setZoom(zoomIndex + 1));

  const resizeObserver = new ResizeObserver(() => {
    if (!pdf || container.clientWidth === renderedWidth) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(renderPage);
  });
  resizeObserver.observe(container);

  if (!enabled) {
    observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      enabled = true;
      observer.disconnect();
      void loadSource();
    });
    observer.observe(container);
  }
  setSource(source);

  function destroy() {
    destroyed = true;
    stopLoading();
    resizeObserver.disconnect();
    observer?.disconnect();
    cancelAnimationFrame(frame);
    container.replaceChildren();
  }

  return { goTo, setSource, destroy };
}

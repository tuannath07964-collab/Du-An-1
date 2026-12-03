(function () {
  function attachModels(localSources) {
    for (const viewer of document.querySelectorAll('model-viewer[data-model-src]')) {
      const path = viewer.dataset.modelSrc;
      viewer.src = localSources?.[path] || path;
    }
  }
  function initialize() {
    if (location.protocol === 'file:') {
      const script = document.createElement('script');
      script.src = 'assets/models/file-preview.js';
      script.onload = () => {
        attachModels(window.AnyenFileModels);
        delete window.AnyenFileModels;
      };
      script.onerror = () => attachModels(null);
      document.head.appendChild(script);
    } else {
      attachModels(null);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
})();

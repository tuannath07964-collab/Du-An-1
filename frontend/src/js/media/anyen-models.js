(function () {
  function attachModels(localSources) {
    for (const viewer of document.querySelectorAll('model-viewer[data-model-src]')) {
      const path = viewer.dataset.modelSrc;
      viewer.src = localSources ? localSources[path] : path;
    }
  }
  if (location.protocol === 'file:') {
    const script = document.createElement('script');
    script.src = 'assets/models/file-preview.js';
    script.onload = () => attachModels(window.AnyenFileModels);
    document.head.appendChild(script);
  } else {
    attachModels(null);
  }
})();

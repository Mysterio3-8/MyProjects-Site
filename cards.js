(() => {
  const catalogue = document.querySelector('main');
  if (!catalogue) return;
  const cards = [...catalogue.querySelectorAll('.card')];
  const compact = matchMedia('(max-width: 600px)');
  let previousWidth = 0, queued = false;

  function alignCards() {
    queued = false;
    previousWidth = catalogue.getBoundingClientRect().width;
    if (compact.matches) return;
    for (const [property, selector, minimum] of [
      ['--card-title', 'h3', 24],
      ['--card-copy', 'p', 0],
      ['--card-actions', '.links', 44],
    ]) {
      let height = minimum;
      for (const card of cards) {
        const element = card.querySelector(selector);
        if (element) height = Math.max(height, element.getBoundingClientRect().height);
      }
      catalogue.style.setProperty(property, `${Math.ceil(height)}px`);
    }
  }

  function schedule() {
    if (!queued) {
      queued = true;
      requestAnimationFrame(alignCards);
    }
  }

  alignCards();
  document.fonts?.ready.then(schedule);
  addEventListener('resize', schedule, { passive: true });
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      if (Math.abs(catalogue.getBoundingClientRect().width - previousWidth) > .25) schedule();
    }).observe(catalogue);
  }
})();

function showStartupError(error) {
  const boot = document.getElementById('boot-screen');
  const status = document.getElementById('boot-status');
  const details = document.getElementById('boot-error-detail');
  if (boot) boot.classList.remove('is-hidden');
  if (status) status.textContent = 'Не удалось подготовить игру';
  if (details) {
    details.hidden = false;
    details.textContent = String(error?.stack || error?.message || error || 'Неизвестная ошибка').slice(0, 3500);
  }
  console.error('Game startup failed:', error);
}

// Give the browser two paint frames to show the loading screen before building
// the large 3D scene, so slower phones do not look like the app has frozen.
function startGameModule() {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      import('./main.js').catch(showStartupError);
    });
  });
}

if (document.readyState === 'complete') {
  window.setTimeout(startGameModule, 100);
} else {
  window.addEventListener('load', () => window.setTimeout(startGameModule, 100), { once:true });
}

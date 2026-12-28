document.getElementById('wipe').addEventListener('click', () => {
  const out = document.getElementById('wiped');
  try { const mine = Object.keys(localStorage).filter(k => k.startsWith('hybrid-race.')); mine.forEach(k => localStorage.removeItem(k)); out.textContent = mine.length ? 'Done. Your game data has been erased.' : 'There was no game data on this device.'; }
  catch { out.textContent = 'Your browser is not letting this site save anything, so there is nothing to erase.'; }
});

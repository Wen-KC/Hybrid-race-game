{
  const box = document.getElementById('player'), close = document.getElementById('close'); let frame = null, from = null;
  const shut = () => { box.hidden = true; document.body.classList.remove('playing'); document.querySelectorAll('[data-play] span').forEach(s => { s.textContent = 'Continue playing'; }); from?.focus(); };
  document.querySelectorAll('[data-play]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault(); from = a; box.hidden = false; document.body.classList.add('playing');
    if (!frame) { frame = document.createElement('iframe'); frame.title = 'Hybrid race sim'; frame.allow = 'fullscreen; autoplay'; frame.allowFullscreen = true; frame.src = a.getAttribute('href'); box.append(frame); }
    frame.focus();
  }));
  close.addEventListener('click', shut);
}

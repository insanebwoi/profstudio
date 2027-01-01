/* The window that greets a visitor on the home page: make a DP or take a wallpaper.
   Once per visit, and never for someone who came through a link to one part of the page. */
(() => {
  const seen = () => { try { return sessionStorage.getItem('ps-hello'); } catch (_) { return '1'; } };
  if (location.hash || seen()) return;
  const d = document.createElement('dialog'); d.className = 'hello'; d.setAttribute('aria-labelledby', 'hello-h');
  d.innerHTML = `<button class="hello-x" type="button" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    <h2 id="hello-h" tabindex="-1" autofocus><span>Wear</span> Profcon.</h2>
    <p>Change your DP and your lock screen now.</p>
    <div class="hello-two">
      <a class="hello-dp" href="studio.html#/assets/dps"><span class="pics"><img src="img/dps/algorithm-small.jpg" alt="" width="440" height="440"><img src="img/dps/paper-valley-small.jpg" alt="" width="440" height="440"><canvas width="360" height="360" aria-hidden="true"></canvas></span><b>Make my DP</b><small>With your photo, or ready-made</small></a>
      <a class="hello-wall" href="studio.html#/assets/wallpapers"><span class="pics"><img src="img/wallpapers/sunrise-light-small.jpg" alt="" width="360" height="780"><img src="img/wallpapers/sunrise-small.jpg" alt="" width="360" height="780"></span><b>Get a wallpaper</b><small>Six for your lock screen</small></a>
    </div>
    <p class="hello-more"><a href="studio.html#/assets/posters">Posters</a><a href="studio.html#/assets/reels">Reel frames</a><a href="sticker.html">Stickers</a></p>`;
  const bye = () => d.close();
  d.querySelector('.hello-x').onclick = bye;
  d.onclick = (e) => { if (e.target === d) bye(); };                                             // a tap outside the card
  document.body.append(d);
  setTimeout(() => {
    if (document.querySelector('#dp.has, .pmake.on') || scrollY > innerHeight / 2) return;      // already busy with something
    const from = document.getElementById('dpc'), to = d.querySelector('canvas');
    if (from) to.getContext('2d').drawImage(from, 0, 0, 360, 360);                              // the ring that waits for your photo
    try { sessionStorage.setItem('ps-hello', '1'); } catch (_) { /* private mode */ }
    d.showModal();
  }, 900);
})();

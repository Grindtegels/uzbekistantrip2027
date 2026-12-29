/* hackereffect uit Rail4ward Tools: elke vijfde minuut, en zodra de tekst in beeld komt */
(() => {
  const el = document.getElementById('sig');
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const TEKENS = '01<>/\\[]{}=+*#$%&!?_-ABCDEFGHIJKLMNOPQRSTUVWXYZ', doel = el.textContent, n = doel.length, duur = 28;
  let t, uit;
  const speel = () => {
    clearInterval(t); clearTimeout(uit);
    el.classList.remove('glitch'); void el.offsetWidth; el.classList.add('hack', 'glitch');
    let stap = 0;
    t = setInterval(() => {
      const klaar = Math.floor(stap / duur * n);
      el.textContent = [...doel].map((c, i) => c === ' ' || i < klaar ? c : TEKENS[Math.random() * TEKENS.length | 0]).join('');
      if (++stap > duur) { clearInterval(t); el.textContent = doel; }
    }, 40);
    uit = setTimeout(() => el.classList.remove('hack', 'glitch'), 2200);
  };
  let vorige = new Date().getMinutes();
  setInterval(() => { const m = new Date().getMinutes(); if (m !== vorige) { vorige = m; if (m % 5 === 0) speel(); } }, 1000);
  new IntersectionObserver((e) => { if (e[e.length - 1].isIntersecting) speel(); }).observe(el);
})();

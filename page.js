// Small page touches. Independent of the 3D scene; the page is complete without them.
const nav = document.querySelector('.site-nav nav');
const links = [...nav.querySelectorAll('a')];

// Highlight the section being read.
const current = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    const link = links.find(a => a.hash === `#${target.id}`);
    if (!isIntersecting) { link.removeAttribute('aria-current'); continue; }
    link.setAttribute('aria-current', 'true');
    nav.scrollTo({ left: link.offsetLeft - nav.offsetLeft - nav.clientWidth / 2 + link.offsetWidth / 2, behavior: 'smooth' });
  }
}, { rootMargin: '-40% 0px -59%' });
document.querySelectorAll('.block').forEach(s => current.observe(s));

// Ease items in the first time they scroll into view.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const reveal = new IntersectionObserver(entries => {
    let order = 0;
    for (const { target, isIntersecting, boundingClientRect } of entries) {
      if (!isIntersecting && boundingClientRect.top > 0) { target.classList.add('wait'); continue; }
      reveal.unobserve(target);
      if (!target.classList.contains('wait')) continue;
      target.style.transitionDelay = `${Math.min(order++, 4) * 60}ms`;
      target.classList.add('in');
      target.classList.remove('wait');
    }
  });
  document.querySelectorAll('.block h2, .entry, .project, .papers li, .skills > div')
    .forEach(el => reveal.observe(el));
  // Keyboard focus must never land on something invisible.
  document.addEventListener('focusin', e => e.target.closest('.wait')?.classList.remove('wait'));
}

document.querySelectorAll('.project').forEach(el => el.addEventListener('pointermove', e => {
  const box = el.getBoundingClientRect();
  el.style.setProperty('--x', `${e.clientX - box.left + 20}px`);
  el.style.setProperty('--y', `${e.clientY - box.top + 16}px`);
}));

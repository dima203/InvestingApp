/** Лагги-подсветка: рисует градиент под курсором без движения карточки. */
export function cursorGlow(node: HTMLElement) {
  if (typeof window === 'undefined') return {};
  if (!window.matchMedia('(pointer: fine)').matches) return {};

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let targetX = 0;
  let targetY = 0;
  let currentX = 0;
  let currentY = 0;
  let raf = 0;
  let last = 0;

  function frame(now: number) {
    if (!last) last = now;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const k = reduce.matches ? 1 : 1 - Math.exp(-dt * 14);
    currentX += (targetX - currentX) * k;
    currentY += (targetY - currentY) * k;
    node.style.setProperty('--gx', `${currentX}px`);
    node.style.setProperty('--gy', `${currentY}px`);

    if (Math.abs(targetX - currentX) > 0.4 || Math.abs(targetY - currentY) > 0.4) {
      raf = requestAnimationFrame(frame);
    } else {
      raf = 0;
      last = 0;
    }
  }

  function move(event: PointerEvent) {
    const rect = node.getBoundingClientRect();
    targetX = event.clientX - rect.left;
    targetY = event.clientY - rect.top;
    if (!currentX && !currentY) {
      currentX = targetX;
      currentY = targetY;
    }
    node.style.setProperty('--glow', '1');
    if (!raf) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  }

  function leave() {
    node.style.setProperty('--glow', '0');
  }

  node.addEventListener('pointermove', move);
  node.addEventListener('pointerleave', leave);

  return {
    destroy() {
      node.removeEventListener('pointermove', move);
      node.removeEventListener('pointerleave', leave);
      if (raf) cancelAnimationFrame(raf);
    }
  };
}

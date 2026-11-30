/** Мягкая волна от точки нажатия внутри кнопки. */
export function ripple(node: HTMLElement) {
  function down(event: PointerEvent) {
    const rect = node.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 1.8;
    const wave = document.createElement('span');
    wave.className = 'press-ripple';
    wave.style.width = `${size}px`;
    wave.style.height = `${size}px`;
    wave.style.left = `${event.clientX - rect.left - size / 2}px`;
    wave.style.top = `${event.clientY - rect.top - size / 2}px`;
    node.appendChild(wave);
    wave.addEventListener('animationend', () => wave.remove(), { once: true });
  }

  node.addEventListener('pointerdown', down);

  return {
    destroy() {
      node.removeEventListener('pointerdown', down);
    }
  };
}

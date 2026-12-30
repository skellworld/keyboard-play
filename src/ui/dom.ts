/** 작은 DOM 도우미. 글자는 항상 textContent로 넣어 HTML로 해석되지 않게 한다. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) {
    element.textContent = text;
  }
  return element;
}

/** 꾸미는 사진 (옆에 같은 뜻의 글자가 있을 때). 못 불러오면 깨진 그림을 남기지 않고 사라진다. */
export function photo(className: string, url: string, onMissing?: () => void): HTMLImageElement {
  const image = el('img', className);
  image.alt = '';
  // 마우스로 카드를 밀 때 사진이 끌려 나오지 않게
  image.draggable = false;
  image.addEventListener('error', () => {
    image.remove();
    onMissing?.();
  });
  image.src = url;
  return image;
}

export function button(className: string, text: string, onClick: () => void): HTMLButtonElement {
  const element = el('button', className, text);
  element.type = 'button';
  element.addEventListener('click', onClick);
  return element;
}

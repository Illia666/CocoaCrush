const prices = { 3: 120, 6: 240, 9: 360 };
const storageKey = 'cocoa-crush-cart';
const productForms = Array.from(document.querySelectorAll('[data-product]'));
const products = new Map(productForms.map((form) => [
  form.dataset.product,
  Array.from(form.closest('article').querySelectorAll('img'), (image) => image.getAttribute('src')),
]));
const cart = document.querySelector('#cart');
const cartItems = document.querySelector('#cart-items');
const cartTotal = document.querySelector('#cart-total');
const cartNotice = document.querySelector('#cart-notice');
const checkout = document.querySelector('#checkout');
const customer = document.querySelector('#customer');
const customerPhone = document.querySelector('#customer-phone');
const giftWrap = document.querySelector('#gift-wrap');
const giftMessage = document.querySelector('#gift-message');
const giftNote = document.querySelector('#gift-note');
const mixForm = document.querySelector('[data-product="Мікс"]');
const mixSticks = document.querySelector('#mix-sticks');
const mixHearts = document.querySelector('#mix-hearts');
const mixButtons = Array.from(mixForm.querySelectorAll('[data-mix-step]'));
const order = document.querySelector('#order');
const orderText = document.querySelector('#order-text');
const orderSms = document.querySelector('#order-sms');
const orderStatus = document.querySelector('#order-status');
const formatPrice = new Intl.NumberFormat('uk-UA', {
  style: 'currency',
  currency: 'UAH',
  maximumFractionDigits: 0,
}).format;

function readCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved)) {
      return saved.filter((item) => item && products.has(item.product)
        && Object.hasOwn(prices, item.size) && Number.isSafeInteger(item.count)
        && item.count > 0);
    }
  } catch {
    // An unavailable browser store still permits a cart for the current page.
  }
  return [];
}

const items = readCart();
let noticeTimer;

function getTotal() {
  return items.reduce((sum, item) => sum + prices[item.size] * item.count, 0);
}

function renderCart() {
  document.querySelector('#cart-count').textContent = items.reduce((sum, item) => sum + item.count, 0);
  document.querySelector('#cart-empty').hidden = items.length > 0;
  document.querySelector('#cart-content').hidden = items.length === 0;
  cartTotal.textContent = formatPrice(getTotal());
  cartItems.replaceChildren();

  items.forEach((item, index) => {
    const row = document.createElement('li');
    const thumbnail = document.createElement('div');
    thumbnail.className = 'cart-thumb';
    for (const source of products.get(item.product)) {
      const image = document.createElement('img');
      image.src = source;
      image.alt = '';
      thumbnail.append(image);
    }
    const details = document.createElement('div');
    details.className = 'cart-item-details';
    const title = document.createElement('strong');
    title.textContent = item.product;
    const size = document.createElement('span');
    size.textContent = Number.isInteger(item.sticks)
      ? `Палички: ${item.sticks} · Сердечка: ${item.size - item.sticks}`
      : `${item.size} шт. у наборі`;
    const price = document.createElement('span');
    price.className = 'cart-item-price';
    price.textContent = formatPrice(prices[item.size] * item.count);
    const controls = document.createElement('div');
    controls.className = 'cart-controls';
    const count = document.createElement('span');
    count.textContent = `${item.count} наб.`;

    for (const change of [-1, 1]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = change === -1 ? '−' : '+';
      const action = change === -1 && item.count === 1 ? 'Видалити' : change === -1 ? 'Зменшити кількість' : 'Збільшити кількість';
      button.setAttribute('aria-label', `${action}: ${item.product} · ${item.size} шт.`);
      button.addEventListener('click', () => {
        item.count += change;
        if (item.count === 0) items.splice(index, 1);
        updateCart();
        const nextRow = cartItems.children[Math.min(index, items.length - 1)];
        const nextControl = nextRow?.querySelectorAll('button')[change === -1 ? 0 : 1];
        (nextControl ?? cart.querySelector('.close')).focus();
      });
      controls.append(button);
    }

    controls.insertBefore(count, controls.lastChild);
    details.append(title, size);
    row.append(thumbnail, details, price, controls);
    cartItems.append(row);
  });
}

function updateCart() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(items));
  } catch {
    // Keep the in-memory cart usable when persistence is disabled.
  }
  order.hidden = true;
  orderStatus.textContent = '';
  renderCart();
}

function openCart() {
  cartNotice.hidden = true;
  clearTimeout(noticeTimer);
  cart.showModal();
}

document.querySelector('#open-cart').addEventListener('click', openCart);
document.querySelector('#view-cart').addEventListener('click', openCart);
document.querySelector('#browse-sets').addEventListener('click', () => cart.close());

function updateMix(change = 0) {
  const total = Number(new FormData(mixForm).get('quantity'));
  const sticks = Math.max(1, Math.min(Number(mixSticks.value) + change, total - 1));
  mixSticks.value = String(sticks);
  mixHearts.value = String(total - sticks);
  for (const button of mixButtons) {
    const next = sticks + Number(button.dataset.mixStep);
    button.setAttribute('aria-disabled', String(next < 1 || next >= total));
  }
}

for (const button of mixButtons) {
  button.addEventListener('click', () => {
    if (button.getAttribute('aria-disabled') === 'false') updateMix(Number(button.dataset.mixStep));
  });
}
mixForm.addEventListener('change', () => updateMix());
updateMix();

giftWrap.addEventListener('change', () => {
  giftMessage.hidden = !giftWrap.checked;
  order.hidden = true;
});
giftNote.addEventListener('input', () => { order.hidden = true; });

productForms.forEach((form) => {
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const product = form.dataset.product;
    const size = new FormData(form).get('quantity');
    if (!Object.hasOwn(prices, size)) return;

    const sticks = form === mixForm ? Number(mixSticks.value) : undefined;
    const existing = items.find((item) => item.product === product && item.size === size && item.sticks === sticks);
    if (existing) existing.count += 1;
    else items.push({ product, size, count: 1, sticks });

    updateCart();
    cartNotice.hidden = false;
    document.querySelector('#cart-status').textContent = `У кошику: ${product.toLowerCase()}, ${size} шт.`;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { cartNotice.hidden = true; }, 7000);
  });
});

for (const field of [customer, customerPhone]) {
  field.addEventListener('input', () => {
    field.setCustomValidity('');
    order.hidden = true;
  });
}

checkout.addEventListener('submit', (event) => {
  event.preventDefault();
  if (items.length === 0) return;
  const name = customer.value.trim();
  if (!name) {
    customer.setCustomValidity('Вкажіть ваше ім’я.');
    customer.reportValidity();
    return;
  }

  const phone = customerPhone.value.trim();
  const digits = phone.replace(/\D/g, '');
  if (!/^\+?[0-9 ().-]+$/.test(phone) || digits.length < 9 || digits.length > 15) {
    customerPhone.setCustomValidity('Вкажіть дійсний номер телефону, наприклад +380 67 123 45 67.');
    customerPhone.reportValidity();
    return;
  }

  const lines = items.map(({ product, size, count, sticks }) => {
    const mix = Number.isInteger(sticks) ? ` (палички: ${sticks}, сердечка: ${size - sticks})` : '';
    return `• ${product}, ${size} шт.${mix} × ${count} — ${formatPrice(prices[size] * count)}`;
  });
  const gift = giftWrap.checked ? ['Подарункове пакування: так'] : [];
  if (giftWrap.checked && giftNote.value.trim()) gift.push(`Привітання: ${giftNote.value.trim()}`);
  orderText.value = [
    'Вітаю! Хочу замовити в Cocoa Crush.',
    `Ім’я: ${name}`,
    `Телефон: ${phone}`,
    ...lines,
    ...gift,
    `Сума за набори: ${formatPrice(getTotal())}`,
  ].join('\n');

  const appleMobile = /iP(?:hone|ad|od)/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const separator = appleMobile ? '&' : '?';
  const recipient = orderSms.getAttribute('href').split(/[?&]/)[0];
  orderSms.setAttribute('href', `${recipient}${separator}body=${encodeURIComponent(orderText.value)}`);
  orderStatus.textContent = '';
  order.hidden = false;
  document.querySelector('#order-title').focus();
});

document.querySelector('#copy-order').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(orderText.value);
    orderStatus.textContent = 'Замовлення скопійовано.';
  } catch {
    orderText.focus();
    orderText.select();
    orderStatus.textContent = 'Текст виділено. Скопіюйте його вручну.';
  }
});

renderCart();

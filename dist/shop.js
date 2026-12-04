// ВАЖЛИВО: вставте сюди адресу розгорнутого Apps Script (закінчується на /exec).
const ORDER_URL = 'https://script.google.com/macros/s/AKfycbwutzo4ALNvIQqPzxJRkhXZeqh7jVRthuFrOeL9moVpPeLAPDiWn6rPR1lMwkh45OSJ3w/exec';

// Новорічний блок і банер показуються автоматично з 20 листопада по 10 січня.
// deadline (необов’язково): 'РРРР-ММ-ДД' — до цієї дати приймаєте новорічні замовлення.
const NEW_YEAR = { from: '11-20', until: '01-10', deadline: '' };
// Відгуки: додайте реальні, і розділ «Відгуки» з’явиться сам. Приклад: { name: 'Марія', text: 'Дуже смачно!', product: 'Сердечка' }
const REVIEWS = [];

const prices = { 1: 40, 3: 120, 6: 240, 9: 360 };
const storageKey = 'cocoa-crush-cart';
const productForms = Array.from(document.querySelectorAll('[data-product]'));
const products = new Map(productForms.map((form) => [
  form.dataset.product,
  Array.from(form.closest('article').querySelectorAll('img'), (image) => image.dataset.thumb || image.getAttribute('src')),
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
const mixForms = Array.from(document.querySelectorAll('[data-mix]'));
const deliveryNp = document.querySelector('#np-fields');
const city = document.querySelector('#city');
const branch = document.querySelector('#branch');
const comment = document.querySelector('#comment');
const orderStatus = document.querySelector('#order-status');
const submitOrder = checkout.querySelector('button[type="submit"]');
let onlineOrder;
let submitting = false;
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
        if (submitting) return;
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

function updateMix(form, change = 0) {
  const sticksOut = form.querySelector('.mix-sticks');
  const heartsOut = form.querySelector('.mix-hearts');
  const total = Number(new FormData(form).get('quantity'));
  const sticks = Math.max(1, Math.min(Number(sticksOut.value) + change, total - 1));
  sticksOut.value = String(sticks);
  heartsOut.value = String(total - sticks);
  for (const button of form.querySelectorAll('[data-mix-step]')) {
    const next = sticks + Number(button.dataset.mixStep);
    button.setAttribute('aria-disabled', String(next < 1 || next >= total));
  }
}

for (const form of mixForms) {
  for (const button of form.querySelectorAll('[data-mix-step]')) {
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-disabled') === 'false') updateMix(form, Number(button.dataset.mixStep));
    });
  }
  form.addEventListener('change', () => updateMix(form));
  updateMix(form);
}

function syncDelivery() {
  const np = checkout.elements.delivery.value === 'np';
  deliveryNp.hidden = !np;
  city.required = np;
  branch.required = np;
}
for (const radio of checkout.elements.delivery) radio.addEventListener('change', syncDelivery);
syncDelivery();

giftWrap.addEventListener('change', () => {
  giftMessage.hidden = !giftWrap.checked;
});
giftNote.addEventListener('input', () => { orderStatus.textContent = ''; });

productForms.forEach((form) => {
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (submitting) return;
    const product = form.dataset.product;
    const size = new FormData(form).get('quantity');
    if (!Object.hasOwn(prices, size)) return;

    const sticks = form.hasAttribute('data-mix') ? Number(form.querySelector('.mix-sticks').value) : undefined;
    const existing = items.find((item) => item.product === product && item.size === size && item.sticks === sticks);
    if (existing) existing.count += 1;
    else items.push({ product, size, count: 1, sticks });

    if (product === 'Новорічний набір') {
      giftWrap.checked = true;
      giftMessage.hidden = false;
    }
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
    });
}

checkout.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submitting || items.length === 0) return;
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

  const np = checkout.elements.delivery.value === 'np';
  const payload = {
    name, phone, items,
    gift: giftWrap.checked,
    note: giftWrap.checked ? giftNote.value.trim() : '',
    delivery: np ? 'np' : 'call',
    city: np ? city.value.trim() : '',
    branch: np ? branch.value.trim() : '',
    comment: comment.value.trim(),
  };
  const snapshot = JSON.stringify(payload);
  if (onlineOrder?.snapshot !== snapshot) onlineOrder = { snapshot, id: crypto.randomUUID() };
  const id = onlineOrder.id;

  if (!ORDER_URL.startsWith('https://script.google.com/') || !ORDER_URL.endsWith('/exec')) {
    console.error('ORDER_URL не налаштовано: вставте адресу Apps Script (/exec) у dist/shop.js');
    orderStatus.textContent = 'Замовлення тимчасово недоступне. Зателефонуйте нам, будь ласка.';
    return;
  }

  submitting = true;
  submitOrder.disabled = true;
  checkout.setAttribute('aria-busy', 'true');
  orderStatus.textContent = 'Надсилаємо замовлення…';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    // text/plain — «простий» запит без CORS-preflight, який Apps Script не підтримує
    const response = await fetch(ORDER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...payload, id }),
      redirect: 'follow',
      signal: controller.signal,
    });
    const text = await response.text();
    let result;
    try { result = JSON.parse(text); } catch { throw new Error('Неочікувана відповідь: ' + text.slice(0, 200)); }
    if (!result.ok || result.id !== id) throw new Error('Сервер відхилив замовлення: ' + (result.error || 'невідомо'));
    items.length = 0;
    checkout.reset();
    syncDelivery();
    giftMessage.hidden = true;
    onlineOrder = undefined;
    updateCart();
    orderStatus.textContent = 'Замовлення отримано! Ми зв’яжемося з вами для підтвердження.';
  } catch (error) {
    console.error('Помилка оформлення замовлення:', error);
    orderStatus.textContent = 'Не вдалося підтвердити замовлення. Спробуйте ще раз.';
  } finally {
    clearTimeout(timer);
    submitting = false;
    submitOrder.disabled = false;
    checkout.removeAttribute('aria-busy');
  }
});

renderCart();

// Новорічний сезон: банер і картка набору
function setupSeason() {
  const now = new Date();
  const [fm, fd] = NEW_YEAR.from.split('-').map(Number);
  const [um, ud] = NEW_YEAR.until.split('-').map(Number);
  const md = (now.getMonth() + 1) * 100 + now.getDate();
  let on = md >= fm * 100 + fd || md <= um * 100 + ud;
  let note = '';
  if (NEW_YEAR.deadline) {
    const end = new Date(`${NEW_YEAR.deadline}T23:59:59`);
    if (!Number.isNaN(end.getTime())) {
      if (now > end) on = false;
      else note = ` Приймаємо замовлення до ${end.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' })}.`;
    }
  }
  if (new URLSearchParams(location.search).has('ny')) on = true; // перегляд поза сезоном: ?ny=1
  document.querySelector('#new-year').hidden = !on;
  const banner = document.querySelector('#season');
  banner.hidden = !on;
  if (on && note) banner.querySelector('span').textContent += note;
}

function renderReviews() {
  if (!REVIEWS.length) return;
  const list = document.querySelector('#review-list');
  for (const review of REVIEWS) {
    const figure = document.createElement('figure');
    const quote = document.createElement('blockquote');
    const caption = document.createElement('figcaption');
    quote.textContent = review.text;
    caption.textContent = review.product ? `${review.name}, ${review.product.toLowerCase()}` : review.name;
    figure.append(quote, caption);
    list.append(figure);
  }
  document.querySelector('#reviews').hidden = false;
}

// Кнопка «Написати нам»
const contactToggle = document.querySelector('#contact-toggle');
const contactMenu = document.querySelector('#contact-menu');
function setContact(open) {
  contactMenu.hidden = !open;
  contactToggle.setAttribute('aria-expanded', String(open));
}
contactToggle.addEventListener('click', () => setContact(contactMenu.hidden));
document.addEventListener('click', (event) => { if (!event.target.closest('#contact')) setContact(false); });
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !contactMenu.hidden) { setContact(false); contactToggle.focus(); }
});

setupSeason();
renderReviews();

/**
 * Cocoa Crush — приймання замовлень у Google Таблицю.
 * Розгортання: Веб-застосунок, виконувати від свого імені, доступ — для всіх.
 */
const SHEET_ID = '1h27-iWiHu_EeHlqXum1HEBAKVIQRoBNdsk17KXyXShc';
const SHEET_NAME = 'Замовлення';
const HEADERS = ['№ замовлення', 'Дата', 'Статус', 'Ім’я', 'Телефон',
  'Набори та склад міксу', 'Сума, грн', 'Подарункове пакування', 'Привітання', 'Примітка', 'Telegram'];
const PRICES = { 1: 40, 3: 120, 6: 240, 9: 360 };
const PRODUCTS = ['Палички', 'Сердечка', 'Мікс'];

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// Перевірка в браузері: відкрийте адресу /exec — має з'явитися {"ok":true,...}
function doGet() {
  return json_({ ok: true, service: 'Cocoa Crush orders' });
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const problem = validate_(data);
    if (problem) return json_({ ok: false, error: 'invalid: ' + problem });

    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      const sheet = getSheet_();
      const last = sheet.getLastRow();
      if (last > 1) {
        const ids = sheet.getRange(2, 1, last - 1, 1).getValues().flat();
        if (ids.indexOf(data.id) !== -1) return json_({ ok: true, id: data.id }); // повторна спроба
      }

      let total = 0;
      const lines = data.items.map(function (item) {
        const size = Number(item.size);
        const subtotal = PRICES[size] * item.count;
        total += subtotal;
        const mix = (item.product === 'Мікс' && item.sticks != null)
          ? ' (палички: ' + item.sticks + ', сердечка: ' + (size - item.sticks) + ')' : '';
        return item.product + ', ' + size + ' шт.' + mix + ' × ' + item.count + ' — ' + subtotal + ' грн';
      });

      const row = Math.max(sheet.getLastRow(), 1) + 1;
      const range = sheet.getRange(row, 1, 1, HEADERS.length);
      // текстовий формат, щоб телефон 0669… не втрачав нуль, а дата не перетворювалась
      range.setNumberFormats([['@', '@', '@', '@', '@', '@', '0', '@', '@', '@', '@']]);
      range.setValues([[
        data.id,
        Utilities.formatDate(new Date(), 'Europe/Kyiv', 'dd.MM.yyyy HH:mm:ss'),
        'Нове',
        data.name.trim(),
        data.phone.trim(),
        lines.join('\n'),
        total,
        data.gift ? 'Так' : 'Ні',
        data.gift ? data.note.trim() : '',
        '', 'Очікує'
      ]]);
      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }
    return json_({ ok: true, id: data.id });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

function getSheet_() {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(SHEET_NAME);
  if (sheet.getLastRow() === 0) sheet.appendRow(HEADERS);
  if (sheet.getRange(1, 11).isBlank()) sheet.getRange(1, 11).setValue('Telegram');
  if (sheet.getRange(1, 11).getValue() !== 'Telegram') throw new Error('Перевірте стовпець K');
  return sheet;
}

function validate_(d) {
  if (!d || typeof d.id !== 'string' ||
      !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(d.id)) return 'id';
  if (typeof d.name !== 'string' || !d.name.trim() || d.name.length > 50) return 'name';
  if (typeof d.phone !== 'string' || d.phone.length > 30 || !/^\+?[0-9 ().-]+$/.test(d.phone) ||
      !/^\d{9,15}$/.test(d.phone.replace(/\D/g, ''))) return 'phone';
  if (typeof d.gift !== 'boolean' || typeof d.note !== 'string' || d.note.length > 160) return 'gift';
  if (!Array.isArray(d.items) || d.items.length < 1 || d.items.length > 60) return 'items';
  for (let i = 0; i < d.items.length; i++) {
    const it = d.items[i];
    if (!it || PRODUCTS.indexOf(it.product) === -1 ||
        !Object.prototype.hasOwnProperty.call(PRICES, it.size) ||
        !Number.isInteger(it.count) || it.count < 1 || it.count > 500) return 'item ' + i;
    if (it.product === 'Мікс' && (Number(it.size) === 1 || it.sticks == null)) return 'mix ' + i;
    if (it.product === 'Мікс' &&
        (!Number.isInteger(it.sticks) || it.sticks < 1 || it.sticks >= Number(it.size))) return 'mix ' + i;
  }
  return null;
}

// Запустіть вручну один раз (▶ Виконати): надасть доступ до таблиці й додасть тестовий рядок.
function testOrder() {
  const out = doPost({ postData: { contents: JSON.stringify({
    id: Utilities.getUuid(), name: 'ТЕСТ', phone: '0669782577', gift: false, note: '',
    items: [{ product: 'Палички', size: '3', count: 1 }]
  }) } });
  Logger.log(out.getContent());
}


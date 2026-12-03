// Запускається часовим тригером від імені власника магазину.
function sendPendingNotifications() {
  const properties = PropertiesService.getScriptProperties();
  const token = properties.getProperty('TELEGRAM_BOT_TOKEN');
  const chat = properties.getProperty('TELEGRAM_CHAT_ID');
  if (!token || !chat) throw new Error('Заповніть властивості Telegram.');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const sheet = getSheet_();
    const last = sheet.getLastRow();
    if (last < 2) return;
    const statuses = sheet.getRange(2, 11, last - 1).getDisplayValues();
    const index = statuses.findIndex(row => row[0] === 'Очікує');
    if (index < 0) return;
    const row = index + 2;
    const [id, date, , name, phone, items, total, gift, note] =
      sheet.getRange(row, 1, 1, 9).getDisplayValues()[0];
    const message = [
      '🍫 Нове замовлення CocoaCrush', '№ ' + id, date, name + ' · ' + phone,
      'Сума: ' + total + ' грн', 'Подарункове пакування: ' + gift,
      note, '', items
    ].filter(Boolean).join('\n');
    let response;
    try {
      response = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        payload: JSON.stringify({chat_id: chat, text: message.length > 4000
          ? message.slice(0, 3950) + '\nПовний склад — у таблиці.' : message})
      });
    } catch (_) {
      throw new Error('Telegram недоступний. Замовлення в черзі.');
    }
    if (response.getResponseCode() !== 200 || !JSON.parse(response.getContentText()).ok)
      throw new Error('Telegram не підтвердив доставку. Перевірте налаштування бота.');
    sheet.getRange(row, 11).setValue('Надіслано');
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

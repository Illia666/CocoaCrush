# Cocoa Crush

Односторінкова вітрина. Працює на GitHub Pages (статичний хостинг), замовлення записуються в Google Таблицю через Apps Script.

- `dist/` — сайт (index.html, style.css, shop.js, images).
- `apps-script/Code.gs` — код для Google Apps Script (приймає замовлення й пише в таблицю).
- `index.html` у корені — перенаправлення на `dist/index.html`.

## Налаштування (один раз)

1. Таблиця → Розширення → Apps Script → вставити `apps-script/Code.gs`. У `appsscript.json` додати `"oauthScopes": ["https://www.googleapis.com/auth/spreadsheets"]`.
2. Вибрати функцію `testOrder` → ▶ Виконати → дати доступ. У таблиці з’явиться тестовий рядок.
3. Розгорнути → Нове розгортання → Веб-застосунок: виконувати від свого імені, доступ — «Усі». Скопіювати URL (`…/exec`).
4. У `dist/shop.js` першим рядком замінити `ВСТАВТЕ_URL_APPS_SCRIPT` на цей URL.
5. Завантажити зміни на GitHub (commit), відкрити сайт через Ctrl+F5.

Після будь-яких змін у `Code.gs` — Розгорнути → Керувати розгортаннями → Редагувати → Нова версія.

# Довідник публічного API

Цей довідник описує іменовані експорти з [index.js](../index.js) поточної версії пакета `aprog`. Імпортуйте їх через `import { state, div } from "aprog"`. Реалізації за посиланнями є остаточним джерелом поведінки.

## Середовище

Пакет є ES-модулем і переважно призначений для браузера. Йому потрібні DOM (`window`, `document`, `HTMLElement`, `Node`), а окремим функціям — `fetch`, `Headers`, History API, Web Storage, IndexedDB, Clipboard API та інші браузерні можливості. Зокрема, імпорт кореневого модуля виконує [src/html.js](../src/html.js), який за наявності `HTMLElement` додає методи до прототипів. Для функцій, що використовують DOM, у Node потрібне відповідне браузерне оточення. У маніфесті немає заявленого діапазону версій Node чи браузерів. Пакет залежить від `crypto-js`. [package.json](../package.json) також визначає скрипт `postinstall`.

## Запити та завантаження

### `connect({ url, method, body, headers, errorText, result, loading })`

Асинхронний [JSON-запит](../src/connect.js): `method` за замовчуванням `GET`, `loading` — `true`, `errorText` — ключ `error_request`. Адреса `url` розв'язується від поточної сторінки. Тіло серіалізується через `JSON.stringify`, встановлюються JSON-заголовки, а передані `headers` їх перевизначають. Для того самого origin додається `X-CSRF-TOKEN` із відповідного meta-тега, якщо він існує. Сервер має повернути JSON з істинним полем `success` і успішний HTTP-статус.

Повертає `Promise`: на успіх — `result`, якщо він не `null`/`undefined`, інакше розібраний JSON. На помилку запиту, статусу чи розбору — `false` і показує toast. Тому перевіряйте `=== false`, враховуючи, що явно переданий `result: false` теж повернеться як `false`. Налаштований лоадер звільняється у `finally`. `loading: false` вимикає його.

### `loader.add(options)` і `loader.remove()`

[Лоадер](../src/loader.js) без `target` показує повноекранний індикатор. `target` приймає елемент або CSS-селектор. `replaceContent: true` замінює вміст цілі, `color` задає колір. `add` повертає ідемпотентну функцію звільнення. Виклики для однієї цілі підраховуються. `remove()` звільняє найстаріший активний запит, тому для паралельних операцій краще зберігати власну функцію:

```js
import { loader } from "aprog";

const завершити = loader.add({ target: "#результат" });
try {
  // Виконайте локальну операцію.
} finally {
  завершити();
}
```

`initAprog({ loader, langLoader })` змінює спільну конфігурацію. `getAprogConfig()` повертає її об'єкт. Власний лоадер для `connect` має методи `add()` і `remove()`. [Код конфігурації](../src/config.js).

## Маршрутизація

`await router({ routes, main, message = "", props = {} })` отримує масив `{ path, component }` та DOM-контейнер `main`. Компонент може бути асинхронним і має повернути DOM-вузол. Роутер очищає контейнер, зіставляє `location.pathname` із першим шаблоном, декодує `{параметри}` і викликає компонент із `message`, `props`, станом історії та параметрами шляху. Пізніші значення мають пріоритет. Якщо `title` є в даних маршруту, він установлюється як заголовок документа. За відсутності збігу використовується вбудована сторінка Not Found. Роутер додає слухач `popstate` і встановлює `window.renderRoute`. Повторна ініціалізація додає ще один слухач. [Реалізація](../src/router.js).

`navigateTo(path, props = {})` додає запис до історії без рендеру. `await navi(path, props = {})` додає запис і запускає рендер. Спочатку слід ініціалізувати `router`. Обидві функції прокручують сторінку догори при зміні шляху чи запиту. `props` зберігаються в history state.

```js
import { router, navi, div } from "aprog";

await router({
  main: document.querySelector("#app"),
  routes: [{ path: "/notes/{id}", component: ({ id }) => div({ text: `Нотатка ${id}` }) }],
});
await navi("/notes/1", { title: "Нотатка" });
```

## Стан і дані

`state(value)` створює `StateWrapper`: `обгортка.val` читає поточне значення, `set(value)` або `set(previous => next)` його замінює, `merge(patch)` поверхнево об'єднує об'єкт. Властивості об'єкта доступні через proxy. Підписок і автоматичного рендеру немає. `new StateWrapper(value)` доступний окремо. `apState(value)` повертає пару `[get, set]`, теж без реактивного рендеру. [StateWrapper](../src/classes/StateWrapper.js), [apState](../src/general.js).

```js
import { state, wrap } from "aprog";
const лічильник = state(0);
лічильник.set(попереднє => попереднє + 1);
const назва = wrap({ note: { title: "Приклад" } }).pathValue("note.title", "Без назви");
```

`wrap(value)` або `new SmartWrapper(value)` підтримує ланцюжки `get(key, default)`, `path("a.b", default)`, `only(keys)`, `set(key, value)`, `map(fn)`. Вони повертають нову обгортку. `getValue` і `pathValue` повертають значення, `has` перевіряє ключ. Гетери `val`, `isNull`, `toArray`, `toObject`, `toString` повертають результат. [SmartWrapper](../src/classes/SmartWrapper.js).

`json(value)` розбирає рядок як JSON, серіалізує об'єкт і повертає інші значення без змін. Некоректний JSON спричиняє виняток. `callback(fn, ...args)` створює функцію, яка передає спочатку зафіксовані, потім нові аргументи. `apFetch(url, params)` очікує JSON і повертає `Promise<[getData, getError, getLoading]>` — саме функції читання стану. Помилка зберігається як повідомлення. [Допоміжні функції](../src/helper.js), [apFetch](../src/general.js).

## Сховища та файли

- `storage` і `session` мають `get(key, default = null)`, `set(key, data)`, `check(key)`, `delete(key)`. Дані проходять через JSON. Некоректний JSON у `get` дає попередження і значення за замовчуванням. Це відповідно `localStorage` і `sessionStorage` браузера.
- `cookie` має `get(name, default = null)`, `getAll()`, `set(name, value, days = 7)` та `delete(name)`. Значення кодуються. Встановлюється `path=/`. `days = 0` створює сесійне cookie.
- `cacheKey(name, create = true)` читає cookie з ключем або створює GUID і записує його на 30 днів. З `false` може повернути `null`. `downloadFile(content, filename = "file.txt")` створює Blob і запускає завантаження. [Реалізація](../src/storage.js).
- `setSecretKey(key)`, `saveItem(id, data)` і `loadItem(id)` працюють із AES та IndexedDB. `loadItem` повертає Promise даних або `null`. `saveItem` повертає `tx.complete`, який не є стандартним Promise транзакції IndexedDB, тому його завершення не підтверджує запис. Ключ і дані доступні клієнту. Вбудований типовий ключ не забезпечує секретності. Не використовуйте це як сховище паролів чи токенів. [Реалізація](../src/secretStorage.js).
- `encrypt(str)` і `decrypt(str)` виконують просте оборотне зміщення символів, і не захищають секрети. [Реалізація](../src/shifrator.js).

## DOM і конструктори

Пакет експортує іменовані фабрики для всіх 113 стандартних HTML-тегів з [індексу HTML Standard](https://html.spec.whatwg.org/multipage/indices.html#elements-3), зокрема `article()`, `details()`, `dialog()`, `figure()`, `nav()`, `picture()`, `progress()` і `summary()`. Фабрика приймає ті самі атрибути, що й `element(tag, attributes)`, і повертає новий DOM-елемент. Для тега `<var>` використовуйте `varElement()` або імпорт `import { var as variable } from "aprog"`. Для `<dd>` імпортуйте `ddElement()`. Експорт `dd()` залишається засобом налагодження. Сучасні теги на кшталт `selectedcontent` потребують підтримки браузера.

`element(tag = "div", attributes = {})` залишається універсальною фабрикою, зокрема для власних вебкомпонентів і назв тегів, відомих лише під час виконання. SVG і MathML мають власні простори імен. Для них використовуйте `document.createElementNS()`.

Атрибути підтримують `text` / `textContent`, `html` / `innerHTML`, `children`, `className`, `style`, `dataset` і обробники подій на кшталт `onClick`. Для більшості елементів `value` додається як вміст, а для `input`, `textarea`, `select` і `option` задає значення поля. Для інших елементів, де потрібна нативна властивість `value`, встановлюйте її на створеному DOM-вузлі. Масиви дітей розгортаються, вузли додаються безпосередньо. [Реалізація](../src/elements.js).

**Рядки в `children`, `value`, `html` та `innerHTML` інтерпретуються як HTML.** Для недовіреного тексту використовуйте `text` або створений вузол із `textContent`. Також не передавайте недовірений HTML до toast, модальних вікон чи `parseCustomMarkup`.

`ButtonConstructor`, `InputConstructor`, `SelectConstructor` — об'єкти-фабрики: викличте `.constructor()`, потім `.element(options)`. Результат і `.target` — створений вузол. Кнопка має `.disabled` і `.isDisabled` для CSS-класу. Нативний `disabled` встановлюйте на DOM-вузлі окремо. Поле має `.val`, `.type`, `.clear()`. У `InputConstructor` початковий `value` додається лише якщо воно істинне при приведенні до `Boolean`. Для select використовуйте явні DOM-вузли option: параметри `option`/`options` передаються фабриці як властивості, а не гарантовано перетворюються на список. [Button](../src/constructs/ButtonConstructor.js), [Input](../src/constructs/InputConstructor.js), [Select](../src/constructs/SelectConstructor.js).

`options(object, selected, disabled)` перетворює об'єкт або масив на описи `{ value, name, selected, disabled }`, а не DOM-вузли. Для об'єктів усередині масиву можливі вкладені масиви. `attachCustomTitle(element, text)` додає підказку. `copyText(target, lang = false)` користується буфером обміну. `scrollToTop()` і `scrollToBottom()` прокручують вікно. [Реалізація](../src/general.js).

Ініціалізатори `pushHTMLElementPrototype`, `prepushHTMLElementPrototype`, `pushAfterHTMLElementPrototype`, `pushBeforeHTMLElementPrototype`, `dataHTMLElementPrototype`, `repeatHTMLElementPrototype`, `replaceChildrenHTMLElementPrototype`, `toKebabCaseStringPrototype`, `toSnakeCaseStringPrototype` змінюють глобальні прототипи. Більшість викликається вже під час імпорту. `prepush` — лише явно. `push` очищає вміст перед додаванням, `repeat` замінює елемент. У fallback для `replaceChildren` реалізація додає конструктор `HTMLElement` замість переданого вузла. Не покладайтеся на цей fallback. [Код](../src/html.js).

## Інтерфейс і локалізація

- `toast(options)` або `new Toast(options)` створює повідомлення. Методи `show(message, options)`, `success`, `info`, `warning`, `error` і `clear`. Час `duration` та `relay` у мілісекундах. Повідомлення можуть інтерпретуватися як HTML. `abort(message)` показує помилку й викидає `AbortError`. Клас також експортується. [Toast](../src/classes/Toast.js), [helper](../src/helper.js).
- `modal({ html, isClass, closed, styles })` і `Modal({ title, body, btns, className, styles })` асинхронно показують вікно. Передавайте DOM-вузли. `closeAllModals()` і `closeThisModal(target)` шукають класи `.modal`/`.background-modal`, тоді як створювач використовує `.aprog-modal`/`.aprog-background-modal`. Перевіряйте поведінку в застосунку. [Код](../src/modal.js).
- `paginate({ count, currentPage, onPageChange, colors, customStyles })`, `__paginate({ lastPage, currentPage, onPageChange, customStyles })` і `__counter({...})` створюють елементи пагінації. `parseData(data, page)` повертає `[pages, cutData, page, totalData]` і читає розмір сторінки з `storage.get("pageSize")`. Встановіть додатний розмір перед викликом. [Код](../src/paginate.js).
- `useTableDrag(selectorOrElement, onReorder = null, time = 1000)` налаштовує перетягування рядків `tbody` і повертає `{ getOrder }` або `undefined`, якщо таблицю чи `tbody` не знайдено. `getOrder()` повертає записи `{ sort, id }`. [Код](../src/helper.js).
- `svg(options)` повертає об'єкт рядків SVG. `prism(text)` повертає DOM-елемент із підсвічуванням JSON-подібного тексту. [SVG](../src/svg.js), [prism](../src/prism.js).
- `loadTranslations(language = "uk")` викликає налаштований `langLoader(language)`. Помилки журналюються. `translate(key, values = {}, def = "")` повертає переклад із підстановкою `:ключ`, або дефолт/ключ. [Код](../src/translator.js).
- `uniquePage({ key, callbackTrue, callbackFalse, timer, current })` координує вкладки через local/session storage, таймери й `beforeunload`. Механізм не є надійним блокуванням і не повертає функцію очищення. [Код](../src/pages.js).

## Інші утиліти

- Перевірки `isArray`, `isObject`, `isPromise`, `isNumber`, `isNumeric`, `isFloat`, `isString`, `isNull`, `isEmpty`, `deepEqual`, `checkArrays` повертають результати за правилами [реалізації](../src/general.js). `checkArrays(a, b, true)` перевіряє всі значення `b` у `a`, без `true` — хоча б одне.
- `date(format, timestamp = Date.now())` форматує локальну дату токенами `Y m d H i s`. `getMonthName(month, locale = "uk")` приймає місяць 1–12. `zerosArticle(value, length = 5)` доповнює зліва нулями. `chars(word)` транслітерує символи, `ucfirst(str)` змінює першу літеру, `firstKey(object)` отримує перший ключ, `GUID()` генерує ідентифікатор через `Math.random`, не криптографічний.
- `elementToObject`, `nodeListToObject` перетворюють DOM-дані. `_get(name, default)` і `_getAll()` читають параметри URL, перетворюючи числові значення на числа. `parseCustomMarkup(text)` повертає HTML і не санітизує введення.
- `pause(ms)` чекає мілісекунди, а `pause(predicate)` опитує умову кожні 100 мс. `delay(handler, seconds, args)` і `cycle(handler, seconds, args)` повертають ідентифікатори таймерів. `reload(delaySeconds = 0.7)` планує перезавантаження. `redirect(url, { newTab, replace, props })` виконує перехід. `props` стають query-параметрами. `validateEmail` та `validatePassword` перевіряють рядки регулярними виразами. Пароль має містити щонайменше шість символів, велику латинську літеру, цифру і спеціальний символ. [Код](../src/redirect.js).
- `autoPPI({ widthPx, heightPx, diagonalInch, widthMm, heightMm })` повертає PPI, округлений до двох знаків. Відсутню діагональ може запитати через `prompt`. `mathInput(target)` за наявності `=` обчислює текст як JavaScript. Використовуйте математичний парсер для полів, які приймають довільний ввід. [Код](../src/math.js).
- `gemini(content)` використовує `import.meta.env.VITE_GEMINI_KEY`, IndexedDB і зовнішній сервіс. Кеш не усуває наступний мережевий запит. Ключ у клієнтському коді доступний користувачам. Результат обробляється як HTML-розмітка. [Код](../src/OpenAI.js).

## Діагностика

`dump(...values)` виводить значення в групу консолі. `dd(...values)` також запускає `debugger` у браузері з `window.__DEV__`, інакше викидає `Error("dd() breakpoint")`. Використовуйте синтетичні дані без секретів і приватного вмісту. [Код](../src/debugger.js).

```js
import { dump, dd } from "aprog";
dump({ кількість: 3, стан: "готово" });
try {
  dd("Локальна перевірка");
} catch (помилка) {
  console.info(помилка.message);
}
```

## PRG1 та PRG2

`prg.enc(jsonText)` повертає результат кодування PRG1. `String(encoded)` повертає текст PRG1, а `prg.dec(encoded)` повертає мінімізований JSON. `prg.dec()` також приймає текст PRG1. Для конвертації між рядками доступні іменовані експорти `prgFromJson` і `prgToJson`. Числові літерали зберігають точність, некоректний ввід спричиняє `SyntaxError`.

`await prg.enc(jsonText).file(filename)` повертає записаний текст. Метод додає `.prg`, якщо ім’я ще не закінчується цим розширенням, незалежно від регістру. У Node.js `filename` є шляхом до файла в наявному каталозі. У браузері це запропоноване ім’я завантаження, яке запускається при виклику.

`await prg.file(source).dec()` читає PRG і повертає мінімізований JSON. У Node.js рядок `source` задає локальний шлях. У браузері рядок задає URL, а для локального файла можна передати `File` із поля вибору файла. Метод також приймає `Blob`.

`prgFromJson(jsonText, 2)` і `prg.enc(jsonText, 2)` створюють PRG2; без номера версії використовується PRG1. `prgToJson`, `prg.dec` і `prg.file(...).dec()` автоматично визначають версію. PRG2 підтримує словники рядків і таблиці однотипних об’єктів.

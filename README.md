# aprog-js

`aprog-js` — браузерна JavaScript-бібліотека для інтерфейсів без React. Пакет у npm називається `aprog`. Він надає DOM-фабрики, SPA-роутер, JSON-клієнт, лоадер, переклади й обгортки для стану та даних.

- [Встановлення](#встановлення)
- [Перший компонент](#перший-компонент)
- [Маршрутизація](#маршрутизація)
- [JSON-запити й лоадер](#json-запити-й-лоадер)
- [Переклади](#переклади)
- [Constructs і CLI](#constructs-і-cli)
- [Обмеження та перевірки](#обмеження-та-перевірки)
- [Довідник API](docs/reference.md)

## Встановлення

Підключайте пакет у браузерній точці входу, наприклад у застосунку з Vite. Браузерний код потребує DOM. Node потрібен для встановлення, тестів і CLI. Кореневий імпорт пакета ініціалізує розширення прототипів DOM, тому для SSR імпортуйте його лише на клієнті, після появи DOM.

```sh
npm install aprog --ignore-scripts
```

Ця команда вимикає lifecycle-скрипти під час поточного встановлення. Звичайний `npm install aprog` запускає `postinstall` пакета й може створити `resources/js/components/constructs`. Якщо потрібні лише імпорти з npm, копіювати файли немає потреби.

## Перший компонент

У шаблоні сторінки підготуйте контейнер і підключіть точку входу через збирач. Наприклад, для Vite:

```html
<main id="app"></main>
<script type="module" src="/src/main.js"></script>
```

```js
import {button, div, h1, span} from "aprog";

const status = span({text: "Очікую на дію"});

document.querySelector("#app").replaceChildren(
    div({
        className: "panel",
        children: [
            h1({text: "Мій проєкт"}),
            status,
            button({
                type: "button",
                text: "Підтвердити",
                onClick: () => {
                    status.textContent = "Готово";
                },
            }),
        ],
    }),
);
```

Пакет має іменовані фабрики для всіх 113 стандартних HTML-тегів. Наприклад, `article()`, `details()`, `dialog()`, `figure()`, `nav()`, `picture()` і `summary()` повертають реальні DOM-вузли. Для `<var>` використовуйте `varElement()`, а для `<dd>` — `ddElement()`. Для тексту, отриманого від користувача чи API, передавайте `text` або `textContent`. У `children` передавайте DOM-вузли. Рядки у `value`, `children`, `html` та `innerHTML` можуть сприйматися як розмітка. Використовуйте їх для HTML лише з довіреного джерела. Для HTML-параметрів `input`, `textarea`, `select` і `option` поле `value` задає значення елемента.

## Маршрутизація

`router({routes, main, message, props})` підключається до наявного DOM-контейнера. Маршрут задає `path` і `component`. Компонент повертає один DOM-вузол або проміс із ним. Параметри на кшталт `{id}` передаються компоненту як властивості. При невідомому шляху роутер показує вбудовану сторінку 404.

```js
import {button, div, navi, router} from "aprog";

await router({
    main: document.querySelector("#app"),
    message: "Сторінку не знайдено",
    routes: [
        {
            path: "/",
            component: () => button({
                type: "button",
                text: "Відкрити замовлення №42",
                onClick: () => navi("/orders/42"),
            }),
        },
        {
            path: "/orders/{id}",
            component: ({id}) => div({text: `Замовлення №${id}`}),
        },
    ],
});
```

- `navigateTo(path, props)` оновлює історію браузера й URL.
- `await navi(path, props)` також очікує рендер поточного маршруту.
- Обидва методи прокручують сторінку й контейнер маршруту вгору, коли змінюються шлях або параметри запиту. Повторний перехід на ту саму адресу чи зміна лише `#hash` зберігає позицію.
- На сервері налаштуйте SPA fallback для прямих переходів на frontend-маршрути. Маршрути API й файли обробляйте окремо.

## JSON-запити й лоадер

`connect({url, method, body, headers, errorText, result, loading})` очікує HTTP-успіх і JSON із істинним полем `success`. За успіху повертає весь JSON, або передане значення `result`, якщо воно не `null` і не `undefined`. За помилки запиту або відповіді показує сповіщення й повертає `false`.

Якщо сервер повертає `{"success":true,"result":{"id":42}}`, отримати ID можна так:

```js
import {connect} from "aprog";

const response = await connect({
    url: "/api/orders/42",
    headers: {"Accept-Language": "uk"},
    loading: false,
});

if (response !== false) {
    document.querySelector("#app").textContent = `Замовлення №${response.result.id}`;
}
```

Для GET-запитів передавайте параметри в URL, а JSON-тіло використовуйте з відповідним HTTP-методом. Для запиту до того самого origin `connect()` підставляє CSRF-токен із `<meta name="csrf-token">`, коли тег присутній. Власні заголовки передаються як об’єкт, `Headers` або масив пар і замінюють стандартні значення для цього запиту.

За замовчуванням паралельні запити використовують один оверлей, доки не завершиться останній. Для локального індикатора передайте селектор чи DOM-вузол і викличте повернену функцію після завершення роботи:

```js
import {connect, loader} from "aprog";

const finish = loader.add({target: "#app"});
try {
    await connect({url: "/api/orders/42", loading: false});
} finally {
    finish();
}
```

`replaceContent: true` очищає вміст локального контейнера перед створенням індикатора. `loader.remove()` завершує найстаріший активний виклик. Для кожної операції зручніше використовувати її власну функцію завершення. Для підміни глобального лоадера передайте в `initAprog({loader})` об’єкт з методами `add()` і `remove()`.

## Переклади

`initAprog({langLoader})` приймає функцію, яка повертає об’єкт перекладів або модуль із `default`. `loadTranslations()` завантажує вибрану локаль. `translate()` підставляє параметри на кшталт `:name` і використовує запасне значення або ключ, якщо переклад відсутній.

```js
import {initAprog, loadTranslations, translate} from "aprog";

const dictionaries = {
    uk: {greeting: "Вітаю, :name!"},
    en: {greeting: "Hello, :name!"},
};

initAprog({langLoader: async (locale) => dictionaries[locale] ?? dictionaries.uk});
await loadTranslations("uk");

document.querySelector("#app").textContent = translate("greeting", {name: "Олено"});
```

## Constructs і CLI

`ButtonConstructor`, `InputConstructor` та `SelectConstructor` можна імпортувати з `aprog`. Копіюйте шаблони, якщо потрібні власні версії в репозиторії застосунку:

```sh
node node_modules/aprog/publish.js
```

Команда копіює три JavaScript-файли в `resources/js/components/constructs` відносно поточного каталогу й пропускає наявні файли. Опція `--force` замінює наявні копії. Перед її використанням перегляньте локальні зміни.

Команда `npx --no-install aprog` викликає CLI встановленого пакета. CLI звертається до npm registry для перевірки новішої версії. Для ручного копіювання Constructs використовуйте `publish.js`.

## Обмеження та перевірки

- **Ввід і HTML.** Для довільного тексту використовуйте текстові властивості DOM. `mathInput()` обчислює текст як JavaScript, тому його не слід підключати до полів із недовіреним вводом.
- **Браузерне зберігання.** Використовуйте `storage`, `session` й IndexedDB для даних браузера, до яких може мати доступ код того самого origin. Токени й інші секрети зберігайте на сервері або через механізми сесії вашого застосунку.
- **Gemini.** Клієнтський `gemini()` читає `VITE_GEMINI_KEY`. Значення, вбудоване в клієнтську збірку, доступне її користувачам. Для приватного ключа викликайте інтеграцію через серверний endpoint.
- **Середовище.** Перевірки запускалися на Node 22. `package.json` не задає мінімальну версію Node. Браузерний експорт потребує DOM і при прямому імпорті в Node падає через відсутній `HTMLElement`.

У checkout бібліотеки:

```sh
npm ci --ignore-scripts
npm test
npm pack --ignore-scripts --dry-run
```

Для змін інтерфейсів перевіряйте браузерний сценарій у невеликому застосунку з Vite. Для `connect()` використовуйте підставний JSON endpoint, а для перевірки копіювання Constructs — тимчасовий каталог. Публічні експорти, типові аргументи та відомі обмеження описано в [довіднику API](docs/reference.md).

## Ліцензія

[MIT](LICENSE).

### Формати PRG1 та PRG2

```js
import { prg } from 'aprog';

const encoded = prg.enc('{"число":12345678901234567890}');
const json = prg.dec(encoded);
const prgText = await prg.enc(json).file('path/project');
const jsonFromFile = await prg.file('path/project.prg').dec();
```

`enc()` повертає результат, який можна передати в `prg.dec()` або перетворити на текст через `String(encoded)`. Метод `.file(name)` додає суфікс `.prg`, якщо його бракує, і повертає `Promise<string>` із записаним текстом. Наявне розширення зберігається також у верхньому регістрі. У Node.js метод записує файл у наявному каталозі, а в браузері запускає завантаження. Некоректні дані спричиняють `SyntaxError`.

У Node.js `prg.file(path).dec()` читає локальний файл. У браузері передайте відносний URL або файл, вибраний користувачем, наприклад `await prg.file(input.files[0]).dec()`.

Для PRG2 передайте номер версії: `prgFromJson(json, 2)` або `prg.enc(json, 2)`. Декодування `prgToJson()` і `prg.dec()` автоматично визначає PRG1 або PRG2; за замовчуванням кодування створює PRG1.

const appendValue = (element, value) => {
    if (value === null || value === undefined || value === false) {
        return;
    }

    if (Array.isArray(value)) {
        value.forEach(item => appendValue(element, item));
        return;
    }

    if (value instanceof Node) {
        element.append(value);
        return;
    }

    element.insertAdjacentHTML("beforeend", String(value));
};

const setStyle = (element, styles) => {
    if (typeof styles === "string") {
        element.style.cssText = styles;
        return;
    }

    Object.assign(element.style, styles);
};

const setDataset = (element, dataset) => {
    Object.entries(dataset).forEach(([key, value]) => {
        element.dataset[key] = String(value);
    });
};

const setAttributes = (element, attributes = {}) => {
    Object.entries(attributes).forEach(([name, value]) => {
        if (value === null || value === undefined || value === false) {
            return;
        }

        // Вміст
        if (name === "value" && !["INPUT", "TEXTAREA", "SELECT", "OPTION"].includes(element.tagName)) {
            appendValue(element, value);
            return;
        }

        // Дочірні елементи
        if (name === "children") {
            appendValue(element, value);
            return;
        }

        // Текст
        if (name === "text" || name === "textContent") {
            element.textContent = String(value);
            return;
        }

        // HTML
        if (name === "html" || name === "innerHTML") {
            element.innerHTML = String(value);
            return;
        }

        // Клас
        if (name === "class" || name === "className") {
            if (Array.isArray(value)) {
                element.className = value.filter(Boolean).join(" ");
            } else {
                element.className = String(value);
            }

            return;
        }

        // Стилі
        if (name === "style") {
            setStyle(element, value);
            return;
        }

        // Атрибути даних
        if (name === "dataset") {
            setDataset(element, value);
            return;
        }

        // Події
        if (name.startsWith("on") && typeof value === "function") {
            element.addEventListener(name.slice(2).toLowerCase(), value);

            return;
        }

        // Фокус
        if (name === "focus" && value) {
            queueMicrotask(() => element.focus());
            return;
        }

        // Властивості DOM
        if (name in element) {
            try {
                element[name] = value;
                return;
            } catch (_) {
                // Запасний варіант → setAttribute
            }
        }

        // dataSomething → data-something
        if (name.startsWith("data") && name.length > 4) {
            const attribute = name
                .replace(/([A-Z])/g, "-$1")
                .toLowerCase();

            element.setAttribute(attribute, String(value));
            return;
        }

        // ariaSomething → aria-something
        if (name.startsWith("aria") && name.length > 4) {
            const attribute = name
                .replace(/([A-Z])/g, "-$1")
                .toLowerCase();

            element.setAttribute(attribute, String(value));
            return;
        }

        // Булевий атрибут
        if (value === true) {
            element.setAttribute(name, "");
            return;
        }

        // Усе інше
        element.setAttribute(name, String(value));
    });

    return element;
};

export const element = (tag = "div", attributes = {}) => {
    return setAttributes(document.createElement(tag), attributes);
};

export const div = (attributes = {}) => element("div", attributes);

export const span = (attributes = {}) => element("span", attributes);

export const a = (attributes = {}) => element("a", attributes);

export const button = (attributes = {}) => element("button", attributes);

export const input = (attributes = {}) => element("input", attributes);

export const label = (attributes = {}) => element("label", attributes);

export const form = (attributes = {}) => element("form", attributes);

export const textarea = (attributes = {}) => element("textarea", attributes);

export const pre = (attributes = {}) => element("pre", attributes);

export const select = (attributes = {}) => element("select", attributes);

export const option = (attributes = {}) => element("option", attributes);

export const img = (attributes = {}) => element("img", attributes);

export const table = (attributes = {}) => element("table", attributes);

export const caption = (attributes = {}) => element("caption", attributes);

export const thead = (attributes = {}) => element("thead", attributes);

export const tbody = (attributes = {}) => element("tbody", attributes);

export const tr = (attributes = {}) => element("tr", attributes);

export const th = (attributes = {}) => element("th", attributes);

export const td = (attributes = {}) => element("td", attributes);

export const h1 = (attributes = {}) => element("h1", attributes);

export const h2 = (attributes = {}) => element("h2", attributes);

export const h3 = (attributes = {}) => element("h3", attributes);

export const h4 = (attributes = {}) => element("h4", attributes);

export const h5 = (attributes = {}) => element("h5", attributes);

export const section = (attributes = {}) => element("section", attributes);

export const header = (attributes = {}) => element("header", attributes);

export const footer = (attributes = {}) => element("footer", attributes);

export const ul = (attributes = {}) => element("ul", attributes);

export const li = (attributes = {}) => element("li", attributes);

export const hr = (attributes = {}) => element("hr", attributes);

export const head = (attributes = {}) => element("head", attributes);

export const body = (attributes = {}) => element("body", attributes);

export const meta = (attributes = {}) => element("meta", attributes);

export const style = (attributes = {}) => element("style", attributes);

export const script = (attributes = {}) => element("script", attributes);

export const abbr = (attributes = {}) => element("abbr", attributes);
export const address = (attributes = {}) => element("address", attributes);
export const area = (attributes = {}) => element("area", attributes);
export const article = (attributes = {}) => element("article", attributes);
export const aside = (attributes = {}) => element("aside", attributes);
export const audio = (attributes = {}) => element("audio", attributes);
export const b = (attributes = {}) => element("b", attributes);
export const base = (attributes = {}) => element("base", attributes);
export const bdi = (attributes = {}) => element("bdi", attributes);
export const bdo = (attributes = {}) => element("bdo", attributes);
export const blockquote = (attributes = {}) => element("blockquote", attributes);
export const br = (attributes = {}) => element("br", attributes);
export const canvas = (attributes = {}) => element("canvas", attributes);
export const cite = (attributes = {}) => element("cite", attributes);
export const code = (attributes = {}) => element("code", attributes);
export const col = (attributes = {}) => element("col", attributes);
export const colgroup = (attributes = {}) => element("colgroup", attributes);
export const data = (attributes = {}) => element("data", attributes);
export const datalist = (attributes = {}) => element("datalist", attributes);
export const dd = (attributes = {}) => element("dd", attributes);
export const del = (attributes = {}) => element("del", attributes);
export const details = (attributes = {}) => element("details", attributes);
export const dfn = (attributes = {}) => element("dfn", attributes);
export const dialog = (attributes = {}) => element("dialog", attributes);
export const dl = (attributes = {}) => element("dl", attributes);
export const dt = (attributes = {}) => element("dt", attributes);
export const em = (attributes = {}) => element("em", attributes);
export const embed = (attributes = {}) => element("embed", attributes);
export const fieldset = (attributes = {}) => element("fieldset", attributes);
export const figcaption = (attributes = {}) => element("figcaption", attributes);
export const figure = (attributes = {}) => element("figure", attributes);
export const h6 = (attributes = {}) => element("h6", attributes);
export const hgroup = (attributes = {}) => element("hgroup", attributes);
export const html = (attributes = {}) => element("html", attributes);
export const i = (attributes = {}) => element("i", attributes);
export const iframe = (attributes = {}) => element("iframe", attributes);
export const ins = (attributes = {}) => element("ins", attributes);
export const kbd = (attributes = {}) => element("kbd", attributes);
export const legend = (attributes = {}) => element("legend", attributes);
export const link = (attributes = {}) => element("link", attributes);
export const main = (attributes = {}) => element("main", attributes);
export const map = (attributes = {}) => element("map", attributes);
export const mark = (attributes = {}) => element("mark", attributes);
export const menu = (attributes = {}) => element("menu", attributes);
export const meter = (attributes = {}) => element("meter", attributes);
export const nav = (attributes = {}) => element("nav", attributes);
export const noscript = (attributes = {}) => element("noscript", attributes);
export const object = (attributes = {}) => element("object", attributes);
export const ol = (attributes = {}) => element("ol", attributes);
export const optgroup = (attributes = {}) => element("optgroup", attributes);
export const output = (attributes = {}) => element("output", attributes);
export const p = (attributes = {}) => element("p", attributes);
export const picture = (attributes = {}) => element("picture", attributes);
export const progress = (attributes = {}) => element("progress", attributes);
export const q = (attributes = {}) => element("q", attributes);
export const rp = (attributes = {}) => element("rp", attributes);
export const rt = (attributes = {}) => element("rt", attributes);
export const ruby = (attributes = {}) => element("ruby", attributes);
export const s = (attributes = {}) => element("s", attributes);
export const samp = (attributes = {}) => element("samp", attributes);
export const search = (attributes = {}) => element("search", attributes);
export const selectedcontent = (attributes = {}) => element("selectedcontent", attributes);
export const slot = (attributes = {}) => element("slot", attributes);
export const small = (attributes = {}) => element("small", attributes);
export const source = (attributes = {}) => element("source", attributes);
export const strong = (attributes = {}) => element("strong", attributes);
export const sub = (attributes = {}) => element("sub", attributes);
export const summary = (attributes = {}) => element("summary", attributes);
export const sup = (attributes = {}) => element("sup", attributes);
export const template = (attributes = {}) => element("template", attributes);
export const tfoot = (attributes = {}) => element("tfoot", attributes);
export const time = (attributes = {}) => element("time", attributes);
export const title = (attributes = {}) => element("title", attributes);
export const track = (attributes = {}) => element("track", attributes);
export const u = (attributes = {}) => element("u", attributes);
export const varElement = (attributes = {}) => element("var", attributes);
export const video = (attributes = {}) => element("video", attributes);
export const wbr = (attributes = {}) => element("wbr", attributes);

export {dd as ddElement, varElement as var};

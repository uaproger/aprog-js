import test from "node:test";
import assert from "node:assert/strict";
import * as factories from "./src/elements.js";

const htmlTags = `
    a abbr address area article aside audio b base bdi bdo blockquote body br button canvas
    caption cite code col colgroup data datalist dd del details dfn dialog div dl dt em embed
    fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 head header hgroup hr html i
    iframe img input ins kbd label legend li link main map mark menu meta meter nav noscript
    object ol optgroup option output p picture pre progress q rp rt ruby s samp script search
    section select selectedcontent slot small source span strong style sub summary sup table
    tbody td template textarea tfoot th thead time title tr track u ul var video wbr
`.trim().split(/\s+/);

test("Фабрики створюють усі стандартні HTML-елементи та є в публічному API", async (t) => {
    const previousDocument = globalThis.document;
    const previousHTMLElement = globalThis.HTMLElement;
    globalThis.HTMLElement = class {};
    globalThis.document = {
        createElement: (tag) => ({localName: tag, id: ""})
    };
    t.after(() => {
        if (previousDocument === undefined) delete globalThis.document;
        else globalThis.document = previousDocument;
        if (previousHTMLElement === undefined) delete globalThis.HTMLElement;
        else globalThis.HTMLElement = previousHTMLElement;
    });

    const publicApi = await import("./index.js");
    for (const tag of htmlTags) {
        const factory = factories[tag];
        assert.equal(typeof factory, "function", tag);
        const publicName = tag === "dd" ? "ddElement" : tag;
        assert.equal(publicApi[publicName], factory, tag);
        assert.equal(factory().localName, tag);
        assert.deepEqual(factory({id: "приклад"}), {localName: tag, id: "приклад"});
    }

    const debuggerApi = await import("./src/debugger.js");
    assert.equal(publicApi.dd, debuggerApi.dd);
    assert.equal(publicApi.varElement, publicApi.var);
    assert.equal(publicApi.varElement().localName, "var");
    assert.equal(publicApi.element("aprog-widget").localName, "aprog-widget");
});

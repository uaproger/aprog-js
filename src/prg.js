import { encodePrg2, decodePrg2 } from "./prg2.js";
const utf8Length = text => new TextEncoder().encode(text).length;
import { JSON_STRING, MAX_DEPTH, NUMBER, NumberLiteral, parseJson, writeJson } from "./prg-json.js";
import { downloadFile } from "./storage.js";

const ALIAS = /^@([1-9][0-9]*)$/;
const DEFINITION = /^([1-9][0-9]*) *= ?([\s\S]*)$/;
const QUOTED = new RegExp(`^${JSON_STRING.source}$`);
const QUOTED_KEY = new RegExp(`^(${JSON_STRING.source}):`);
const TYPED_VALUE = new Set(["true", "false", "null", "{}", "[]"]);

function canWriteBare(text, key) {
  if (text === "" || text.trim() !== text || /^["@]/.test(text)) return false;
  if (/[\p{Cc}\p{Surrogate}\u2028\u2029]/u.test(text)) return false;
  if (key) return text !== "-" && !text.startsWith("=") && !text.includes(":");
  return !TYPED_VALUE.has(text) && !NUMBER.test(text);
}

function writeString(text, key = false) {
  return canWriteBare(text, key) ? text : JSON.stringify(text);
}

function buildDictionary(root) {
  const candidates = new Map();

  function count(text, key) {
    const candidate = candidates.get(text) ?? { uses: 0, bytes: 0 };
    candidate.uses += 1;
    candidate.bytes += utf8Length(writeString(text, key));
    candidates.set(text, candidate);
  }

  function visit(value) {
    if (value instanceof Map) {
      for (const [key, item] of value) {
        count(key, true);
        if (typeof item === "string") count(item, false);
        else visit(item);
      }
    } else if (Array.isArray(value)) {
      for (const item of value) {
        if (typeof item === "string") count(item, false);
        else visit(item);
      }
    }
  }

  visit(root);
  const ranked = Array.from(candidates, ([text, candidate]) => {
    const literal = writeString(text);
    return { text, literal, ...candidate, definitionSize: utf8Length(literal) + 2 };
  });
  const savings = (entry, digits) =>
    entry.bytes - entry.uses * (digits + 1) - entry.definitionSize - digits;
  ranked.sort((left, right) => savings(right, 1) - savings(left, 1));

  const aliases = new Map();
  const definitions = [];
  for (const entry of ranked) {
    const id = String(aliases.size + 1);
    if (savings(entry, id.length) <= 0) continue;
    aliases.set(entry.text, `@${id}`);
    definitions.push(`${id}=${entry.literal}`);
  }
  return { aliases, definitions };
}

function isBlock(value) {
  if (value instanceof Map) return value.size > 0;
  return Array.isArray(value) && value.length > 0;
}

function writePrg(root) {
  const { aliases, definitions } = buildDictionary(root);
  const lines = ["PRG1", ...definitions, ""];

  function stringToken(value, key = false) {
    return aliases.get(value) ?? writeString(value, key);
  }

  function inline(value) {
    if (typeof value === "string") return stringToken(value);
    return writeJson(value);
  }

  function writeBlock(block, depth) {
    const indent = "\t".repeat(depth);
    const entries = block instanceof Map ? block : block.map(item => [null, item]);
    for (const [key, value] of entries) {
      const prefix = `${indent}${key === null ? "-" : stringToken(key, true)}:`;
      if (isBlock(value)) {
        lines.push(prefix);
        writeBlock(value, depth + 1);
      } else {
        lines.push(prefix + inline(value));
      }
    }
  }

  if (isBlock(root)) writeBlock(root, 0);
  else lines.push(`=${inline(root)}`);
  return lines.join("\n");
}

function parsePrg(text) {
  const lines = text.split(/\r?\n/);
  const strayCarriageReturn = lines.findIndex(line => line.includes("\r"));
  if (lines.at(-1) === "") lines.pop();
  let index = 0;
  const dictionary = new Map();

  function fail(message, line = index) {
    throw new SyntaxError(`PRG, рядок ${line + 1} — ${message}`);
  }

  if (strayCarriageReturn !== -1) fail("очікувався перенос LF або CRLF", strayCarriageReturn);

  function readString(token, line, key = false) {
    if (QUOTED.test(token)) return JSON.parse(token);
    if (canWriteBare(token, key)) return token;
    fail("очікувався рядок", line);
  }

  function resolve(id, line) {
    if (!dictionary.has(id)) fail(`невідомий код @${id}`, line);
    return dictionary.get(id);
  }

  function readInline(token, line) {
    const alias = ALIAS.exec(token);
    if (alias) return resolve(alias[1], line);
    if (TYPED_VALUE.has(token) || NUMBER.test(token)) return parseJson(token);
    return readString(token, line);
  }

  const indentAt = line => lines[line]?.match(/^\t*/)[0].length ?? -1;

  function entryParts(content, line) {
    const quoted = QUOTED_KEY.exec(content);
    if (quoted) return [quoted[1], content.slice(quoted[0].length)];
    const separator = content.indexOf(":");
    if (separator < 0) fail("очікувалася двокрапка після ключа або -", line);
    return [content.slice(0, separator), content.slice(separator + 1)];
  }

  function readBlock(depth) {
    let block;
    while (indentAt(index) === depth) {
      const line = index++;
      const [keyToken, raw] = entryParts(lines[line].slice(depth), line);
      const isArray = keyToken === "-";
      block ??= isArray ? [] : new Map();
      if (Array.isArray(block) !== isArray) fail("змішані поля об’єкта й елементи масиву", line);

      const valueToken = raw.replace(/^ /, "");
      if (depth >= MAX_DEPTH) fail(`ліміт вкладеності — ${MAX_DEPTH}`, line);
      let value;
      if (valueToken === "") {
        if (indentAt(index) !== depth + 1) fail("очікувався вкладений блок", line);
        value = readBlock(depth + 1);
      } else {
        value = readInline(valueToken, line);
      }

      if (isArray) {
        block.push(value);
      } else {
        const alias = ALIAS.exec(keyToken);
        const key = alias ? resolve(alias[1], line) : readString(keyToken, line, true);
        if (block.has(key)) fail(`повторний ключ ${JSON.stringify(key)}`, line);
        block.set(key, value);
      }

      if (indentAt(index) > depth) fail("неочікуваний відступ");
    }
    return block;
  }

  if (lines[index] !== "PRG1") fail("очікувався заголовок PRG1");
  index += 1;
  while (index < lines.length && lines[index] !== "") {
    const definition = DEFINITION.exec(lines[index]);
    if (!definition) fail("очікувався запис словника або порожній рядок");
    const [, id, token] = definition;
    if (dictionary.has(id)) fail(`повторний код ${id}`);
    dictionary.set(id, readString(token, index));
    index += 1;
  }
  if (lines[index] !== "") fail("відсутній порожній рядок після словника");
  index += 1;

  if (index >= lines.length) fail("відсутнє кореневе значення");
  if (indentAt(index) !== 0) fail("корінь має бути без відступу");
  let root;
  // Префікс = зарезервовано на початку кореневого рядка.
  if (lines[index].startsWith("=")) {
    root = readInline(lines[index].slice(1), index);
    index += 1;
  } else {
    root = readBlock(0);
  }
  if (index !== lines.length) fail("зайві дані після кореня");
  return root;
}

export function prgFromJson(text, version = 1) {
  if (version === 2) return encodePrg2(text);
  if (version !== 1) throw new RangeError("Невідома версія PRG");
  return writePrg(parseJson(text));
}

export function prgToJson(text) {
  if (/^PRG2(?:\r?\n|$)/.test(text)) return decodePrg2(text);
  return writeJson(parsePrg(text));
}

// Браузерна збірка не підключає файлову систему Node.js.
const nodeFsModule = "node:fs/promises";

async function readPrgFile(source) {
  let bytes;
  if (typeof Blob !== "undefined" && source instanceof Blob) {
    bytes = await source.arrayBuffer();
  } else if (typeof source !== "string" || source.length === 0) {
    throw new TypeError("Очікувався шлях, URL або файл PRG");
  } else if (typeof document === "undefined" && globalThis.process?.versions?.node) {
    const { readFile } = await import(/* @vite-ignore */ nodeFsModule);
    bytes = await readFile(source);
  } else {
    const response = await fetch(source);
    if (!response.ok) {
      throw new Error(`Не вдалося прочитати файл PRG: HTTP ${response.status}`);
    }
    bytes = await response.arrayBuffer();
  }
  return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
}

async function savePrgFile(text, filename) {
  if (typeof filename !== "string" || filename.length === 0 || filename.endsWith("/") || filename.endsWith("\\")) {
    throw new TypeError("Очікувалося ім’я файла PRG");
  }
  if (!filename.toLowerCase().endsWith(".prg")) {
    filename += ".prg";
  }
  if (typeof document !== "undefined") {
    downloadFile(text, filename);
  } else if (globalThis.process?.versions?.node) {
    const pathModule = "node:path";
    const { mkdtemp, rename, rm, writeFile } = await import(/* @vite-ignore */ nodeFsModule);
    const { dirname, join } = await import(/* @vite-ignore */ pathModule);
    const temporaryDirectory = await mkdtemp(join(dirname(filename), ".prg-"));
    const temporary = join(temporaryDirectory, "document");
    try {
      await writeFile(temporary, text, "utf8");
      await rename(temporary, filename);
    } finally {
      await rm(temporaryDirectory, { recursive: true, force: true });
    }
  } else {
    throw new TypeError("Збереження PRG-файлів доступне в Node.js або на сторінці браузера");
  }
  return text;
}

class EncodedPrg {
  #text;

  constructor(text) {
    this.#text = text;
  }

  toString() {
    return this.#text;
  }

  file(filename) {
    return savePrgFile(this.#text, filename);
  }
}

export const prg = {
  enc(text, version = 1) {
    return new EncodedPrg(prgFromJson(text, version));
  },
  dec(input) {
    return prgToJson(input instanceof EncodedPrg ? input.toString() : input);
  },
  file(source) {
    return {
      async dec() {
        return prgToJson(await readPrgFile(source));
      },
    };
  },
};

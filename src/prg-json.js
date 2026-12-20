export const MAX_DEPTH = 256;
export const NUMBER_PATTERN = /-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/;
export const NUMBER = new RegExp(`^(?:${NUMBER_PATTERN.source})$`);
export const JSON_STRING = /"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/;

export class NumberLiteral {
  constructor(text) {
    this.text = text;
  }
}

export function parseJson(text, { aliases = new Map(), shapes = new Map(), extended = false } = {}) {
  const tokenPattern = new RegExp(
    `[ \\t\\r\\n]*(${JSON_STRING.source}|${NUMBER_PATTERN.source}|true|false|null|${extended ? "[@#][1-9][0-9]*|" : ""}[{}\\[\\]:,])`,
    "y",
  );
  let offset = 0;

  function fail(message) {
    const lines = text.slice(0, offset).split(/\r\n|\r|\n/);
    throw new SyntaxError(`JSON, рядок ${lines.length}, стовпець ${lines.at(-1).length + 1} — ${message}`);
  }

  function next() {
    tokenPattern.lastIndex = offset;
    const match = tokenPattern.exec(text);
    if (!match) fail("очікувався токен");
    offset = tokenPattern.lastIndex;
    return match[1];
  }

  function readValue(token, depth) {
    if (depth > MAX_DEPTH) fail(`ліміт вкладеності — ${MAX_DEPTH}`);
    if (token.startsWith('"')) return JSON.parse(token);
    if (extended && token.startsWith("@")) {
      if (!aliases.has(token.slice(1))) fail("невідомий код рядка");
      return aliases.get(token.slice(1));
    }
    if (extended && token.startsWith("#")) {
      const keys = shapes.get(token.slice(1));
      if (!keys || next() !== "{") fail("невідома форма таблиці");
      const columns = [];
      for (let i = 0; i < keys.length; i++) {
        if (i && next() !== ",") fail("очікувалася кома");
        if (next() !== "[") fail("очікувався стовпець");
        let item = next();
        const column = [];
        if (item !== "]") while (true) {
          column.push(readValue(item, depth + 2));
          const separator = next();
          if (separator === "]") break;
          if (separator !== ",") fail("очікувалася кома");
          item = next();
        }
        columns.push(column);
      }
      if (next() !== "}" || !columns[0].length || columns.some(column => column.length !== columns[0].length) || depth + 1 > MAX_DEPTH) fail("некоректна таблиця");
      return columns[0].map((_, i) => new Map(keys.map((key, j) => [key, columns[j][i]])));
    }
    if (NUMBER.test(token)) return new NumberLiteral(token);

    switch (token) {
      case "true": return true;
      case "false": return false;
      case "null": return null;
      case "{": {
        const object = new Map();
        let key = next();
        if (key === "}") return object;
        while (true) {
          if (key.startsWith('"')) key = JSON.parse(key);
          else if (extended && key.startsWith("@") && aliases.has(key.slice(1))) key = aliases.get(key.slice(1));
          else fail("очікувався ключ об’єкта");
          if (object.has(key)) fail(`повторний ключ ${JSON.stringify(key)}`);
          if (next() !== ":") fail("очікувалася двокрапка");
          object.set(key, readValue(next(), depth + 1));
          const separator = next();
          if (separator === "}") return object;
          if (separator !== ",") fail("очікувалася кома або }");
          key = next();
        }
      }
      case "[": {
        const array = [];
        let item = next();
        if (item === "]") return array;
        while (true) {
          array.push(readValue(item, depth + 1));
          const separator = next();
          if (separator === "]") return array;
          if (separator !== ",") fail("очікувалася кома або ]");
          item = next();
        }
      }
      default: fail("очікувалося значення");
    }
  }

  const result = readValue(next(), 0);
  if (!/^[ \t\r\n]*$/.test(text.slice(offset))) fail("зайві дані після кореня");
  return result;
}

export function writeJson(value) {
  if (value instanceof NumberLiteral) return value.text;
  if (value instanceof Map) {
    const fields = Array.from(value, ([key, item]) => `${JSON.stringify(key)}:${writeJson(item)}`);
    return `{${fields.join(",")}}`;
  }
  if (Array.isArray(value)) return `[${value.map(writeJson).join(",")}]`;
  return JSON.stringify(value);
}

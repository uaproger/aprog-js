export const MAX_DEPTH = 256;
export const NUMBER_PATTERN = /-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/;
export const NUMBER = new RegExp(`^(?:${NUMBER_PATTERN.source})$`);
export const JSON_STRING = /"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/;

export class NumberLiteral {
  constructor(text) {
    this.text = text;
  }
}

export function parseJson(text) {
  const tokenPattern = new RegExp(
    `[ \\t\\r\\n]*(${JSON_STRING.source}|${NUMBER_PATTERN.source}|true|false|null|[{}\\[\\]:,])`,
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
          if (!key.startsWith('"')) fail("очікувався ключ об’єкта");
          key = JSON.parse(key);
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

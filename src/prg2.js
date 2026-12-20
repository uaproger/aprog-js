import { JSON_STRING, parseJson, writeJson } from './prg-json.js';

const encoder = new TextEncoder();
const bytes = text => encoder.encode(text).length;

function strings(body) {
  const counts = new Map();
  for (const [token] of body.matchAll(new RegExp(JSON_STRING.source, 'g'))) counts.set(token, (counts.get(token) ?? 0) + 1);
  const gain = ({ size, uses }, digits) => uses * (size - digits - 1) - size - digits - 3;
  const ranked = Array.from(counts, ([token, uses]) => ({ token, uses, size: bytes(token) }));
  ranked.sort((a, b) => gain(b, 1) - gain(a, 1));
  const ids = new Map();
  const defs = [];
  for (const entry of ranked) {
    const id = String(ids.size + 1);
    if (gain(entry, id.length) > 0) {
      ids.set(entry.token, id);
      defs.push(`@${id}=${entry.token}\n`);
    }
  }
  return { body: body.replace(new RegExp(JSON_STRING.source, 'g'), token => ids.has(token) ? `@${ids.get(token)}` : token), defs: defs.join('') };
}

export function encodePrg2(text) {
  const root = parseJson(text);
  const shapes = new Map();
  const defs = [];
  function render(value) {
    if (value instanceof Map) return `{${[...value].map(([key, item]) => `${JSON.stringify(key)}:${render(item)}`).join(',')}}`;
    if (!Array.isArray(value)) return writeJson(value);
    const eligible = value.length >= 2 && value.every(row => row instanceof Map && row.size > 0);
    if (!eligible) return `[${value.map(render).join(',')}]`;
    const keys = [...value[0].keys()];
    if (!value.every(row => row.size === keys.length && [...row.keys()].every((key, i) => key === keys[i]))) return `[${value.map(render).join(',')}]`;
    const cells = value.map(row => keys.map(key => render(row.get(key))));
    const regular = `[${cells.map(row => `{${row.map((cell, i) => `${JSON.stringify(keys[i])}:${cell}`).join(',')}}`).join(',')}]`;
    const shape = JSON.stringify(keys);
    const id = shapes.get(shape) ?? String(shapes.size + 1);
    const definition = shapes.has(shape) ? '' : `#${id}=${shape}\n`;
    const table = `#${id}{${keys.map((_, i) => `[${cells.map(row => row[i]).join(',')}]`).join(',')}}`;
    if (bytes(table) + bytes(definition) >= bytes(regular)) return regular;
    if (definition) {
      shapes.set(shape, id);
      defs.push(definition);
    }
    return table;
  }
  function assemble(body, shapeDefs = '') {
    const result = strings(body);
    return `PRG2\n${shapeDefs}${result.defs}\n${result.body}`;
  }
  const body = render(root);
  const table = assemble(body, defs.join(''));
  const plain = assemble(writeJson(root));
  return bytes(table) < bytes(plain) ? table : plain;
}

export function decodePrg2(text) {
  const header = /^PRG2\r?\n/.exec(text);
  if (!header) throw new SyntaxError('Некоректний заголовок PRG2');
  let pos = header[0].length;
  const shapes = new Map();
  const aliases = new Map();
  const quoted = new RegExp(`^(?:${JSON_STRING.source})$`);
  let lineNumber = 1;
  function fail(message) {
    throw new SyntaxError(`PRG2, рядок ${lineNumber} — ${message}`);
  }
  while (true) {
    lineNumber += 1;
    const end = text.indexOf('\n', pos);
    if (end < 0) fail('очікувався порожній рядок після визначень');
    let line = text.slice(pos, end);
    if (line.endsWith('\r')) line = line.slice(0, -1);
    pos = end + 1;
    if (line.includes("\r")) fail('некоректний перенос рядка');
    if (!line) break;
    const match = /^([#@])([1-9][0-9]*)=([\s\S]*)$/.exec(line);
    if (!match) fail('некоректне визначення');
    const [, type, id, raw] = match;
    const map = type === '#' ? shapes : aliases;
    if (map.has(id)) fail(`повторний код ${type}${id}`);
    if (type === '@') {
      if (!quoted.test(raw)) fail('визначення рядка має містити літерал JSON');
      aliases.set(id, JSON.parse(raw));
    } else {
      const shape = parseJson(raw);
      if (!Array.isArray(shape) || !shape.length || shape.some(key => typeof key !== 'string') || new Set(shape).size !== shape.length) {
        fail('форма має бути непорожнім списком унікальних рядкових ключів');
      }
      shapes.set(id, shape);
    }
  }
  return writeJson(parseJson(text.slice(pos), { aliases, shapes, extended: true }));
}

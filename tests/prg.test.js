import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { prg, prgFromJson, prgToJson } from '../index.js';

test('PRG1 зберігає точність чисел і Unicode', () => {
  const json = '{"ключ":"повторення","інше":"повторення","число":123456789012345678901234567890,"масив":[true,null,{},[]]}';
  assert.equal(prgToJson(prgFromJson(json)), json);
  assert.match(prgFromJson(json), /^PRG1\n/);
  const encoded = prg.enc(json);
  assert.equal(String(encoded), prgFromJson(json));
  assert.equal(prg.dec(encoded), json);
});

test('PRG1 відхиляє невідомі коди та некоректний JSON', () => {
  assert.throws(() => prgToJson('PRG1\n\n=@1'), SyntaxError);
  assert.throws(() => prgFromJson('{'), SyntaxError);
});

test('prg.enc().file() записує PRG1 у файл і прибирає тимчасові файли', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'aprog-prg-test-'));
  const filename = join(directory, 'document.prg');
  const uppercase = join(directory, 'uppercase.PRG');
  const json = '{"проєкт":"Київ"}';
  try {
    const encoded = prg.enc(json);
    assert.equal(await encoded.file(join(directory, 'document')), String(encoded));
    assert.equal(prg.dec(await readFile(filename, 'utf8')), json);
    assert.equal(await encoded.file(filename), String(encoded));
    assert.equal(await encoded.file(uppercase), String(encoded));
    assert.equal(prg.dec(await readFile(uppercase, 'utf8')), json);
    assert.equal(await prg.file(filename).dec(), json);
    await assert.rejects(prg.file(join(directory, 'missing.prg')).dec(), { code: 'ENOENT' });
    await assert.rejects(encoded.file(join(directory, 'missing', 'document')));
    assert.deepEqual((await readdir(directory)).sort(), ['document.prg', 'uppercase.PRG']);
    await writeFile(filename, Buffer.from([0xff]));
    await assert.rejects(prg.file(filename).dec(), TypeError);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('prg.file().dec() читає вибраний файл або URL у браузері', async (context) => {
  const json = '{"місто":"Київ"}';
  const encoded = String(prg.enc(json));
  const selected = new File([encoded], 'місто.prg');
  assert.equal(await prg.file(selected).dec(), json);

  const fetch = context.mock.method(globalThis, 'fetch', async (url) =>
    url === 'path/місто.prg' ? new Response(encoded) : new Response(null, { status: 404 }));
  globalThis.document = {};
  try {
    assert.equal(await prg.file('path/місто.prg').dec(), json);
    await assert.rejects(prg.file('missing.prg').dec(), /HTTP 404/);
    assert.equal(fetch.mock.callCount(), 2);
  } finally {
    delete globalThis.document;
  }
});

test('prg.enc().file() передає браузеру ім’я та вміст файла', async (context) => {
  let blob;
  let downloaded;
  const link = { click() { downloaded = this.download; } };
  const document = {
    createElement: () => link,
    body: { appendChild() {}, removeChild() {} },
  };
  const createUrl = context.mock.method(URL, 'createObjectURL', (value) => {
    blob = value;
    return 'blob:prg-test';
  });
  const revokeUrl = context.mock.method(URL, 'revokeObjectURL', () => {});
  context.mock.method(console, 'log', () => {});
  globalThis.document = document;
  try {
    const encoded = await prg.enc('{"місто":"Київ"}').file('місто');
    assert.equal(downloaded, 'місто.prg');
    assert.equal(await blob.text(), encoded);
    assert.equal(createUrl.mock.callCount(), 1);
    assert.equal(revokeUrl.mock.callCount(), 1);
  } finally {
    delete globalThis.document;
  }
});

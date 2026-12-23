import test from 'node:test';
import assert from 'node:assert/strict';
import { hasExtension } from './file-type.js';

test('checks the last extension, ignoring case', () => {
  for (const name of ['a.txt', 'A.TXT', 'my.setup.diff']) assert.ok(hasExtension(name, ['txt', 'diff']), name);
  for (const name of ['setup', 'txt', 'a.txt.exe', 'a.diff ', 'a.']) assert.ok(!hasExtension(name, ['txt', 'diff']), name);
  assert.ok(!hasExtension('a.diff', ['txt']));
});

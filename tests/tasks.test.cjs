const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { JSDOM } = require('jsdom');

function openApp(initial, storageQuota = 100000) {
  const dom = new JSDOM(fs.readFileSync('index.html', 'utf8'), {
    url: 'https://example.test/', runScripts: 'outside-only', storageQuota,
  });
  const { window } = dom;
  if (initial !== undefined) window.localStorage.setItem('tasks', initial);
  vm.runInContext(fs.readFileSync('index.js', 'utf8'), dom.getInternalVMContext(), {
    filename: path.resolve('index.js'),
  });
  const find = (selector) => window.document.querySelector(selector);
  const names = () => Array.from(window.getTasksFromDOM());
  const saved = () => window.localStorage.getItem('tasks');
  function add(text) {
    find('input').value = text;
    find('form').requestSubmit();
  }
  return { window, find, add, names, saved };
}

test('loadTasks accepts an empty list and rejects malformed records', () => {
  for (const raw of [undefined, '{', '{}', '[1]', '["  "]']) {
    assert.equal(openApp(raw).names().length, 6);
  }
  assert.deepEqual(openApp('[]').names(), []);
});

test('createItem clones a fresh template and renders markup as text', () => {
  const { window } = openApp();
  const task = window.createItem('<img src=x>');
  assert.equal(task.querySelector('span').textContent, '<img src=x>');
  assert.equal(task.querySelector('img'), null);
  assert.notEqual(task, window.createItem('other'));
});

test('add, copy, delete and reload preserve order and empty state', () => {
  const app = openApp('["First"]');
  app.add('   ');
  assert.deepEqual(app.names(), ['First']);
  app.add('  Second ');
  assert.equal(app.find('input').value, '');
  app.find('li:last-child [aria-label="Копировать"]').click();
  assert.deepEqual(openApp(app.saved()).names(), ['First', 'Second', 'First']);
  app.find('li:last-child [aria-label="Удалить"]').click();
  assert.deepEqual(JSON.parse(app.saved()), ['First', 'Second']);
  app.find('[aria-label="Удалить"]').click();
  app.find('[aria-label="Удалить"]').click();
  assert.deepEqual(openApp(app.saved()).names(), []);
});

test('edit focuses the item, commits on blur, and rejects blank text', () => {
  const app = openApp('["One"]');
  const text = app.find('li span');
  const edit = app.find('[aria-label="Редактировать"]');
  edit.click();
  assert.equal(text.getAttribute('contenteditable'), 'true');
  assert.equal(app.window.document.activeElement, text);
  text.textContent = 'Two';
  text.blur();
  assert.equal(text.getAttribute('contenteditable'), 'false');
  assert.deepEqual(openApp(app.saved()).names(), ['Two']);
  edit.click();
  text.textContent = '  ';
  text.blur();
  assert.deepEqual(app.names(), ['Two']);
  edit.click();
  text.textContent = 'Three';
  text.dispatchEvent(new app.window.KeyboardEvent('keydown', { key: 'Enter' }));
  assert.deepEqual(JSON.parse(app.saved()), ['Three']);
});

test('storage quota errors leave the list usable and show a notice', () => {
  const app = openApp(undefined, 1);
  app.add('Test');
  assert.equal(app.names()[0], 'Test');
  assert.ok(app.find('[role="status"]').textContent);
});

test('pasting replaces the selected text with literal characters, without markup', () => {
  const app = openApp('["Original"]');
  const text = app.find('li span');
  app.find('[aria-label="Редактировать"]').click();
  const selection = app.window.getSelection();
  selection.selectAllChildren(text);
  const event = new app.window.Event('paste', { cancelable: true });
  Object.defineProperty(event, 'clipboardData', { value: { getData: () => '<i>Text</i>\nend' } });
  text.dispatchEvent(event);
  assert.equal(event.defaultPrevented, true);
  assert.equal(text.querySelector('i'), null);
  const drop = new app.window.Event('drop', { cancelable: true });
  text.dispatchEvent(drop);
  assert.equal(drop.defaultPrevented, true);
  text.blur();
  assert.deepEqual(JSON.parse(app.saved()), ['<i>Text</i> end']);
});

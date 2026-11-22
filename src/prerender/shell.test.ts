import { findUnstyledClasses, injectIntoShell } from './shell';

const TEMPLATE = `<!doctype html><html><head>
<meta charset="UTF-8" />
<!--shell-head:start--><title>Generic</title><!--shell-head:end-->
<link rel="stylesheet" href="/assets/index.css" />
</head><body><div id="root"></div><script type="module" src="/assets/index.js"></script></body></html>`;

test('swaps the generic head for the page head and fills #root', () => {
  const html = injectIntoShell(TEMPLATE, {
    head: '<title>Home</title>',
    body: '<main>Hello</main>',
  });
  expect(html).toContain('<title>Home</title>');
  expect(html).not.toContain('Generic');
  expect(html).not.toContain('shell-head');
  expect(html).toContain('<div id="root"><main>Hello</main></div>');
  expect(html).toContain('<link rel="stylesheet" href="/assets/index.css" />');
});

test('leaves dollar sequences in the markup untouched', () => {
  const html = injectIntoShell(TEMPLATE, { head: '', body: '<p>$& and $1</p>' });
  expect(html).toContain('<p>$& and $1</p>');
});

test('refuses a template without the head markers', () => {
  expect(() =>
    injectIntoShell('<html><body><div id="root"></div></body></html>', { head: '', body: '' }),
  ).toThrow(/shell-head/);
});

test('refuses a template without exactly one empty root', () => {
  const noRoot = TEMPLATE.replace('<div id="root"></div>', '');
  expect(() => injectIntoShell(noRoot, { head: '', body: '' })).toThrow(/#?root/);
});

test('reports classes the stylesheet does not define', () => {
  const css = '._card_a1b2c{color:red}._card-title_x{color:blue}';
  const html = '<div class="_card_a1b2c _ghost_zz"><h3 class="_card_a1b2c-x">x</h3></div>';
  expect(findUnstyledClasses(html, css)).toEqual(['_card_a1b2c-x', '_ghost_zz']);
});

test('finds nothing missing when every class is defined', () => {
  expect(findUnstyledClasses('<p class="a b">x</p>', '.a{}.b:hover{}')).toEqual([]);
});

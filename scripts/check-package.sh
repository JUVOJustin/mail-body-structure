#!/bin/sh
set -eu

archive=$(realpath "$1")
consumer=$(mktemp -d)
trap 'rm -rf "$consumer"' EXIT
cd "$consumer"
npm install --no-audit --no-fund --no-package-lock "$archive"
node --input-type=module <<'JS'
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { annotateMailBody, compactMailText, parseEmailBody, readMailDirectives, stripMailAnnotations, writeMailDirectives } from 'mail-body-structure';
import { parseHtmlEmailBody } from 'mail-body-structure/html';
import { parseMailBody, quoteMailBody, renderMailBody } from 'mail-body-structure/body';
import { parseHtmlMailBody } from 'mail-body-structure/body/html';
import { parseMarkdownMailBody } from 'mail-body-structure/body/markdown';
import { parseTextMailBody } from 'mail-body-structure/body/text';
import { mentionFromLink } from 'mail-body-structure/mentions';

assert.equal(parseEmailBody('Ready.').children[0].value, 'Ready.');
const signed = 'Ready.\n-- \nJuniper desk';
const annotated = annotateMailBody(signed, parseEmailBody(signed).children);
assert.equal(annotated, 'Ready.\n:::signature\n-- \nJuniper desk\n:::');
assert.equal(stripMailAnnotations(annotated), signed);
assert.equal(annotateMailBody(signed, parseEmailBody(signed).children, { omitHidden: true }), 'Ready.\n');
const reply = 'Yes.\n\nOn Tue, 4 Mar 2025 at 09:12, Pip Ward <pip@harbor.example> wrote:\n> Is Friday fine?\n';
const [, history] = parseEmailBody(reply).children;
assert.equal(history.quoted[0].header.from.mailbox, 'pip@harbor.example');
assert.equal(parseEmailBody(reply, { history: { nested: false } }).children[1].quoted, undefined);
const directives = writeMailDirectives(reply, parseEmailBody(reply).children);
assert.ok(!directives.includes('pip@harbor.example'));
const restored = readMailDirectives(reply, directives);
assert.equal(compactMailText(reply, restored), 'Yes.');
assert.equal(writeMailDirectives(reply, restored), directives);
assert.equal(readMailDirectives(reply, directives.slice(0, -1)), undefined);
const nested = annotateMailBody(reply, parseEmailBody(reply).children);
assert.match(nested, /^::::history\n:::mail\{from="pip@harbor\.example"\}\n/m);
assert.equal(stripMailAnnotations(nested), reply);
assert.match(annotateMailBody(reply, parseEmailBody(reply).children, { nested: false }), /^:::history\nOn Tue/m);
const passedOn = 'Can you take this one?\n\n---------- Forwarded message ---------\nFrom: Pip Ward <pip@harbor.example>\nDate: Tue, 4 Mar 2025 at 09:12\nSubject: Crane\nTo: Ada Lind <ada@quarry.example>\n\nFriday works for us.\n';
const [note] = parseEmailBody(passedOn).children;
assert.equal(note.type, 'message');
assert.equal(note.quoted[0].kind, 'forward');
assert.equal(note.quoted[0].header.from.mailbox, 'pip@harbor.example');
assert.equal(parseEmailBody(passedOn, { history: { nested: false } }).children[0].quoted, undefined);
const forwarded = annotateMailBody(passedOn, parseEmailBody(passedOn).children);
assert.match(forwarded, /^:::mail\{from="pip@harbor\.example" kind="forward"\}\n-{10} Forwarded/m);
assert.equal(stripMailAnnotations(forwarded), passedOn);
assert.equal(stripMailAnnotations(annotateMailBody(passedOn, parseEmailBody(passedOn).children, { omitHidden: true })), passedOn);
const card = 'Kind regards\nAda Lind\nQuarry Tools\nMill Lane 12\n40210 Northport\n+49 211 555 0147\nada@quarry.example\n\nOffice hours:\n**Monday - Friday 10:00 – 14:00**\n';
const own = `Thanks, that works.\n\n${card}\nOn Mon, 3 Mar 2025 at 09:12, Ada Lind <ada@quarry.example> wrote:\n${`The pump is ready.\n\n${card}`.split('\n').map(row => (row ? `> ${row}` : '>')).join('\n')}\n`;
const evidence = options => parseEmailBody(own, { from: 'ada@quarry.example', ...options }).children.map(section => section.signatureEvidence);
assert.ok(evidence().includes('recurring'));
assert.ok(!evidence({ history: { evidence: false } }).includes('recurring'));
assert.deepEqual(mentionFromLink('@Robin', 'mailto:robin@example.test'), { kind: 'mailbox', address: 'robin@example.test' });
const parsed = parseHtmlEmailBody('<p>Ready.</p><div class="moz-signature">Juniper desk</div>');
assert.deepEqual(parsed.document.children.map(node => node.type), ['message', 'signature']);
const table = parseMailBody({ format: 'markdown', value: '| Bay | Tide |\n| --- | --- |\n| West | High |' });
assert.match(renderMailBody(table), /<table>/);
assert.match(renderMailBody(quoteMailBody(table), { format: 'text' }), /> West \| High/);
assert.deepEqual(parseTextMailBody('Ready.\n-- \nJuniper desk'), parseMailBody({ format: 'text', value: 'Ready.\n-- \nJuniper desk' }));
assert.deepEqual(parseHtmlMailBody('<p>Ready.</p>'), parseMailBody({ format: 'html', value: '<p>Ready.</p>' }));
assert.deepEqual(parseMarkdownMailBody('*Ready.*'), parseMailBody({ format: 'markdown', value: '*Ready.*' }));
assert.equal(renderMailBody(parseHtmlMailBody('<p><b>Ready</b></p><div class="moz-signature"><p>Desk</p></div>'), { format: 'markdown' }), '**Ready**\n\n-- \nDesk');
assert.equal(renderMailBody(parseHtmlMailBody('<p><img src="https://files.example/a.png" alt="A" width="100"></p>'), { format: 'markdown', renderElement: (el) => el.tag === 'img' ? `![${el.attributes?.alt}](${el.attributes?.src} "size=${el.attributes?.width}xauto")` : undefined }), '![A](https://files.example/a.png "size=100xauto")');
assert.equal(renderMailBody(parseHtmlMailBody('<a href="javascript:alert(1)">Open</a>'), { format: 'markdown' }), 'Open');
assert.equal(renderMailBody(parseHtmlMailBody('<img src="javascript:alert(1)" alt="Pic">'), { format: 'markdown' }), 'Pic');
assert.equal(renderMailBody(parseHtmlMailBody('<a href="https://other.example/">https://portal.example/</a>', { suspiciousLinks: 'remove' }), { format: 'markdown' }), 'https\\://portal.example/');
assert.equal(renderMailBody(parseTextMailBody('Ready.\n> *quoted*'), { format: 'markdown' }), 'Ready.\n\n> \\*quoted\\*');
const require = createRequire(import.meta.url);
const wasmModule = new WebAssembly.Module(readFileSync(require.resolve('mail-body-structure/mail.wasm')));
assert.deepEqual(WebAssembly.Module.imports(wasmModule), [{ kind: 'function', module: 'env', name: 'mail_result' }]);
JS

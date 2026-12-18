#!/bin/sh
set -eu

archive=$(realpath "$1")
consumer=$(mktemp -d)
trap 'rm -rf "$consumer"' EXIT
cd "$consumer"
npm install --no-audit --no-fund --no-package-lock "$archive"
node --input-type=module <<'JS'
import assert from 'node:assert/strict';
import { annotateMailBody, compactMailText, parseEmailBody, readMailDirectives, stripMailAnnotations, writeMailDirectives } from 'mail-body-structure';
import { parseHtmlEmailBody } from 'mail-body-structure/html';
import { parseMailBody, quoteMailBody, renderMailBody } from 'mail-body-structure/body';
import { mentionFromLink } from 'mail-body-structure/mentions';
import { destinationTarget, htmlMailMarkdown, isSafeMarkdown, isUnsafeTarget, textAngleBrackets, textMailMarkdown, unsafeTargetPlugin } from 'mail-body-structure/markdown';
import { marked } from 'marked';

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
assert.equal(htmlMailMarkdown('<table><tr><td><b>Ready</b> <img src="cid:%3Cplan%3E" alt="Plan"></td></tr></table>', { contentImage: id => `/files/${id}` }), '**Ready** ![Plan](/files/plan)');
assert.equal(textMailMarkdown('Ready.\n> *quoted*'), 'Ready.\n\n> \\*quoted\\*');
for (const html of ['<a href="javascript&colon;alert(1)">x</a>', '<a href="java&Tab;script:x">x</a>', '<a href="&Tab;javascript:x">x</a>', '<a href="javascript&NewLine;:x">x</a>', '<a href="data&colon;text/html,x">x</a>', '<a href="javascript&amp;colon;alert(1)">x</a>']) {
  assert.equal(htmlMailMarkdown(html, { clean: { urls: true } }), 'x');
}
assert.equal(htmlMailMarkdown('<img src="javascript&colon;x" alt="i">'), 'i');
assert.equal(htmlMailMarkdown('<span src="javascript:x">s</span>', { tagOverrides: { span: 'img' } }), '![]()s');
const kept = htmlMailMarkdown('<a href="https://ok.example/?a=1&amp;colon;b">q</a>');
assert.equal(kept, '[q](https://ok.example/?a=1&amp;colon;b)');
assert.match(marked.parse(kept), /href="https:\/\/ok\.example\/\?a=1&amp;colon;b"/);
assert.ok(isUnsafeTarget('jav&#x61;script&colon;x'));
for (const markdown of [htmlMailMarkdown('<a href="https://a.example/&#10;&#10;[y](javascript:alert(1))">x</a>'), htmlMailMarkdown('<p>https://a.example/&lt;img src=x onerror=alert(1)&gt;</p>'), textMailMarkdown('www.a.example/<img src=x onerror=alert(1)>'), htmlMailMarkdown('<img src="cid:p@x" alt="a">', { contentImage: () => '/f\n\n[y](javascript:x)' })]) {
  const rendered = marked.parse(markdown);
  assert.doesNotMatch(rendered, /href="javascript|src="javascript|<img src=x/, markdown);
}
assert.equal(destinationTarget('/a b\nc'), '/a%20bc');
assert.equal(isSafeMarkdown('[x](javascript:y)'), false);
assert.equal(typeof textAngleBrackets().restore, 'function');
const ticket = textMailMarkdown('Ticket: https://a.example/t/1][Open ticket](javascript:alert(1)) \u201chttps://a.example/q\u201d');
for (const gfm of [true, false]) {
  const rendered = marked.parse(ticket, { gfm });
  assert.doesNotMatch(rendered, /href="javascript/);
  assert.match(rendered, /<a href="https:\/\/a\.example\/t\/1">/);
  assert.match(rendered, /<a href="https:\/\/a\.example\/q">/);
}
assert.equal(isSafeMarkdown('<body onload=alert(1)>'), false);
assert.equal(isSafeMarkdown('>'.repeat(2500) + 'a'), false);
assert.equal(htmlMailMarkdown('<p>&#xE000;&#xE001;x</p>'), '\ue000\ue001x');
assert.match(marked.parse(textMailMarkdown('Link <https://a.example/x>')), /^<p>Link &lt;<a href="https:\/\/a\.example\/x">https:\/\/a\.example\/x<\/a>&gt;<\/p>/);
assert.match(marked.parse(textMailMarkdown('see https://a.example/x<br')), /^<p>see <a href="https:\/\/a\.example\/x">https:\/\/a\.example\/x<\/a>&lt;br<\/p>/);
assert.equal(isUnsafeTarget('javascript:alert(1)'), true);
assert.equal(typeof unsafeTargetPlugin, 'function');
assert.equal(htmlMailMarkdown('<a href="javascript:alert(1)">Open</a>'), 'Open');
JS

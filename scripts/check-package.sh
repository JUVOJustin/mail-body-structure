#!/bin/sh
set -eu

archive=$(realpath "$1")
consumer=$(mktemp -d)
trap 'rm -rf "$consumer"' EXIT
cd "$consumer"
npm install --no-audit --no-fund --no-package-lock "$archive"
node --input-type=module <<'JS'
import assert from 'node:assert/strict';
import { parseEmailBody } from 'mail-body-structure';
import { parseHtmlEmailBody } from 'mail-body-structure/html';
import { mentionFromLink } from 'mail-body-structure/mentions';

assert.equal(parseEmailBody('Ready.').children[0].value, 'Ready.');
assert.deepEqual(mentionFromLink('@Robin', 'mailto:robin@example.test'), { kind: 'mailbox', address: 'robin@example.test' });
const parsed = parseHtmlEmailBody('<p>Ready.</p><div class="moz-signature">Juniper desk</div>');
assert.deepEqual(parsed.document.children.map(node => node.type), ['message', 'signature']);
JS

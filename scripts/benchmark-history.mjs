import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

// Nested history: what it finds and what it costs, on invented bodies and optionally on a
// local file of messages. Build first, then run:
//
//   node scripts/benchmark-history.mjs ./dist [messages.json]
//
// `messages.json` is an array of `{ "body": "…", "from": "…" }`. Only counts and timings are
// printed, never text, so the file can hold real mail that stays on the machine.
const [directory, messagesFile] = process.argv.slice(2);

if (!directory) {
  throw new Error("Provide the dist directory.");
}

const { parseEmailBody, annotateMailBody, stripMailAnnotations } = await import(
  pathToFileURL(path.resolve(directory, "index.js")).href
);

const header = (i) => [
  `**Von:** Sender ${i} <sender${i}@harbor.example>`,
  "**Gesendet:** Dienstag, 4. März 2025 09:12",
  "**An:** Kiln Desk <desk@kiln.example>",
  `**Betreff:** AW: Tor ${i}`,
  "",
];

const card = (i) => [
  "Mit freundlichen Grüßen",
  "",
  `Sender ${i}`,
  "Harbor GmbH",
  "Pier 4",
  "20457 Northport",
  "Tel.: +49 40 555 0199",
  `sender${i}@harbor.example`,
  "",
];

const text = (rows) =>
  Array.from(
    { length: rows },
    (_, k) => `Zeile ${k + 1}: Das Tor ist bis sechs Uhr offen.`
  );

// A chain of header blocks, as Outlook quotes it. With `senders`, that many people take
// turns, so each mail is read with the older mails of its sender.
const chain = (mails, rows, senders = mails) =>
  [
    "Passt, danke.",
    "",
    ...Array.from({ length: mails }, (_, i) => [
      ...header((i % senders) + 1),
      ...text(rows),
      "",
      ...card((i % senders) + 1),
    ]).flat(),
  ].join("\n");

// A mail that is passed on below a note, with its sender's card.
const forward = [
  "Bitte übernehmen.",
  "",
  "---------- Forwarded message ---------",
  "From: Sender 1 <sender1@harbor.example>",
  "Date: Tue, 4 Mar 2025 at 09:12",
  "Subject: Tor 1",
  "To: Kiln Desk <desk@kiln.example>",
  "",
  ...text(8),
  "",
  ...card(1),
].join("\n");

// Replies that quote each other with one more marker per level.
const markers = (levels) => {
  const rows = ["Thanks, Friday it is.", ""];

  for (let level = 0; level < levels; level += 1) {
    const prefix = "> ".repeat(level);

    rows.push(
      `${prefix}On Tue, 4 Mar 2025 at 09:${10 + level}, Sender ${level} <sender${level}@harbor.example> wrote:`,
      `${prefix}> Is Friday fine?`,
      `${prefix}>`,
      `${prefix}> -- `,
      `${prefix}> Sender ${level}`,
      `${prefix}> Harbor Ltd`,
      `${prefix}>`
    );
  }

  return rows.join("\n");
};

const fixtures = [
  ["no history", "The lamps are ready.\n\nWe can collect them tomorrow."],
  ["one quoted mail", markers(1)],
  ["five quote levels", markers(5)],
  ["chain of 6 header blocks", chain(6, 8)],
  ["chain of 6, two senders in turn", chain(6, 8, 2)],
  ["forwarded mail below a note", forward],
  ["2,000 lines, chain of 32, 8 levels", chain(32, 48)],
  ["2,000 lines, chain of 32, 32 levels", chain(32, 48), 32],
  ["2,000 lines, 32 mails of two senders", chain(32, 48, 2), 32],
  ["chain of 60 header blocks, 32 levels", chain(60, 4), 32],
];

const flat = { history: { nested: false } };

const quotedMails = (sections) =>
  sections.flatMap((section) =>
    (section.quoted ?? []).flatMap((mail) => [
      mail,
      ...quotedMails(mail.children),
    ])
  );

const outline = ({ end, signatureEvidence, start, type }) =>
  `${type}:${start}:${end}:${signatureEvidence ?? ""}`;

// The tree hangs below the sections: without it they are the same, and the annotated text
// comes off exactly.
const consistent = (body, options) => {
  const nested = parseEmailBody(body, options).children;
  const without = parseEmailBody(body, { ...options, ...flat }).children;

  return (
    nested.map(outline).join(",") === without.map(outline).join(",") &&
    stripMailAnnotations(annotateMailBody(body, nested)) === body
  );
};

const milliseconds = (run, rounds) => {
  const times = [];

  for (let round = 0; round < rounds; round += 1) {
    const started = performance.now();

    run();
    times.push(performance.now() - started);
  }

  return times.toSorted((a, b) => a - b)[Math.floor(rounds / 2)];
};

console.log("Invented bodies (median of 30 runs, ms)");

for (const [name, body, maxDepth] of fixtures) {
  const options = maxDepth ? { history: { maxDepth } } : {};
  const mails = quotedMails(parseEmailBody(body, options).children);
  const deepest = Math.max(0, ...mails.map(({ depth }) => depth));
  const withoutTree = milliseconds(() => parseEmailBody(body, flat), 30);
  const withTree = milliseconds(() => parseEmailBody(body, options), 30);

  console.log(
    [
      name.padEnd(38),
      `lines ${String(body.split("\n").length).padStart(5)}`,
      `mails ${String(mails.length).padStart(2)}`,
      `depth ${String(deepest).padStart(2)}`,
      `flat ${withoutTree.toFixed(2).padStart(6)}`,
      `nested ${withTree.toFixed(2).padStart(6)}`,
      consistent(body, options) ? "consistent" : "INCONSISTENT",
    ].join("  ")
  );
}

const quantile = (sorted, share) =>
  sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))];

const summary = (times) => {
  const sorted = times.toSorted((a, b) => a - b);
  let sum = 0;

  for (const time of sorted) {
    sum += time;
  }

  return {
    max: quantile(sorted, 1).toFixed(2),
    mean: (sum / sorted.length).toFixed(3),
    p50: quantile(sorted, 0.5).toFixed(2),
    p90: quantile(sorted, 0.9).toFixed(2),
    p99: quantile(sorted, 0.99).toFixed(2),
  };
};

if (messagesFile) {
  const messages = JSON.parse(readFileSync(messagesFile, "utf-8"));
  const counts = { inconsistent: 0, mails: 0, messages: 0, withHistory: 0 };
  const formats = {};
  const senders = {};
  const withoutTree = [];
  const withTree = [];

  for (const { body, from } of messages) {
    const options = from ? { from } : {};
    let started = performance.now();

    parseEmailBody(body, { ...options, ...flat });
    withoutTree.push(performance.now() - started);
    started = performance.now();

    const { children } = parseEmailBody(body, options);

    withTree.push(performance.now() - started);

    const mails = quotedMails(children);

    counts.messages += 1;
    counts.mails += mails.length;
    counts.withHistory += mails.length ? 1 : 0;
    counts.inconsistent += consistent(body, options) ? 0 : 1;

    for (const { header: introduced } of mails) {
      const format = introduced?.format ?? "none";
      const sender = introduced?.from;
      const named = sender?.name ? "name" : "";
      const known = `${named}${sender?.mailbox ? "+mailbox" : ""}` || "none";

      formats[format] = (formats[format] ?? 0) + 1;
      senders[known] = (senders[known] ?? 0) + 1;
    }
  }

  console.log(
    `\n${path.basename(messagesFile)} (each message parsed once, ms)`
  );
  console.log(
    JSON.stringify(
      {
        ...counts,
        flat: summary(withoutTree),
        formats,
        nested: summary(withTree),
        senders,
      },
      null,
      1
    )
  );
}

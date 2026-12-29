import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const [baselineDirectory, candidateDirectory, filter = ""] =
  process.argv.slice(2);

if (!baselineDirectory || !candidateDirectory) {
  throw new Error("Provide the baseline and candidate dist directories.");
}

const [baseline, candidate] = await Promise.all(
  [baselineDirectory, candidateDirectory].map(
    (directory) =>
      import(pathToFileURL(path.resolve(directory, "index.js")).href)
  )
);

const formats = ["html", "text", "markdown", "mail-markdown"];
const fixtures = path.resolve(import.meta.dirname, "../test/fixtures");
const sources = new Set();

for (const file of readdirSync(fixtures)) {
  if (file.endsWith(".json")) {
    JSON.parse(
      readFileSync(path.join(fixtures, file), "utf-8"),
      (_key, value) => {
        if (String(value) === value && value.length > 8) {
          sources.add(value);
        }

        return value;
      }
    );
  }
}

const everyOutput = (library, source) => {
  const outputs = [
    library.parseEmailBody(source),
    library.parseHtmlEmailBody(source),
    library.htmlMailStructure(source),
  ];

  for (const format of formats) {
    const document = library.parseMailBody(source, { format });
    outputs.push(document, library.quoteMailBody(document));

    for (const target of formats) {
      outputs.push(library.renderMailBody(document, { format: target }));
    }
  }

  return JSON.stringify(outputs);
};

let differences = 0;

if (!filter) {
  for (const source of sources) {
    if (everyOutput(baseline, source) !== everyOutput(candidate, source)) {
      differences += 1;

      if (differences <= 5) {
        process.stdout.write(
          `different: ${JSON.stringify(source.slice(0, 300))}\n`
        );
      }
    }
  }

  process.stdout.write(`${sources.size} sources, ${differences} different\n`);
}

const card =
  "Viele Grüße\nAda Lind\nLeitung Werkstatt\nHarbor GmbH\nHafenstraße 12, 12345 Teststadt\nTel.: +49 30 1234567\nada@harbor.example\nhttps://harbor.example\n";

const paragraph =
  '<p>Der Prüfstand <b>läuft</b> seit <a href="https://x.example/a">gestern</a>, siehe https://y.example/b_c und bob@y.example.</p>';

const shortHtml = `<div>Hallo Bo,<br><br>der Termin passt, siehe <a href="https://x.example/a">Plan</a>.<br><br></div><div>${card.replaceAll("\n", "<br>")}</div>`;

const cell = (text) =>
  `<td style="padding:0;font-family:Arial,sans-serif" align="left"><span style="color:#333">${text}</span></td>`;

const newsletter = `<html><head><style>${"p.a{margin:0;color:#111}\n".repeat(200)}</style></head><body>${Array.from(
  { length: 150 },
  (_, i) =>
    `<table width="100%" cellpadding="0" class="row${i}"><tbody><tr>${cell(`<img src="https://img.example/${i}.png" alt="Bild ${i}" width="40">`)}${cell(`Angebot ${i} mit <a href="https://shop.example/p/${i}?utm=1">Details</a> &amp; mehr`)}</tr></tbody></table>`
).join("")}</body></html>`;

const replies = (depth) => {
  let body = paragraph;

  for (let i = 0; i < depth; i += 1) {
    body = `<div>Antwort ${i}<br><br>${card.replaceAll("\n", "<br>")}</div><div class="gmail_quote"><div class="gmail_attr">On Mon, 3 Mar 2025 at 10:00, Bo &lt;bo@x.example&gt; wrote:<br></div><blockquote class="gmail_quote">${body}${paragraph.repeat(3)}</blockquote></div>`;
  }

  return body;
};

const textThread = Array.from({ length: 40 }, (_, i) =>
  `Hallo Bo,\n\ndas ist Absatz ${i} mit https://x.example/${i} und etwas Text.\n\n${card}\nAm 03.03.2025 um 10:00 schrieb Bo <bo@x.example>:`
    .split("\n")
    .map((line) => `${">".repeat(Math.min(i, 12))} ${line}`.trimStart())
    .join("\n")
).join("\n");

const invitation = JSON.parse(
  readFileSync(path.join(fixtures, "invitations.json"), "utf-8")
).find(({ name }) => name === "original: a Google Calendar invitation");

const parsing = (value, format) => (library) => () =>
  library.parseMailBody(value, { format });

const rendering = (value, format) => (library) => {
  const document = library.parseMailBody(value, { format: "html" });

  return () => library.renderMailBody(document, { format });
};

const threaded = (library) => {
  const messages = Array.from({ length: 40 }, (_, i) => ({
    body: `Nachricht ${i} über Los ${i % 7}.\n\n${card}`,
    from: "ada@harbor.example",
    id: String(i),
  }));

  const threads = library.createMailThreads(messages);

  return () => {
    for (const [i, thread] of threads.entries()) {
      library.parseEmailBody(messages[i].body, { thread });
    }
  };
};

const prose = paragraph.repeat(700);

const stored = baseline.renderMailBody(
  baseline.parseMailBody(replies(12), { format: "html" }),
  { format: "mail-markdown" }
);

const workloads = Object.entries({
  "html short": parsing(shortHtml, "html"),
  "html invitation": parsing(invitation.source, "html"),
  "html newsletter 65K": parsing(newsletter, "html"),
  "html prose 80K": parsing(prose, "html"),
  "html replies x12": parsing(replies(12), "html"),
  "html replies x40": parsing(replies(40), "html"),
  "text thread x40": parsing(textThread, "text"),
  "markdown thread": parsing(textThread, "markdown"),
  "mail-markdown thread": parsing(stored, "mail-markdown"),
  "sections short": (library) => () =>
    library.parseEmailBody(`Passt.\n\n${card}`),
  "sections thread x40": (library) => () => library.parseEmailBody(textThread),
  "sections html x12": (library) => () =>
    library.parseHtmlEmailBody(replies(12)),
  "sections of 40 mails": threaded,
  "render html": rendering(prose, "html"),
  "render text": rendering(prose, "text"),
  "render markdown": rendering(prose, "markdown"),
  "render mail-markdown": rendering(prose, "mail-markdown"),
  quote: (library) => {
    const document = library.parseMailBody(replies(12), { format: "html" });

    return () => library.quoteMailBody(document);
  },
}).filter(([name]) => name.includes(filter));

const measure = (run, cycles) => {
  const started = performance.now();

  for (let i = 0; i < cycles; i += 1) {
    run();
  }

  return (performance.now() - started) / cycles;
};

const median = (values) =>
  values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];

process.stdout.write("workload\tbaseline ms\tcandidate ms\tpaired delta\n");

for (const [name, prepare] of workloads) {
  const before = prepare(baseline);
  const after = prepare(candidate);
  measure(before, 3);
  measure(after, 3);
  const cycles = Math.max(1, Math.ceil(25 / measure(before, 2)));
  const samples = [];

  for (let round = 0; round < 15; round += 1) {
    if (round % 2) {
      const right = measure(after, cycles);
      samples.push([measure(before, cycles), right]);
    } else {
      samples.push([measure(before, cycles), measure(after, cycles)]);
    }
  }

  const delta = median(samples.map(([left, right]) => right / left - 1));
  process.stdout.write(
    `${name}\t${median(samples.map(([left]) => left)).toFixed(3)}\t${median(samples.map(([, right]) => right)).toFixed(3)}\t${(100 * delta).toFixed(1)}%\n`
  );
}

if (differences) {
  process.exitCode = 1;
}

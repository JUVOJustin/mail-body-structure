import { spawnSync } from "node:child_process";
import path from "node:path";
import { pathToFileURL } from "node:url";

const card = [
  "Mit freundlichen Grüßen",
  "Anna Beispiel",
  "Projektleitung",
  "Beispiel Werkstatt GmbH",
  "Musterweg 12, 12345 Teststadt",
  "Tel.: +49 30 1234567",
  "anna@beispiel-werkstatt.example",
  "",
  "Geschäftsführer: Jonas Muster",
  "Amtsgericht Teststadt, HRB 12345",
  "",
  "Diese E-Mail kann vertrauliche Informationen enthalten. Wenn Sie nicht der richtige Adressat sind, informieren Sie bitte den Absender und löschen Sie diese Nachricht.",
];

const mail = [
  "Hallo Jonas,",
  "",
  "die Unterlagen sind angekommen. Können wir am Freitag darüber sprechen?",
  "",
  ...card,
];

const reply = [
  ...mail,
  "",
  "Von: Jonas Muster <jonas@muster.example>",
  "Gesendet: Dienstag, 4. März 2025 09:12",
  "An: Anna Beispiel <anna@beispiel-werkstatt.example>",
  "Betreff: AW: Unterlagen",
  "",
  "Hallo Anna,",
  "anbei die Unterlagen.",
  "",
  ...card,
].join("\n");

const notice = [
  "Hello Sam,",
  "",
  "your order has shipped and arrives on Friday.",
  "",
  "The Harbour Tools team",
  "",
  "This is an automatically generated message. Please do not reply to this email.",
  "Unsubscribe | Privacy policy | Imprint",
  "© 2025 Harbour Tools Ltd, 12 Quay Street, Northport",
].join("\n");

const html = `<div>${reply
  .replaceAll("<", "&lt;")
  .split("\n")
  .map((row) => `<p>${row || "&nbsp;"}</p>`)
  .join("")}</div>`;

const options = { from: "anna@beispiel-werkstatt.example" };
const warmRounds = 60;

const time = (run) => {
  const cpu = process.cpuUsage();
  const started = performance.now();
  const result = run();
  const wall = performance.now() - started;
  const { system, user } = process.cpuUsage(cpu);

  return { cpu: (system + user) / 1000, result, wall };
};

const sample = async (directory, scenario) => {
  const load = (name) =>
    import(pathToFileURL(path.resolve(directory, name)).href);

  const cpu = process.cpuUsage();
  const started = performance.now();
  const library = await load(scenario === "html" ? "html.js" : "index.js");
  const loaded = performance.now() - started;
  const { system, user } = process.cpuUsage(cpu);
  const found = { load: { cpu: (system + user) / 1000, wall: loaded } };

  if (scenario === "stored") {
    const row = "Ready.\n-- \nJuniper desk";

    const stored =
      ":::mail-body{version=1}\n:::message{end=7}\n:::signature{end=23}";

    found.directives = time(() => library.readMailDirectives(row, stored));

    if (!found.directives.result) {
      throw new Error("The stored directives are not valid.");
    }
  } else if (scenario === "html") {
    found.html = time(() => library.parseHtmlEmailBody(html, options));
  } else {
    found.first = time(() => library.parseEmailBody(reply, options));
    found.second = time(() => library.parseEmailBody(notice));

    found.warm = time(() => {
      for (let i = 0; i < warmRounds; i += 1) {
        library.parseEmailBody(reply, options);
        library.parseEmailBody(notice);
      }
    });
  }

  for (const [key, { cpu: used, wall }] of Object.entries(found)) {
    found[key] = { cpu: used, wall };
  }

  process.stdout.write(JSON.stringify(found));
};

const median = (values) =>
  values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];

const compare = (directories, rounds) => {
  const samples = directories.map(() => new Map());

  for (let round = 0; round < rounds; round += 1) {
    const turns = [...directories.keys()];

    for (const at of round % 2 ? turns.toReversed() : turns) {
      for (const scenario of ["text", "stored", "html"]) {
        const { status, stderr, stdout } = spawnSync(
          process.execPath,
          [import.meta.filename, "--sample", directories[at], scenario],
          { encoding: "utf-8" }
        );

        if (status !== 0) {
          throw new Error(stderr);
        }

        for (const [name, used] of Object.entries(JSON.parse(stdout))) {
          const key = name === "load" ? `load for ${scenario}` : name;
          const known = samples[at].get(key) ?? [];

          known.push(used);
          samples[at].set(key, known);
        }
      }
    }
  }

  process.stdout.write(
    `Node ${process.version}; median of ${rounds} fresh processes, ms wall (CPU)\n`
  );

  for (const key of samples[0].keys()) {
    const cells = samples.map((found) => {
      const used = found.get(key);
      const wall = median(used.map((one) => one.wall)).toFixed(1);

      return `${wall} (${median(used.map((one) => one.cpu)).toFixed(1)})`;
    });

    process.stdout.write(`${[key, ...cells].join("\t")}\n`);
  }
};

const [first, ...rest] = process.argv.slice(2);

if (!first) {
  throw new Error("Provide one or two dist directories.");
}

if (first === "--sample") {
  await sample(...rest);
} else {
  const rounds = Number(rest.find((part) => /^\d+$/u.test(part)) ?? 11);
  const candidate = rest.find((part) => !/^\d+$/u.test(part));

  compare(candidate ? [first, candidate] : [first], rounds);
}

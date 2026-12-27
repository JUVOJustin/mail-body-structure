import { readFileSync, writeFileSync } from "node:fs";

const fields = ["active", "load", "first", "warm", "rss", "peak"];

const rows = [
  "host,scenario,variant,round,active_ms,load_ms,first_ms,warm_us,rss_mib,peak_mib,raw_kib,gzip_kib",
];

for (const host of ["local", "node"]) {
  const results = JSON.parse(readFileSync(`dist/${host}.json`, "utf-8"));

  for (const [entry, { samples, raw, gzip }] of Object.entries(results)) {
    const [scenario, variant] = entry
      .replace("dist/", "")
      .replace(".mjs", "")
      .split("-");

    for (const [i, sample] of samples.entries()) {
      rows.push(
        [
          host,
          scenario,
          variant,
          i + 1,
          ...fields.map((key) => sample[key]?.toFixed(4)),
          raw,
          gzip,
        ].join(",")
      );
    }

    const medians = fields.map((key) => {
      const values = samples.map((s) => s[key]).toSorted((a, b) => a - b);

      return values[Math.floor(values.length / 2)]?.toFixed(2);
    });

    process.stdout.write(
      `| ${[host, scenario, variant, ...medians, raw, gzip].join(" | ")} |\n`
    );
  }
}

writeFileSync("dist/samples.csv", `${rows.join("\n")}\n`);

import base from "../../vitest.config.ts";

const target = process.env.BLOOD_TARGET ?? "wasm";
const dir = `${import.meta.dirname}/dist/${target}`;

export default {
  ...base,
  resolve: {
    alias: [
      { find: "../src/index.ts", replacement: `${dir}/combined.mjs` },
      {
        find: /^\.\.\/src\/(?<module>html|body|body\/html|body\/text|body\/markdown|mentions)\.ts$/u,
        replacement: `${dir}/$1.js`,
      },
    ],
  },
};

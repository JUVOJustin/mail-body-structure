const response = await fetch(new URL("mail.wasm", import.meta.url));

if (!response.ok) {
  throw new Error(`Failed to load mail.wasm (HTTP ${response.status})`);
}

const compiled = await WebAssembly.compile(await response.arrayBuffer());

export const mailModule = () => compiled;

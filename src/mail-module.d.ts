declare module "#mail-module" {
  export const mailModule: () => WebAssembly.Module;
}

declare module "*.wasm" {
  const compiled: WebAssembly.Module;
  export default compiled;
}

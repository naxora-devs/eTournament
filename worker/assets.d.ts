declare module '*.wasm' {
  const wasmModule: WebAssembly.Module;
  export default wasmModule;
}

declare module '*.ttf' {
  const fontBuffer: ArrayBuffer;
  export default fontBuffer;
}

declare module '*.png' {
  const pngBuffer: ArrayBuffer;
  export default pngBuffer;
}

import { initWasm, InitInput, Resvg } from '@resvg/resvg-wasm';
import { SvgToPngRenderer } from './types';

let wasmInitPromise: Promise<void> | null = null;

async function ensureWasmInitialized(wasmInput: InitInput): Promise<void> {
  if (!wasmInitPromise) {
    wasmInitPromise = initWasm(wasmInput).catch((err) => {
      // Allow retry if initialization failed transiently
      wasmInitPromise = null;
      throw err;
    });
  }
  return wasmInitPromise;
}

/**
 * Creates a Cloudflare Workers / WebAssembly SVG -> PNG renderer backed by @resvg/resvg-wasm
 * with a bundled TrueType font buffer so all card typography renders crisply without system fonts.
 */
export function createWasmSvgToPngRenderer(params: {
  wasmModule: InitInput;
  fontBuffers: Uint8Array[];
  defaultFontFamily?: string;
}): SvgToPngRenderer {
  const {
    wasmModule,
    fontBuffers,
    defaultFontFamily = 'eFootball Sans',
  } = params;

  return async (svg: string): Promise<Uint8Array> => {
    await ensureWasmInitialized(wasmModule);

    const resvg = new Resvg(svg, {
      fitTo: {
        mode: 'zoom',
        value: 1.25, // Crisp high-resolution PNG (~1450px wide) within Cloudflare Worker CPU/memory limits
      },
      font: {
        fontBuffers,
        defaultFontFamily,
        sansSerifFamily: defaultFontFamily,
      },
    });

    try {
      const rendered = resvg.render();
      try {
        // Copy PNG bytes out of WASM linear memory before freeing
        return new Uint8Array(rendered.asPng());
      } finally {
        rendered.free();
      }
    } finally {
      resvg.free();
    }
  };
}

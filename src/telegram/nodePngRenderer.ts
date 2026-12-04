import fs from 'fs';
import path from 'path';
import { Resvg } from '@resvg/resvg-js';
import { SvgToPngRenderer } from './types';

let cachedLogoDataUri: string | null | undefined;
let cachedFontFiles: string[] | null = null;

function discoverFontFiles(): string[] {
  if (cachedFontFiles) return cachedFontFiles;

  const candidates = [
    path.resolve(process.cwd(), 'public/fonts/eFootballSans-Regular.ttf'),
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
    '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf',
    '/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf',
  ];

  cachedFontFiles = candidates.filter((filePath) => {
    try {
      return fs.existsSync(filePath);
    } catch {
      return false;
    }
  });
  return cachedFontFiles;
}

export function loadNodeBrandLogoDataUri(): string | undefined {
  if (cachedLogoDataUri !== undefined) {
    return cachedLogoDataUri || undefined;
  }

  const candidates = [
    path.resolve(process.cwd(), 'public/pwa-192x192.png'),
    path.resolve(process.cwd(), 'public/apple-touch-icon.png'),
  ];

  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        const bytes = fs.readFileSync(filePath);
        cachedLogoDataUri = `data:image/png;base64,${bytes.toString('base64')}`;
        return cachedLogoDataUri;
      }
    } catch {
      // Try next fallback
    }
  }

  cachedLogoDataUri = null;
  return undefined;
}

/**
 * Node.js high-resolution SVG -> PNG renderer powered by @resvg/resvg-js.
 */
export function createNodeSvgToPngRenderer(): SvgToPngRenderer {
  const fontFiles = discoverFontFiles();

  return async (svg: string): Promise<Uint8Array> => {
    const resvg = new Resvg(svg, {
      fitTo: {
        mode: 'zoom',
        value: 1.5, // High-resolution 1.5x output (~1800px wide crisp PNG)
      },
      font: {
        fontFiles,
        loadSystemFonts: true,
        defaultFontFamily: 'DejaVu Sans',
      },
    });
    const rendered = resvg.render();
    return new Uint8Array(rendered.asPng());
  };
}

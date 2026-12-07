import { Resvg, initWasm } from "npm:@resvg/resvg-wasm@2.6.2";
import { FONTS, type IconDesign } from "../_shared/icon-design.ts";

let resources: Promise<Uint8Array[]> | null = null;
export function loadResources() {
  return resources ??= (async () => {
    const wasm = await fetch("https://cdn.jsdelivr.net/npm/@resvg/resvg-wasm@2.6.2/index_bg.wasm");
    if (!wasm.ok) throw new Error("Renderer unavailable");
    await initWasm(await wasm.arrayBuffer());
    return Promise.all([
      "https://raw.githubusercontent.com/JulietaUla/Montserrat/master/fonts/ttf/Montserrat-Black.ttf",
      "https://raw.githubusercontent.com/google/fonts/main/ofl/lilitaone/LilitaOne-Regular.ttf",
      "https://raw.githubusercontent.com/google/fonts/main/ofl/bebasneue/BebasNeue-Regular.ttf",
    ].map(async (url) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error("Font unavailable");
      return new Uint8Array(await response.arrayBuffer());
    }));
  })().catch((error) => { resources = null; throw error; });
}

const escape = (value: string) => value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c] ?? ""));
const SIDES = "M9 9C9 32 27 40 27 50C27 60 9 68 9 91M51 9C51 32 33 40 33 50C33 60 51 68 51 91";
const BODY = "M5 9C5 34 24 42 24 50C24 58 5 66 5 91L55 91C55 66 36 58 36 50C36 42 55 34 55 9Z M13 12L47 12C47 30 32 40 30 46C28 40 13 30 13 12Z M30 54C32 60 47 70 47 88L13 88C13 70 28 60 30 54Z";
const SAND = { outline: "M19 30L41 30Q33 40 30 45Q27 40 19 30Z M13 88Q15 72 30 66Q45 72 47 88Z", solid: "M22 33L38 33Q32 40 30 45Q28 40 22 33Z M15 87Q17 72 30 66Q43 72 45 87Z" };

export function renderStage(image: string, d: IconDesign, size: number, fontBuffers: Uint8Array[]) {
  const family = d.font === "arial" ? "Montserrat" : FONTS[d.font].family;
  const outline = d.outlineWidth / 100 * size;
  const options = { font: { fontBuffers, defaultFontFamily: family } };
  const text = escape(d.text);
  let textSize = d.textSize / 100 * size;
  const measure = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2048"><text x="0" y="1000" font-family="${family}" font-weight="${FONTS[d.font].weight}" font-size="${textSize}">${text}</text></svg>`, options);
  const bbox = measure.innerBBox();
  if (bbox && bbox.width > size * .94 - outline * 2) textSize *= (size * .94 - outline * 2) / bbox.width;
  bbox?.free(); measure.free();
  const k = d.glassSize / 100 * size / 100;
  const glass = (color: string, sand: string, extra: number) => `<g fill="${color}" stroke="${color}" stroke-linecap="round" stroke-linejoin="round" stroke-width="${extra * 2}">
    ${d.glass === "outline" ? `<path d="${SIDES}" fill="none" stroke-width="${6 + extra * 2}"/>${extra ? "" : `<path d="M30 47L30 66" fill="none" stroke="${sand}" stroke-width="1.4"/>`}` : `<path d="${BODY}" fill-rule="evenodd"/>`}
    <rect width="60" height="10" rx="3"/><rect y="90" width="60" height="10" rx="3"/>
    <path d="${SAND[d.glass === "solid" ? "solid" : "outline"]}" fill="${extra ? color : sand}" stroke="${extra ? color : sand}"/>
  </g>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <defs><filter id="shadow" x="-25%" y="-25%" width="150%" height="150%"><feGaussianBlur in="SourceAlpha" stdDeviation="${d.shadowBlur / 100 * size / 2}" result="blur"/><feOffset in="blur" dy="${d.shadowOffset / 100 * size}" result="offsetblur"/><feFlood flood-color="${d.shadowColor}"/><feComposite operator="in" in2="offsetblur"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <image width="${size}" height="${size}" xlink:href="data:image/png;base64,${image}"/>
    <rect width="${size}" height="${size}" fill="${d.dimColor}" opacity="${d.dim / 100}"/>
    ${d.glass === "none" ? "" : `<g filter="url(#shadow)"><g transform="translate(${d.glassX / 100 * size - 30 * k} ${d.glassY / 100 * size - 50 * k}) scale(${k})">${outline > 0 ? glass(d.outlineColor, d.outlineColor, outline / k) : ""}${glass(d.glassColor, d.sandColor, 0)}</g></g>`}
    <g filter="url(#shadow)" font-family="${family}" font-weight="${FONTS[d.font].weight}" font-size="${textSize}" text-anchor="middle">
      <text x="${d.textX / 100 * size}" y="${d.textY / 100 * size}" dy=".35em" fill="${d.textColor}" stroke="${d.outlineColor}" stroke-width="${outline * 2}" stroke-linejoin="round">${text}</text>
      <text x="${d.textX / 100 * size}" y="${d.textY / 100 * size}" dy=".35em" fill="${d.textColor}">${text}</text>
    </g>
  </svg>`;
  const renderer = new Resvg(svg, options);
  const result = renderer.render();
  renderer.free();
  return result;
}
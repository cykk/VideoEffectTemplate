import sharp from "sharp";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const web = path.join(root, "apps/web");
const dictionary = JSON.parse(await readFile(path.join(root, "packages/shared/src/i18n/locales/en.json"), "utf8"));
const brand = dictionary.component.layout.header.brand.identity.primary_name;
const description = dictionary.marketing.videoExtendHome.metadata.openGraph.description;
const escapeXml = (value) => value.replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;",
})[character]);
const mark = '<path d="M17.9 9.2A7.1 7.1 0 0 0 5.5 8.1M5.5 8.1V4.8M5.5 8.1h3.4M10.1 18.8a7.1 7.1 0 0 0 12.4 1.1m0 0v3.3m0-3.3h-3.4" stroke="white" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M9.2 10.1h6.2a3.7 3.7 0 0 1 0 7.4H12a3.7 3.7 0 0 1 0-7.4" stroke="white" stroke-width="2.6" stroke-linecap="round"/>';
const icon = `<svg width="512" height="512" viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg"><rect width="28" height="28" rx="6" fill="#0C7A7C"/>${mark}</svg>`;
const logoSvg = (width, height, symbolSize, fontSize, markFill = "#0C7A7C") => {
  const baseline = Math.round(height / 2 + fontSize * 0.34);
  const markY = Math.round((height - symbolSize) / 2);
  const textX = Math.round(symbolSize + width * 0.08);
  const symbol = `<svg x="${Math.round(width * 0.08)}" y="${markY}" width="${symbolSize}" height="${symbolSize}" viewBox="0 0 28 28"><rect width="28" height="28" rx="6" fill="${markFill}"/>${mark}</svg>`;
  return `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">${symbol}<text x="${textX}" y="${baseline}" font-family="Arial, sans-serif" font-size="${fontSize}" font-weight="700" letter-spacing="-2" fill="#153c3b">${escapeXml(brand)}</text></svg>`;
};
const og = `<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
  <rect width="1200" height="630" fill="#f7faf9"/>
  <rect x="72" y="75" width="1056" height="480" rx="20" fill="#ffffff" stroke="#dbe5e3" stroke-width="2"/>
  <svg x="128" y="166" width="88" height="88" viewBox="0 0 28 28"><rect width="28" height="28" rx="6" fill="#0C7A7C"/>${mark}</svg>
  <text x="244" y="225" font-family="Arial, sans-serif" font-size="54" font-weight="700" fill="#153c3b">${escapeXml(brand)}</text>
  <text x="128" y="370" font-family="Arial, sans-serif" font-size="23" fill="#475569">${escapeXml(description)}</text>
</svg>`;

await mkdir(path.join(web, "public"), { recursive: true });
const iconPng = await sharp(Buffer.from(icon)).resize(512, 512).png().toBuffer();
await writeFile(path.join(web, "src/app/icon.png"), iconPng);
await sharp(Buffer.from(icon)).resize(180, 180).png().toFile(path.join(web, "src/app/apple-icon.png"));
await sharp(Buffer.from(og)).png().toFile(path.join(web, "public/og-image.png"));

const horizontalLogo = Buffer.from(logoSvg(1200, 300, 156, 132));
await sharp(horizontalLogo).png().toFile(path.join(web, "public/brand/logo-horizontal.png"));
await sharp(Buffer.from(logoSvg(640, 427, 112, 88))).png()
  .toFile(path.join(web, "public/brand/logo-horizontal.original.png"));
await sharp(Buffer.from(logoSvg(1024, 1024, 180, 132))).png().toFile(path.join(web, "public/brand/logo-square-1024.png"));
await sharp(Buffer.from(logoSvg(560, 560, 112, 76))).png().toFile(path.join(web, "public/brand/logo-square-560.png"));
await sharp(Buffer.from(icon)).resize(512, 512).png().toFile(path.join(web, "public/brand/logo-app-icon.png"));

const faviconPng = await sharp(Buffer.from(icon)).resize(48, 48).png().toBuffer();
const header = Buffer.alloc(22);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(1, 4);
header[6] = 48;
header[7] = 48;
header.writeUInt16LE(1, 10);
header.writeUInt16LE(32, 12);
header.writeUInt32LE(faviconPng.length, 14);
header.writeUInt32LE(22, 18);
await writeFile(path.join(web, "src/app/favicon.ico"), Buffer.concat([header, faviconPng]));

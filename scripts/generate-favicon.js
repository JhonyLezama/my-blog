const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

async function makeFavicon() {
  const publicDir = path.join(__dirname, '..', 'public');
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }

  const svg = `<svg width="64" height="64" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
  <rect width="64" height="64" rx="14" fill="#4a5d4e" />
  <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-family="Georgia, serif" font-size="38" font-weight="bold" fill="#ffffff">A</text>
</svg>`;

  fs.writeFileSync(path.join(publicDir, 'favicon.svg'), svg.trim());

  const png32 = await sharp(Buffer.from(svg)).resize(32, 32).png().toBuffer();
  fs.writeFileSync(path.join(publicDir, 'icon.png'), png32);

  // ICO format: 6-byte header + 16-byte directory entry + PNG data
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // ICO type (1 = icon)
  header.writeUInt16LE(1, 4); // number of images (1)

  const dirEntry = Buffer.alloc(16);
  dirEntry.writeUInt8(32, 0); // width
  dirEntry.writeUInt8(32, 1); // height
  dirEntry.writeUInt8(0, 2); // color count (0 if >= 8bpp)
  dirEntry.writeUInt8(0, 3); // reserved
  dirEntry.writeUInt16LE(1, 4); // color planes
  dirEntry.writeUInt16LE(32, 6); // bits per pixel
  dirEntry.writeUInt32LE(png32.length, 8); // size of image data
  dirEntry.writeUInt32LE(22, 12); // offset of image data (6 + 16 = 22)

  const icoBuffer = Buffer.concat([header, dirEntry, png32]);
  fs.writeFileSync(path.join(publicDir, 'favicon.ico'), icoBuffer);

  console.log('Favicon generated successfully in public/favicon.ico');
}

makeFavicon().catch(console.error);

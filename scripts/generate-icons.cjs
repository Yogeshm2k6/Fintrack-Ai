const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const src = path.join(root, 'public', 'logo.png');
if (!fs.existsSync(src)) {
  console.error('Source logo not found at', src);
  process.exit(2);
}

const androidRes = path.join(root, 'android', 'app', 'src', 'main', 'res');
const drawableNodpi = path.join(androidRes, 'drawable-nodpi');
const mipmapAny = path.join(androidRes, 'mipmap-anydpi-v26');
[drawableNodpi, mipmapAny].forEach(d => { if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true }); });

const iosAssets = path.join(root, 'ios', 'App', 'App', 'Assets.xcassets', 'AppIcon.appiconset');
if (!fs.existsSync(iosAssets)) fs.mkdirSync(iosAssets, { recursive: true });

async function makeSquareWithPadding(inputPath, size, paddingPercent, outPath) {
  const pad = Math.round(size * paddingPercent);
  const inner = size - pad * 2;
  await sharp(inputPath)
    .resize(inner, inner, { fit: 'contain' })
    .extend({
      top: pad,
      bottom: pad,
      left: pad,
      right: pad,
      background: { r: 0, g: 0, b: 0, alpha: 0 }
    })
    .resize(size, size)
    .png()
    .toFile(outPath);
}

async function generate() {
  const fgPath = path.join(drawableNodpi, 'ic_launcher_foreground.png');
  await makeSquareWithPadding(src, 432, 0.12, fgPath);

  const mipmapSizes = {
    'mipmap-mdpi': 48,
    'mipmap-hdpi': 72,
    'mipmap-xhdpi': 96,
    'mipmap-xxhdpi': 144,
    'mipmap-xxxhdpi': 192
  };
  for (const [folder, size] of Object.entries(mipmapSizes)) {
    const dir = path.join(androidRes, folder);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const out = path.join(dir, 'ic_launcher.png');
    await makeSquareWithPadding(src, size, 0.12, out);
  }

  const xmlAdaptive = `<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android=\"http://schemas.android.com/apk/res/android\">\n  <background android:drawable=\"@android:color/transparent\" />\n  <foreground android:drawable=\"@drawable/ic_launcher_foreground\" />\n</adaptive-icon>\n`;
  fs.writeFileSync(path.join(mipmapAny, 'ic_launcher.xml'), xmlAdaptive);
  fs.writeFileSync(path.join(mipmapAny, 'ic_launcher_round.xml'), xmlAdaptive);

  const iosSizes = [
    { name: 'AppIcon-512@2x.png', size: 1024 }
  ];

  const contents = {
    images: [
      {
        filename: 'AppIcon-512@2x.png',
        idiom: 'universal',
        platform: 'ios',
        size: '1024x1024'
      }
    ],
    info: {
      author: 'xcode',
      version: 1
    }
  };

  for (const s of iosSizes) {
    const out = path.join(iosAssets, s.name);
    await makeSquareWithPadding(src, s.size, 0.12, out);
  }
  fs.writeFileSync(path.join(iosAssets, 'Contents.json'), JSON.stringify(contents, null, 2));

  console.log('Generated Android and iOS icons with padding.');
}

generate().catch(err => { console.error(err); process.exit(1); });

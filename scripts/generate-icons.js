const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const src = path.join(root, 'public', 'logo.png');
if (!fs.existsSync(src)) {
  console.error('Source logo not found at', src);
  process.exit(2);
}

// Create output dirs
const androidRes = path.join(root, 'android', 'app', 'src', 'main', 'res');
const drawableNodpi = path.join(androidRes, 'drawable-nodpi');
const mipmapAny = path.join(androidRes, 'mipmap-anydpi-v26');
[drawableNodpi, mipmapAny].forEach(d => { if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true }); });

const iosAssets = path.join(root, 'ios', 'App', 'App', 'Assets.xcassets', 'AppIcon.appiconset');
if (!fs.existsSync(iosAssets)) fs.mkdirSync(iosAssets, { recursive: true });

// Helper: create square canvas with padding (percent)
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
  // Android: create ic_launcher_foreground at 432px (recommended for adaptive icons)
  const fgPath = path.join(drawableNodpi, 'ic_launcher_foreground.png');
  await makeSquareWithPadding(src, 432, 0.12, fgPath);

  // Create mipmap icons (launcher) with a safe background so they don't get cropped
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
    // use larger padding for launcher icons so OS masks don't cut into logo
    await makeSquareWithPadding(src, size, 0.12, out);
  }

  // Ensure adaptive icon xml files exist in mipmap-anydpi-v26 (already present but safe to overwrite)
  const xmlAdaptive = `<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android=\"http://schemas.android.com/apk/res/android\">\n  <background android:drawable=\"@android:color/transparent\" />\n  <foreground android:drawable=\"@drawable/ic_launcher_foreground\" />\n</adaptive-icon>\n`;
  fs.writeFileSync(path.join(mipmapAny, 'ic_launcher.xml'), xmlAdaptive);
  fs.writeFileSync(path.join(mipmapAny, 'ic_launcher_round.xml'), xmlAdaptive);

  // iOS AppIcon sizes — generate a set of common sizes
  const iosSizes = [
    { name: 'AppIcon-20@2x.png', size: 40 },
    { name: 'AppIcon-20@3x.png', size: 60 },
    { name: 'AppIcon-29@2x.png', size: 58 },
    { name: 'AppIcon-29@3x.png', size: 87 },
    { name: 'AppIcon-40@2x.png', size: 80 },
    { name: 'AppIcon-40@3x.png', size: 120 },
    { name: 'AppIcon-60@2x.png', size: 120 },
    { name: 'AppIcon-60@3x.png', size: 180 },
    { name: 'AppIcon-76@2x.png', size: 152 },
    { name: 'AppIcon-83.5@2x.png', size: 167 },
    { name: 'AppIcon-1024.png', size: 1024 }
  ];

  const contents = { images: [], info: { version: 1, author: 'xcode' } };
  for (const s of iosSizes) {
    const out = path.join(iosAssets, s.name);
    await makeSquareWithPadding(src, s.size, 0.12, out);
    // make a basic image entry (idiom heuristic based on size)
    let idiom = 'iphone';
    if (s.size === 1024) idiom = 'ios-marketing';
    contents.images.push({ filename: s.name, idiom, size: `${Math.round(s.size/ (s.name.includes('@3x') ? 3 : 2))}x${Math.round(s.size/ (s.name.includes('@3x') ? 3 : 2))}`, scale: s.name.includes('@3x') ? '3x' : (s.name.includes('@2x') ? '2x' : '1x') });
  }
  fs.writeFileSync(path.join(iosAssets, 'Contents.json'), JSON.stringify(contents, null, 2));

  console.log('Generated Android and iOS icons with padding.');
}

generate().catch(err => { console.error(err); process.exit(1); });

import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

// #region Media Manifest Types
export interface GalleryManifestItem {
  id: string;
  chapter: 'photoshoot' | 'memories';
  title: string;
  caption: string;
  dateLabel: string;
  thumbPath: string;
  fullPath: string;
  width: number;
  height: number;
}

interface PlaceholderVariation {
  id: string;
  sourceFile: string;
  chapter: 'photoshoot' | 'memories';
  title: string;
  caption: string;
  dateLabel: string;
  cropRegion: { leftFrac: number; topFrac: number; widthFrac: number; heightFrac: number };
  tone: 'natural' | 'warm' | 'noir' | 'soft';
}
// #endregion

// #region Dummy Placeholder Blueprint (18 Paginated Gallery Items)
const PLACEHOLDER_BLUEPRINT: PlaceholderVariation[] = [
  {
    id: 'moment-01',
    sourceFile: 'hero-couple.jpg',
    chapter: 'photoshoot',
    title: 'Golden Hour in the Olive Grove',
    caption: 'Quiet laughter beneath centuries-old olive branches.',
    dateLabel: 'Spring Engagement',
    cropRegion: { leftFrac: 0.0, topFrac: 0.05, widthFrac: 1.0, heightFrac: 0.8 },
    tone: 'natural',
  },
  {
    id: 'moment-02',
    sourceFile: 'photoshoot-walk.jpg',
    chapter: 'photoshoot',
    title: 'Walking Toward Forever',
    caption: 'A sunlit stone pathway after saying yes.',
    dateLabel: 'Garden Session',
    cropRegion: { leftFrac: 0.0, topFrac: 0.0, widthFrac: 1.0, heightFrac: 1.0 },
    tone: 'natural',
  },
  {
    id: 'moment-03',
    sourceFile: 'memory-rings.jpg',
    chapter: 'memories',
    title: 'The Promise',
    caption: 'Simple gold bands and olive-leaf florals.',
    dateLabel: 'Engagement Day',
    cropRegion: { leftFrac: 0.0, topFrac: 0.0, widthFrac: 1.0, heightFrac: 1.0 },
    tone: 'warm',
  },
  {
    id: 'moment-04',
    sourceFile: 'memory-lights.jpg',
    chapter: 'memories',
    title: 'Under the Courtyard Lights',
    caption: 'Our favorite evening toast beneath string lights.',
    dateLabel: 'Celebration Dinner',
    cropRegion: { leftFrac: 0.0, topFrac: 0.0, widthFrac: 1.0, heightFrac: 1.0 },
    tone: 'natural',
  },
  {
    id: 'moment-05',
    sourceFile: 'photoshoot-walk.jpg',
    chapter: 'photoshoot',
    title: 'Sunlit Portrait',
    caption: 'Soft afternoon glow along the villa steps.',
    dateLabel: 'Pre-Wedding',
    cropRegion: { leftFrac: 0.18, topFrac: 0.06, widthFrac: 0.65, heightFrac: 0.85 },
    tone: 'warm',
  },
  {
    id: 'moment-06',
    sourceFile: 'hero-couple.jpg',
    chapter: 'photoshoot',
    title: 'Timeless Monochrome',
    caption: 'A classic black-and-white frame from our shoot.',
    dateLabel: 'Editorial Frame',
    cropRegion: { leftFrac: 0.08, topFrac: 0.08, widthFrac: 0.84, heightFrac: 0.72 },
    tone: 'noir',
  },
  {
    id: 'moment-07',
    sourceFile: 'memory-lights.jpg',
    chapter: 'memories',
    title: 'Candlelit Laughter',
    caption: 'Sharing stories with our closest friends.',
    dateLabel: 'Summer Night',
    cropRegion: { leftFrac: 0.14, topFrac: 0.08, widthFrac: 0.72, heightFrac: 0.82 },
    tone: 'warm',
  },
  {
    id: 'moment-08',
    sourceFile: 'memory-rings.jpg',
    chapter: 'memories',
    title: 'Hand in Hand',
    caption: 'Every detail prepared with love and care.',
    dateLabel: 'Save the Date',
    cropRegion: { leftFrac: 0.15, topFrac: 0.12, widthFrac: 0.72, heightFrac: 0.76 },
    tone: 'soft',
  },
  {
    id: 'moment-09',
    sourceFile: 'photoshoot-walk.jpg',
    chapter: 'photoshoot',
    title: 'Morning Mist & Sage',
    caption: 'Strolling through the estate gardens.',
    dateLabel: 'Garden Session',
    cropRegion: { leftFrac: 0.1, topFrac: 0.15, widthFrac: 0.8, heightFrac: 0.8 },
    tone: 'soft',
  },
  {
    id: 'moment-10',
    sourceFile: 'hero-couple.jpg',
    chapter: 'photoshoot',
    title: 'Warm Embrace',
    caption: 'Where our next chapter begins.',
    dateLabel: 'Olive Grove',
    cropRegion: { leftFrac: 0.05, topFrac: 0.12, widthFrac: 0.9, heightFrac: 0.76 },
    tone: 'warm',
  },
  {
    id: 'moment-11',
    sourceFile: 'memory-lights.jpg',
    chapter: 'memories',
    title: 'Evening Sparkle',
    caption: 'A quiet moment after the dinner speeches.',
    dateLabel: 'Courtyard Toast',
    cropRegion: { leftFrac: 0.05, topFrac: 0.04, widthFrac: 0.86, heightFrac: 0.86 },
    tone: 'noir',
  },
  {
    id: 'moment-12',
    sourceFile: 'memory-rings.jpg',
    chapter: 'memories',
    title: 'Heirloom Details',
    caption: 'Linen ribbons, olive sprigs, and timeless rings.',
    dateLabel: 'Details',
    cropRegion: { leftFrac: 0.08, topFrac: 0.05, widthFrac: 0.84, heightFrac: 0.84 },
    tone: 'natural',
  },
  {
    id: 'moment-13',
    sourceFile: 'photoshoot-walk.jpg',
    chapter: 'photoshoot',
    title: 'Film Strip Classic',
    caption: 'Captured in natural light on film tones.',
    dateLabel: 'Pre-Wedding',
    cropRegion: { leftFrac: 0.12, topFrac: 0.05, widthFrac: 0.76, heightFrac: 0.88 },
    tone: 'noir',
  },
  {
    id: 'moment-14',
    sourceFile: 'hero-couple.jpg',
    chapter: 'photoshoot',
    title: 'Bouquet & Olive Leaves',
    caption: 'Fresh white blooms against sage greenery.',
    dateLabel: 'Spring Engagement',
    cropRegion: { leftFrac: 0.04, topFrac: 0.22, widthFrac: 0.92, heightFrac: 0.72 },
    tone: 'soft',
  },
  {
    id: 'moment-15',
    sourceFile: 'memory-lights.jpg',
    chapter: 'memories',
    title: 'Table for Two',
    caption: 'Tasting menu night at the courtyard.',
    dateLabel: 'Planning Memories',
    cropRegion: { leftFrac: 0.1, topFrac: 0.14, widthFrac: 0.8, heightFrac: 0.78 },
    tone: 'soft',
  },
  {
    id: 'moment-16',
    sourceFile: 'memory-rings.jpg',
    chapter: 'memories',
    title: 'First Toast',
    caption: 'Celebrating the countdown to June.',
    dateLabel: 'Engagement Night',
    cropRegion: { leftFrac: 0.12, topFrac: 0.1, widthFrac: 0.76, heightFrac: 0.82 },
    tone: 'noir',
  },
  {
    id: 'moment-17',
    sourceFile: 'photoshoot-walk.jpg',
    chapter: 'photoshoot',
    title: 'Afternoon Stroll',
    caption: 'Just the two of us before the big day.',
    dateLabel: 'Villa Grounds',
    cropRegion: { leftFrac: 0.2, topFrac: 0.1, widthFrac: 0.65, heightFrac: 0.82 },
    tone: 'natural',
  },
  {
    id: 'moment-18',
    sourceFile: 'memory-lights.jpg',
    chapter: 'memories',
    title: 'Starlit Promises',
    caption: 'Thank you for celebrating this joy with us.',
    dateLabel: 'Forever Starts Soon',
    cropRegion: { leftFrac: 0.04, topFrac: 0.1, widthFrac: 0.9, heightFrac: 0.84 },
    tone: 'warm',
  },
];
// #endregion

// #region Image Processing Helpers
function applyEditorialTone(pipeline: sharp.Sharp, tone: PlaceholderVariation['tone']): sharp.Sharp {
  if (tone === 'noir') {
    return pipeline.grayscale().modulate({ brightness: 1.03 });
  }
  if (tone === 'warm') {
    return pipeline.modulate({ saturation: 1.08, brightness: 1.02 }).tint({ r: 255, g: 245, b: 232 });
  }
  if (tone === 'soft') {
    return pipeline.modulate({ saturation: 0.88, brightness: 1.05 });
  }
  return pipeline;
}

async function exportWebpPair(
  sourcePath: string,
  outDir: string,
  baseName: string,
  region: PlaceholderVariation['cropRegion'],
  tone: PlaceholderVariation['tone']
): Promise<{ width: number; height: number }> {
  const meta = await sharp(sourcePath).metadata();
  const srcWidth = meta.width ?? 1200;
  const srcHeight = meta.height ?? 900;

  const extractRect = {
    left: Math.max(0, Math.floor(srcWidth * region.leftFrac)),
    top: Math.max(0, Math.floor(srcHeight * region.topFrac)),
    width: Math.max(200, Math.floor(srcWidth * region.widthFrac)),
    height: Math.max(200, Math.floor(srcHeight * region.heightFrac)),
  };

  const fullPath = path.join(outDir, `${baseName}-full.webp`);
  const thumbPath = path.join(outDir, `${baseName}-thumb.webp`);

  const baseFull = applyEditorialTone(sharp(sourcePath).rotate().extract(extractRect), tone)
    .resize({ width: 1400, withoutEnlargement: true })
    .webp({ quality: 82 });
  const fullInfo = await baseFull.toFile(fullPath);

  await applyEditorialTone(sharp(sourcePath).rotate().extract(extractRect), tone)
    .resize({ width: 480, withoutEnlargement: true })
    .webp({ quality: 78 })
    .toFile(thumbPath);

  return { width: fullInfo.width, height: fullInfo.height };
}

async function generateMediaAssets(): Promise<void> {
  const rootDir = process.cwd();
  const rawDir = path.join(rootDir, 'scripts', 'raw-placeholders');
  const publicMediaDir = path.join(rootDir, 'frontend', 'public', 'media');
  const manifestPath = path.join(rootDir, 'frontend', 'src', 'data', 'galleryManifest.json');

  await fs.mkdir(publicMediaDir, { recursive: true });
  await fs.mkdir(path.dirname(manifestPath), { recursive: true });

  // Export Hero Portrait separately for high-priority LCP loading.
  const heroSource = path.join(rawDir, 'hero-couple.jpg');
  const heroMeta = await exportWebpPair(
    heroSource,
    publicMediaDir,
    'hero-couple',
    { leftFrac: 0, topFrac: 0, widthFrac: 1, heightFrac: 1 },
    'natural'
  );

  const items: GalleryManifestItem[] = [];
  for (const item of PLACEHOLDER_BLUEPRINT) {
    const src = path.join(rawDir, item.sourceFile);
    const dims = await exportWebpPair(src, publicMediaDir, item.id, item.cropRegion, item.tone);
    items.push({
      id: item.id,
      chapter: item.chapter,
      title: item.title,
      caption: item.caption,
      dateLabel: item.dateLabel,
      thumbPath: `/media/${item.id}-thumb.webp`,
      fullPath: `/media/${item.id}-full.webp`,
      width: dims.width,
      height: dims.height,
    });
  }

  const manifest = {
    hero: {
      thumbPath: '/media/hero-couple-thumb.webp',
      fullPath: '/media/hero-couple-full.webp',
      width: heroMeta.width,
      height: heroMeta.height,
    },
    items,
  };

  await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
  console.log(`Generated hero + ${items.length} paginated WebP gallery assets in ${publicMediaDir}`);
}

generateMediaAssets().catch((err) => {
  console.error(err);
  process.exit(1);
});
// #endregion

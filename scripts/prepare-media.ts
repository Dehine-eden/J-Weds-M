import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

// #region Media Manifest & Configuration Types
export interface GalleryManifestItem {
  id: string;
  chapter: 'photoshoot' | 'memories';
  title: string;
  caption: string;
  dateLabel: string;
  titleAm?: string;
  captionAm?: string;
  dateLabelAm?: string;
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

interface RealPhotoEntry {
  fullPath: string;
  fileName: string;
  chapterHint: 'photoshoot' | 'memories' | null;
}

interface CliMediaOptions {
  customDir: string | null;
  heroFileName: string | null;
  ogFileName: string | null;
}

interface RealPhotoPreset {
  title: string;
  caption: string;
  dateLabel: string;
  titleAm: string;
  captionAm: string;
  dateLabelAm: string;
}

const SUPPORTED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.heic', '.heif']);
const NATURAL_SORT = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
// #endregion

// #region Editorial Metadata Presets & Placeholder Blueprint
const REAL_PHOTO_PRESETS: RealPhotoPreset[] = [
  {
    title: 'Golden Hour Portraits',
    caption: 'A quiet moment captured in warm natural light.',
    dateLabel: 'Engagement Photoshoot',
    titleAm: 'የምሽት ወርቃማ ብርሃን',
    captionAm: 'በተፈጥሮ ውብ ብርሃን የተነሳ የፍቅር ትዝታ።',
    dateLabelAm: 'የእጮኝነት ፎቶ',
  },
  {
    title: 'Walking Together',
    caption: 'Stepping side by side into a lifetime of love.',
    dateLabel: 'Couple Session',
    titleAm: 'አብሮ መራመድ',
    captionAm: 'ወደ ዘላለማዊ ፍቅር ጎን ለጎን የተጀመረ ጉዞ።',
    dateLabelAm: 'የሙሽሮች ጊዜ',
  },
  {
    title: 'Shared Smiles',
    caption: 'Joyful laughter from our pre-wedding celebration.',
    dateLabel: 'Memorable Moment',
    titleAm: 'የጋራ ፈገግታ',
    captionAm: 'ከሰርጋችን በፊት በደስታ የተነሳ ውብ ሳቅ።',
    dateLabelAm: 'ውብ ትዝታ',
  },
  {
    title: 'Beside One Another',
    caption: 'A calm frame filled with gratitude and grace.',
    dateLabel: 'Engagement Story',
    titleAm: 'ጎን ለጎን',
    captionAm: 'በምስጋና እና በጸጋ የተሞላ ረጋ ያለ ትዝታ።',
    dateLabelAm: 'የፍቅር ታሪክ',
  },
  {
    title: 'Timeless Elegance',
    caption: 'Every glance tells the story of how we met.',
    dateLabel: 'Editorial Frame',
    titleAm: 'ዘላለማዊ ውበት',
    captionAm: 'እያንዳንዱ እይታ የመተዋወቃችንን ታሪክ ይናገራል።',
    dateLabelAm: 'ልዩ ፎቶ',
  },
  {
    title: 'Hand in Hand',
    caption: 'Celebrating peace, love, and a promised future.',
    dateLabel: 'Pre-Wedding',
    titleAm: 'እጅ ለእጅ ተያይዘን',
    captionAm: 'ሰላምን፣ ፍቅርን እና የተስፋ ዘመንን እያከበርን።',
    dateLabelAm: 'ቅድመ-ሰርግ',
  },
  {
    title: 'Warm Embrace',
    caption: 'Held close before our families and loved ones.',
    dateLabel: 'Engagement Memories',
    titleAm: 'ሞቅ ያለ እቅፍ',
    captionAm: 'በቤተሰብ እና በወዳጆች ፊት የተሰማ ፍቅር።',
    dateLabelAm: 'የእጮኝነት ትዝታ',
  },
  {
    title: 'Sunlit Joy',
    caption: 'Smiling into the bright days ahead together.',
    dateLabel: 'Afternoon Glow',
    titleAm: 'ብሩህ ደስታ',
    captionAm: 'ወደፊት የሚጠብቁንን ብሩህ ቀናት በፈገግታ እያየን።',
    dateLabelAm: 'የከሰዓት ብርሃን',
  },
  {
    title: 'Sacred Covenant',
    caption: 'Guided by faith, kindness, and lifelong devotion.',
    dateLabel: 'Blessing Day',
    titleAm: 'ቅዱስ ቃል ኪዳን',
    captionAm: 'በእምነት፣ በቸርነት እና በታማኝነት የተመራ።',
    dateLabelAm: 'የምርቃት ቀን',
  },
  {
    title: 'Candid Happiness',
    caption: 'Natural, unscripted joy between the two of us.',
    dateLabel: 'Candid Frame',
    titleAm: 'ተፈጥሯዊ ደስታ',
    captionAm: 'በመካከላችን ያለ ድንገተኛ እና እውነተኛ ደስታ።',
    dateLabelAm: 'ቀጥተኛ ትዝታ',
  },
  {
    title: 'Evening Glow',
    caption: 'Golden light and quiet whispers as dusk settles.',
    dateLabel: 'Sunset Portrait',
    titleAm: 'የምሽት ጸዳል',
    captionAm: 'ፀሐይ ስትጠልቅ በወርቃማ ብርሃን የተነሳ ፎቶ።',
    dateLabelAm: 'የምሽት ፎቶ',
  },
  {
    title: 'Always Forever',
    caption: 'Thank you for walking with us toward our wedding day.',
    dateLabel: 'Our Journey',
    titleAm: 'ለዘላለም አብረን',
    captionAm: 'ወደ ሰርጋችን ቀን ከእኛ ጋር ስለተጓዙ እናመሰግናለን።',
    dateLabelAm: 'ጉዟችን',
  },
];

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
];
// #endregion

// #region CLI & Source Folder Discovery Helpers
function parseMediaCliArgs(argv: string[]): CliMediaOptions {
  let customDir: string | null = null;
  let heroFileName: string | null = null;
  let ogFileName: string | null = null;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const nextValue = argv[i + 1];
    if ((arg === '--dir' || arg === '--source') && nextValue) {
      customDir = nextValue.trim();
      i += 1;
    } else if (arg === '--hero' && nextValue) {
      heroFileName = nextValue.trim();
      i += 1;
    } else if (arg === '--og' && nextValue) {
      ogFileName = nextValue.trim();
      i += 1;
    }
  }

  return { customDir, heroFileName, ogFileName };
}

function isSupportedImage(fileName: string): boolean {
  return SUPPORTED_EXTENSIONS.has(path.extname(fileName).toLowerCase());
}

function resolveChapterHint(folderName: string): 'photoshoot' | 'memories' | null {
  const normalized = folderName.toLowerCase();
  if (normalized === 'photoshoot' || normalized === 'memories') {
    return normalized;
  }
  return null;
}

async function collectFolderImages(
  folderPath: string,
  chapterHint: 'photoshoot' | 'memories' | null,
): Promise<RealPhotoEntry[]> {
  const entries = await fs.readdir(folderPath, { withFileTypes: true });
  const results: RealPhotoEntry[] = [];

  for (const entry of entries) {
    if (entry.isFile() && isSupportedImage(entry.name)) {
      results.push({
        fullPath: path.join(folderPath, entry.name),
        fileName: entry.name,
        chapterHint,
      });
    }
  }

  return results;
}

async function collectRealPhotos(sourceDir: string): Promise<RealPhotoEntry[]> {
  const entries = await fs.readdir(sourceDir, { withFileTypes: true });
  const collected: RealPhotoEntry[] = await collectFolderImages(sourceDir, null);

  for (const entry of entries) {
    if (entry.isDirectory()) {
      const folderImages = await collectFolderImages(
        path.join(sourceDir, entry.name),
        resolveChapterHint(entry.name),
      );
      collected.push(...folderImages);
    }
  }

  return collected.sort((a, b) => NATURAL_SORT.compare(a.fileName, b.fileName));
}

async function directoryHasImages(dirPath: string): Promise<boolean> {
  try {
    const entries = await collectRealPhotos(dirPath);
    return entries.length > 0;
  } catch {
    return false;
  }
}

async function clearGeneratedMediaFiles(publicMediaDir: string): Promise<void> {
  const existing = await fs.readdir(publicMediaDir, { withFileTypes: true });
  for (const entry of existing) {
    if (!entry.isFile()) {
      continue;
    }
    const isManagedWebp =
      entry.name.endsWith('.webp') &&
      (entry.name.startsWith('moment-') || entry.name.startsWith('hero-couple-'));
    if (isManagedWebp) {
      await fs.unlink(path.join(publicMediaDir, entry.name));
    }
  }
}
// #endregion

// #region Image Export Helpers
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

/**
 * Exports a 1200x630 top-weighted JPEG preview image for WhatsApp / Telegram og:image cards.
 */
async function exportOgShareJpeg(sourcePath: string, outDir: string): Promise<void> {
  const ogPath = path.join(outDir, 'og-share.jpg');
  await sharp(sourcePath)
    .rotate()
    .resize({ width: 1200, height: 630, fit: 'cover', position: 'north' })
    .jpeg({ quality: 88, mozjpeg: true })
    .toFile(ogPath);
}

/**
 * Exports an uncropped full + thumbnail WebP pair honoring EXIF orientation tags.
 */
async function exportNaturalWebpPair(
  sourcePath: string,
  outDir: string,
  baseName: string,
): Promise<{ width: number; height: number }> {
  const fullPath = path.join(outDir, `${baseName}-full.webp`);
  const thumbPath = path.join(outDir, `${baseName}-thumb.webp`);

  const fullInfo = await sharp(sourcePath)
    .rotate()
    .resize({ width: 1400, height: 1400, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 84 })
    .toFile(fullPath);

  await sharp(sourcePath)
    .rotate()
    .resize({ width: 480, height: 480, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 78 })
    .toFile(thumbPath);

  return { width: fullInfo.width, height: fullInfo.height };
}

async function exportPlaceholderCropPair(
  sourcePath: string,
  outDir: string,
  baseName: string,
  region: PlaceholderVariation['cropRegion'],
  tone: PlaceholderVariation['tone'],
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

  const fullInfo = await applyEditorialTone(sharp(sourcePath).rotate().extract(extractRect), tone)
    .resize({ width: 1400, withoutEnlargement: true })
    .webp({ quality: 82 })
    .toFile(fullPath);

  await applyEditorialTone(sharp(sourcePath).rotate().extract(extractRect), tone)
    .resize({ width: 480, withoutEnlargement: true })
    .webp({ quality: 78 })
    .toFile(thumbPath);

  return { width: fullInfo.width, height: fullInfo.height };
}
// #endregion

// #region Manifest Builders & Entrypoint
function selectNamedPhotoEntry(
  photos: RealPhotoEntry[],
  preferredName: string | null,
  fallbackDefaultName: string
): RealPhotoEntry {
  const targetName = preferredName ?? fallbackDefaultName;
  const matched = photos.find((item) => item.fileName.toLowerCase() === targetName.toLowerCase());
  if (matched) {
    return matched;
  }
  const namedHero = photos.find((item) => item.fileName.toLowerCase().startsWith('hero.'));
  return namedHero ?? photos[0];
}

async function buildFromRealPhotos(
  photos: RealPhotoEntry[],
  publicMediaDir: string,
  heroFileName: string | null,
  ogFileName: string | null,
): Promise<{
  hero: { thumbPath: string; fullPath: string; width: number; height: number };
  items: GalleryManifestItem[];
}> {
  const heroEntry = selectNamedPhotoEntry(photos, heroFileName, '16.JPG');
  const ogEntry = selectNamedPhotoEntry(photos, ogFileName, '10.JPG');
  const heroDims = await exportNaturalWebpPair(heroEntry.fullPath, publicMediaDir, 'hero-couple');
  await exportOgShareJpeg(ogEntry.fullPath, publicMediaDir);

  const items: GalleryManifestItem[] = [];
  for (let idx = 0; idx < photos.length; idx += 1) {
    const photo = photos[idx];
    const momentId = `moment-${String(idx + 1).padStart(2, '0')}`;
    const dims = await exportNaturalWebpPair(photo.fullPath, publicMediaDir, momentId);
    const preset = REAL_PHOTO_PRESETS[idx % REAL_PHOTO_PRESETS.length];
    const defaultChapter: 'photoshoot' | 'memories' = idx % 2 === 0 ? 'photoshoot' : 'memories';

    items.push({
      id: momentId,
      chapter: photo.chapterHint ?? defaultChapter,
      title: preset.title,
      caption: preset.caption,
      dateLabel: preset.dateLabel,
      titleAm: preset.titleAm,
      captionAm: preset.captionAm,
      dateLabelAm: preset.dateLabelAm,
      thumbPath: `/media/${momentId}-thumb.webp`,
      fullPath: `/media/${momentId}-full.webp`,
      width: dims.width,
      height: dims.height,
    });
  }

  return {
    hero: {
      thumbPath: '/media/hero-couple-thumb.webp',
      fullPath: '/media/hero-couple-full.webp',
      width: heroDims.width,
      height: heroDims.height,
    },
    items,
  };
}

async function buildFromPlaceholders(
  rawPlaceholderDir: string,
  publicMediaDir: string,
): Promise<{
  hero: { thumbPath: string; fullPath: string; width: number; height: number };
  items: GalleryManifestItem[];
}> {
  const heroSource = path.join(rawPlaceholderDir, 'hero-couple.jpg');
  const heroMeta = await exportPlaceholderCropPair(
    heroSource,
    publicMediaDir,
    'hero-couple',
    { leftFrac: 0, topFrac: 0, widthFrac: 1, heightFrac: 1 },
    'natural',
  );

  const items: GalleryManifestItem[] = [];
  for (const item of PLACEHOLDER_BLUEPRINT) {
    const src = path.join(rawPlaceholderDir, item.sourceFile);
    const dims = await exportPlaceholderCropPair(src, publicMediaDir, item.id, item.cropRegion, item.tone);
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

  return {
    hero: {
      thumbPath: '/media/hero-couple-thumb.webp',
      fullPath: '/media/hero-couple-full.webp',
      width: heroMeta.width,
      height: heroMeta.height,
    },
    items,
  };
}

async function generateMediaAssets(): Promise<void> {
  const rootDir = process.cwd();
  const args = parseMediaCliArgs(process.argv.slice(2));
  const rawPhotosDir = path.join(rootDir, 'scripts', 'raw-photos');
  const placeholderDir = path.join(rootDir, 'scripts', 'raw-placeholders');
  const publicMediaDir = path.join(rootDir, 'frontend', 'public', 'media');
  const manifestPath = path.join(rootDir, 'frontend', 'src', 'data', 'galleryManifest.json');

  await fs.mkdir(publicMediaDir, { recursive: true });
  await fs.mkdir(path.dirname(manifestPath), { recursive: true });

  const resolvedCustomDir = args.customDir ? path.resolve(args.customDir) : null;
  const realDir = resolvedCustomDir ?? ((await directoryHasImages(rawPhotosDir)) ? rawPhotosDir : null);

  await clearGeneratedMediaFiles(publicMediaDir);

  let manifest: {
    hero: { thumbPath: string; fullPath: string; width: number; height: number };
    items: GalleryManifestItem[];
  };

  if (realDir) {
    const photos = await collectRealPhotos(realDir);
    if (photos.length === 0) {
      throw new Error(`No supported images found in ${realDir}`);
    }
    manifest = await buildFromRealPhotos(
      photos,
      publicMediaDir,
      args.heroFileName,
      args.ogFileName,
    );
    console.log(
      `Imported ${manifest.items.length} real photos + hero from ${realDir} -> ${publicMediaDir}`,
    );
  } else {
    manifest = await buildFromPlaceholders(placeholderDir, publicMediaDir);
    console.log(
      `Generated placeholder hero + ${manifest.items.length} WebP gallery assets in ${publicMediaDir}`,
    );
  }

  await fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
}

generateMediaAssets().catch((err) => {
  console.error(err);
  process.exit(1);
});
// #endregion

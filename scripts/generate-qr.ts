import fs from 'node:fs/promises';
import path from 'node:path';
import QRCode from 'qrcode';

// #region QR Argument Parsing
function readArgValue(flag: string): string {
  const args = process.argv.slice(2);
  const index = args.indexOf(flag);
  if (index >= 0 && index + 1 < args.length) {
    return args[index + 1].trim();
  }
  return '';
}

function buildTargetUrl(baseUrl: string, passcode: string): string {
  const parsed = new URL(baseUrl);
  parsed.searchParams.set('source', 'qr');
  if (passcode.length > 0) {
    parsed.searchParams.set('code', passcode);
  }
  return parsed.toString();
}
// #endregion

// #region QR Generation Runner
async function generateQrAssets(): Promise<void> {
  const rawUrl = readArgValue('--url') || process.env.WEDDING_PUBLIC_URL?.trim() || '';
  if (rawUrl.length === 0) {
    throw new Error('Provide --url <deployed-url> or set WEDDING_PUBLIC_URL in your environment.');
  }

  const passcode = readArgValue('--code') || process.env.EVENT_PASSCODE?.trim() || '';
  const targetUrl = buildTargetUrl(rawUrl, passcode);
  const outDir = path.join(process.cwd(), 'qr-output');
  await fs.mkdir(outDir, { recursive: true });

  const svgOutput = await QRCode.toString(targetUrl, {
    type: 'svg',
    errorCorrectionLevel: 'H',
    margin: 2,
    color: {
      dark: '#2F3E30',
      light: '#FAF8F4',
    },
  });

  const pngPath = path.join(outDir, 'wedding-invite-qr.png');
  const svgPath = path.join(outDir, 'wedding-invite-qr.svg');

  await fs.writeFile(svgPath, svgOutput, 'utf8');
  await QRCode.toFile(pngPath, targetUrl, {
    width: 1200,
    errorCorrectionLevel: 'H',
    margin: 2,
    color: {
      dark: '#2F3E30',
      light: '#FAF8F4',
    },
  });

  console.log(`QR SVG saved to: ${svgPath}`);
  console.log(`QR PNG (1200px, ECC=H) saved to: ${pngPath}`);
}

generateQrAssets().catch((err) => {
  console.error(err);
  process.exit(1);
});
// #endregion

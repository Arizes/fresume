/** Large enough to print sharply at the size it is shown, small enough to keep in browser storage. */
const LOGO_PX = 160;

/** Turns any picture the browser can open into a small PNG that is saved inside the resume. */
export async function readLogo(blob: Blob): Promise<{ dataUrl: string; size: number }> {
  const src = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    // An SVG without a size reports 0.
    const width = img.naturalWidth || LOGO_PX;
    const height = img.naturalHeight || LOGO_PX;
    const scale = blob.type === 'image/svg+xml' ? LOGO_PX / Math.max(width, height) : Math.min(1, LOGO_PX / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No canvas');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return { dataUrl: canvas.toDataURL('image/png'), size: Math.max(canvas.width, canvas.height) };
  } finally {
    URL.revokeObjectURL(src);
  }
}

/** Finds a website's public icon through this site's own server. Null means there isn't one. */
export async function findLogo(domain: string): Promise<Blob | null> {
  const res = await fetch(`/api/logo?domain=${encodeURIComponent(domain)}`);
  if (res.status === 404) return null;
  if (!res.ok || !res.headers.get('Content-Type')?.startsWith('image/')) throw new Error(`Logo lookup failed: ${res.status}`);
  return res.blob();
}

/** A website's logo ready to save, or undefined when there is none worth printing. Never throws. */
export async function findLogoImage(domain: string): Promise<string | undefined> {
  try {
    const blob = await findLogo(domain);
    if (!blob) return undefined;
    const { dataUrl, size } = await readLogo(blob);
    return size >= 32 ? dataUrl : undefined;
  } catch {
    return undefined;
  }
}

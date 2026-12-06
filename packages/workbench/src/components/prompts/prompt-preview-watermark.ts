// Detect the small, monochrome four-point mark used on some catalog previews.
// Restrict the check to the bottom-right corner; never modify the image.
function matchesCornerMark(image: HTMLImageElement) {
    const { naturalWidth: w, naturalHeight: h } = image;
    const side = Math.min(w, h) * 0.18;
    if (side < 16) return false;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 72;
    const ctx = canvas.getContext("2d");
    if (!ctx) return false;
    ctx.drawImage(image, w - side, h - side, side, side, 0, 0, 72, 72);
    const bytes = ctx.getImageData(0, 0, 72, 72).data;
    const point = (x: number, y: number) => {
        const i = (Math.round(y) * 72 + Math.round(x)) * 4;
        return (bytes[i] * .2126 + bytes[i + 1] * .7152 + bytes[i + 2] * .0722) * bytes[i + 3] / 255;
    };
    for (let r = 6; r <= 18; r++) {
        const start = Math.max(r + 1, 72 - Math.round(3.25 * r));
        const end = Math.min(70 - r, 72 - Math.round(1.65 * r));
        for (let y = start; y <= end; y += 2) {
            for (let x = start; x <= end; x += 2) {
                const center = point(x, y);
                const arms = [point(x - r * .52, y), point(x + r * .52, y), point(x, y - r * .52), point(x, y + r * .52)];
                const corners = [-1, 1].flatMap((dx) => [-1, 1].map((dy) => point(x + dx * r * .56, y + dy * r * .56)));
                const background = corners.reduce((sum, n) => sum + n, 0) / 4;
                const direction = Math.sign(center - background);
                if (Math.abs(center - background) < 20 || Math.max(...corners) - Math.min(...corners) > Math.abs(center - background)) continue;
                if (arms.some((v) => (v - background) * direction < 12)) continue;
                const innerDiagonals = [-1, 1].flatMap((dx) => [-1, 1].map((dy) => point(x + dx * r * .37, y + dy * r * .37)));
                const weakestArm = Math.min(...arms.map((v) => (v - background) * direction));
                if (innerDiagonals.filter((v) => (v - background) * direction < weakestArm * .75).length < 3) continue;
                const beyond = [point(x - r, y), point(x + r, y), point(x, y - r), point(x, y + r)];
                if (beyond.some((v, i) => (arms[i] - v) * direction < 8)) continue;
                return true;
            }
        }
    }
    return false;
}

const decisions = new Map<string, Promise<boolean>>();

export function hasCornerWatermark(preview: HTMLImageElement) {
    const url = preview.currentSrc || preview.src;
    const cached = decisions.get(url);
    if (cached) return cached;
    const check = (async () => {
        try { return matchesCornerMark(preview); }
        catch {
            // If the CDN allows anonymous image reads, use an origin-clean copy.
            const image = new Image();
            image.crossOrigin = "anonymous";
            image.src = url;
            try { await image.decode(); return matchesCornerMark(image); }
            catch { return false; }
        }
    })();
    if (decisions.size >= 512) decisions.delete(decisions.keys().next().value!);
    decisions.set(url, check);
    return check;
}

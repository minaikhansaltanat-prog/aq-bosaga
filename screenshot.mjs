import puppeteer from "puppeteer";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(__dirname, "temporary screenshots");
if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

const url = process.argv[2] || "http://localhost:3000";
const label = process.argv[3] || "";
const device = process.argv[4] || "desktop"; // desktop | mobile

function nextIndex() {
  const files = fs.readdirSync(OUT_DIR).filter((f) => f.startsWith("screenshot-"));
  const nums = files
    .map((f) => parseInt(f.match(/screenshot-(\d+)/)?.[1] || "0", 10))
    .filter((n) => !Number.isNaN(n));
  return (nums.length ? Math.max(...nums) : 0) + 1;
}

const browser = await puppeteer.launch({
  headless: "new",
  args: ["--no-sandbox", "--disable-setuid-sandbox"],
});

try {
  const page = await browser.newPage();

  if (device === "mobile") {
    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  } else {
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  }

  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  await new Promise((r) => setTimeout(r, 500));

  // Scroll through the full page (instant, bypassing CSS scroll-behavior:
  // smooth) so scroll-reveal / lazy content triggers before the full-page
  // capture. Then force-settle any stragglers and rest at the top so
  // Puppeteer's fullPage viewport resize doesn't capture a mid-animation
  // frame (fixed-position elements can otherwise double-paint).
  await page.evaluate(async () => {
    const step = 350;
    const delay = (ms) => new Promise((r) => setTimeout(r, ms));
    let y = 0;
    const max = document.body.scrollHeight;
    while (y < max) {
      window.scrollTo({ top: y, left: 0, behavior: "instant" });
      await delay(70);
      y += step;
    }
    window.scrollTo({ top: max, left: 0, behavior: "instant" });
    await delay(250);
    // Force-settle: guarantee every reveal element is in its final state
    // for a deterministic screenshot, regardless of observer timing.
    document.querySelectorAll(".reveal").forEach((el) => el.classList.add("is-visible"));
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    await delay(250);
  });

  const idx = nextIndex();
  const suffix = label ? `-${label}` : "";
  const fileName = `screenshot-${idx}${suffix}.png`;
  const filePath = path.join(OUT_DIR, fileName);

  await page.screenshot({ path: filePath, fullPage: true });
  console.log(`Saved: ${filePath}`);
} finally {
  await browser.close();
}

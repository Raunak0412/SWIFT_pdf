const fs = require('fs/promises');
function emit(payload) {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

async function loadPuppeteer() {
  try {
    return require('puppeteer');
  } catch {
    throw new Error(
      'Puppeteer is not installed. Install it in backend with: npm install puppeteer'
    );
  }
}

async function main() {
  const [, , outputPath, mode, source] = process.argv;
  if (!outputPath || !mode || !source) {
    emit({
      error: 'Usage: html_to_pdf.js <output_pdf_path> <mode:url|html-file> <source>',
    });
    process.exit(1);
    return;
  }

  const puppeteer = await loadPuppeteer();
  emit({ progress: 10 });
  const browser = await puppeteer.launch({ headless: true });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });

    if (mode === 'url') {
      if (!/^https?:\/\//i.test(source)) {
        throw new Error('Invalid URL. Provide a full http/https URL.');
      }
      await page.goto(source, { waitUntil: 'networkidle2', timeout: 60000 });
    } else if (mode === 'html-file') {
      const html = await fs.readFile(source, 'utf8');
      await page.setContent(html, { waitUntil: 'networkidle2' });
    } else {
      throw new Error(`Unsupported mode: ${mode}`);
    }

    emit({ progress: 70 });
    await page.pdf({
      path: outputPath,
      format: 'A4',
      printBackground: true,
      margin: { top: '10mm', right: '10mm', bottom: '10mm', left: '10mm' },
    });
    emit({ progress: 100, outputPath });
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  emit({ error: error.message || String(error) });
  process.exit(1);
});

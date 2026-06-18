const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Base URL for backend API – can be overridden via BACKEND_URL env var.
const BASE_URL = (process.env.BACKEND_URL || 'https://swift-backend-cjlv.onrender.com').trim().replace(/\/+$/,'');

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Automatically create sample files for testing if they do not exist
function ensureSampleFiles() {
  if (!fs.existsSync('test_document.pdf')) {
    console.log('Generating dummy test_document.pdf...');
    try {
      execSync(`python -c "import fitz; doc = fitz.open(); page = doc.new_page(); page.insert_text((50, 50), 'Hello Swift PDF - Test Page 1', fontsize=20); page2 = doc.new_page(); page2.insert_text((50, 50), 'Hello Swift PDF - Test Page 2', fontsize=20); doc.save('test_document.pdf'); doc.close()"`);
      console.log('test_document.pdf generated.');
    } catch (err) {
      console.error('Failed to generate test_document.pdf automatically using Python. Ensure python is in your path.');
      console.error(err.message);
    }
  }

  if (!fs.existsSync('test_image.png')) {
    console.log('Generating dummy test_image.png...');
    try {
      execSync(`python -c "from PIL import Image, ImageDraw; img = Image.new('RGB', (200, 100), color=(73, 109, 137)); d = ImageDraw.Draw(img); d.text((10, 10), 'Test Image', fill=(255, 255, 0)); img.save('test_image.png')"`);
      console.log('test_image.png generated.');
    } catch (err) {
      console.error('Failed to generate test_image.png automatically using Python.');
      console.error(err.message);
    }
  }
}

async function uploadFile(filePath, mimeType = 'application/pdf') {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Local file not found: ${filePath}`);
  }
  const fileBuffer = fs.readFileSync(filePath);
  const blob = new Blob([fileBuffer], { type: mimeType });
  const formData = new FormData();
  formData.append('file', blob, path.basename(filePath));

  const res = await fetch(`${BASE_URL}/api/upload`, {
    method: 'POST',
    body: formData
  });

  if (!res.ok) {
    throw new Error(`Upload failed with status ${res.status}: ${await res.text()}`);
  }

  return await res.json();
}

async function startJob(tool, jobId, options = {}) {
  const res = await fetch(`${BASE_URL}/api/jobs/${tool}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      jobId,
      options
    })
  });

  if (!res.ok) {
    throw new Error(`Job creation failed: ${await res.text()}`);
  }

  return await res.json();
}

async function pollJob(jobToken) {
  let attempts = 0;
  while (attempts < 30) {
    const res = await fetch(`${BASE_URL}/api/jobs/${jobToken}/status`);
    if (!res.ok) {
      throw new Error(`Status check failed: ${await res.text()}`);
    }
    const status = await res.json();
    if (status.state === 'done') {
      return status;
    }
    if (status.state === 'failed') {
      throw new Error(`Job failed: ${status.error}`);
    }
    await sleep(500);
    attempts++;
  }
  throw new Error('Job polling timed out');
}

async function runTest() {
  console.log('--- STARTING INTEGRATION TESTS FOR SWIFTPDF ---');
  try {
    // Generate dummy inputs if missing
    ensureSampleFiles();

    // 1. Upload Test File
    console.log('\n1. Uploading test_document.pdf...');
    const uploadResult = await uploadFile('test_document.pdf');
    console.log('Upload success:', uploadResult);
    const uploadId = uploadResult.uploadId;

    // 2. Compress PDF
    console.log('\n2. Testing COMPRESS PDF...');
    const compressJob = await startJob('compress', uploadId, { compressionPreset: 'whatsapp', outputName: 'compressed-whatsapp' });
    console.log('Job started:', compressJob);
    const compressResult = await pollJob(compressJob.jobToken);
    console.log('COMPRESS Success! Output:', compressResult.returnvalue);

    // 3. Split PDF
    console.log('\n3. Testing SPLIT PDF...');
    const splitJob = await startJob('split', uploadId, { splitMode: 'every-n-pages', splitEvery: 1, outputName: 'split-output' });
    console.log('Job started:', splitJob);
    const splitResult = await pollJob(splitJob.jobToken);
    console.log('SPLIT Success! Output:', splitResult.returnvalue);

    // 4. Rotate PDF
    console.log('\n4. Testing ROTATE PDF...');
    const rotateJob = await startJob('rotate', uploadId, { rotation: 90, outputName: 'rotated-output' });
    console.log('Job started:', rotateJob);
    const rotateResult = await pollJob(rotateJob.jobToken);
    console.log('ROTATE Success! Output:', rotateResult.returnvalue);

    // 5. Delete Pages
    console.log('\n5. Testing DELETE PAGES...');
    const deleteJob = await startJob('delete-pages', uploadId, { deletePages: '1', outputName: 'deleted-page-output' });
    console.log('Job started:', deleteJob);
    const deleteResult = await pollJob(deleteJob.jobToken);
    console.log('DELETE PAGES Success! Output:', deleteResult.returnvalue);

    // 6. Protect PDF
    console.log('\n6. Testing PROTECT PDF...');
    const protectJob = await startJob('protect', uploadId, { protectWithPassword: true, password: 'testpassword', outputName: 'protected-output' });
    console.log('Job started:', protectJob);
    const protectResult = await pollJob(protectJob.jobToken);
    console.log('PROTECT PDF Success! Output:', protectResult.returnvalue);

    // 7. Merge PDF
    console.log('\n7. Testing MERGE PDF...');
    const mergeJob = await startJob('merge', `${uploadId},${uploadId}`, { outputName: 'merged-output' });
    console.log('Job started:', mergeJob);
    const mergeResult = await pollJob(mergeJob.jobToken);
    console.log('MERGE PDF Success! Output:', mergeResult.returnvalue);

    // 8. Upload Image
    console.log('\n8. Uploading test_image.png...');
    const imageUploadResult = await uploadFile('test_image.png', 'image/png');
    console.log('Upload success:', imageUploadResult);
    const imageUploadId = imageUploadResult.uploadId;

    // 9. Image to PDF
    console.log('\n9. Testing IMAGE TO PDF...');
    const imgToPdfJob = await startJob('image-to-pdf', imageUploadId, { pageSize: 'A4', outputName: 'image-to-pdf-output' });
    console.log('Job started:', imgToPdfJob);
    const imgToPdfResult = await pollJob(imgToPdfJob.jobToken);
    console.log('IMAGE TO PDF Success! Output:', imgToPdfResult.returnvalue);

    // 10. Scan to PDF
    console.log('\n10. Testing SCAN PDF...');
    const scanJob = await startJob('scan', imageUploadId, { pageSize: 'A4', outputName: 'scanned-pdf-output' });
    console.log('Job started:', scanJob);
    const scanResult = await pollJob(scanJob.jobToken);
    console.log('SCAN PDF Success! Output:', scanResult.returnvalue);

    console.log('\n--- ALL WORKING PDF FEATURES VERIFIED SUCCESSFULLY ---');
  } catch (error) {
    console.error('\n--- TEST FAILED ---');
    console.error(error.message);
    process.exit(1);
  }
}

runTest();

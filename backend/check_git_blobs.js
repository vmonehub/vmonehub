const { execSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');

execSync('git rev-list --objects --all > /tmp/blobs.txt');
const blobs = fs.readFileSync('/tmp/blobs.txt', 'utf8').split('\n').filter(Boolean).map(line => line.split(' ')[0]);

let found = false;
for (const hash of blobs) {
  try {
    const content = execSync(`git cat-file blob ${hash}`, { maxBuffer: 1024 * 1024 * 50, stdio: ['pipe', 'pipe', 'ignore'] });
    const sha256 = crypto.createHash('sha256').update(content).digest('hex');
    if (sha256 === '32e88ff61b69a279a1d88819521be1a6986c11ec79b3f75ee0d72a0bbe258c8f') {
      console.log(`FOUND successful checksum in blob: ${hash}`);
      found = true;
    }
    if (sha256 === '5986a380ff79e08ccee67f0c27a2499af1612032c5c4acbe2b0a4bc5d3780061') {
      console.log(`FOUND rolled-back checksum in blob: ${hash}`);
      found = true;
    }
  } catch (e) {
    // Not a blob
  }
}
if (!found) console.log("Neither checksum found in any reachable git blob.");

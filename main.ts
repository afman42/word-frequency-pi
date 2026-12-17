const fs = require('node:fs');
const path = require('node:path');

const inputDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
fs.mkdirSync(outputDir, { recursive: true });

function processFile(file) {
  const data = fs.readFileSync(path.join(inputDir, file));
  const size = data.length;
  let capacity = 1024;
  const target = Math.min(1 << 21, Math.ceil(size / 16));
  while (capacity < target) capacity *= 2;
  let mask = capacity - 1;
  let limit = Math.floor(capacity * 0.7);
  let starts = new Int32Array(capacity);
  starts.fill(-1);
  let lens = new Int32Array(capacity);
  let counts = new Int32Array(capacity);
  let hashes = new Uint32Array(capacity);
  let used = 0;
  let offset = 0;

  while (offset < size) {
    while (offset < size && data[offset] <= 32) offset++;
    if (offset === size) break;
    const start = offset;
    let hash = 2166136261;
    while (data[offset] > 32) {
      hash = Math.imul(hash ^ data[offset], 16777619);
      offset++;
    }
    hash >>>= 0;
    const len = offset - start;
    let slot = hash & mask;
    while (starts[slot] !== -1) {
      if (hashes[slot] === hash && lens[slot] === len) {
        const previous = starts[slot];
        let j = 0;
        while (j < len && data[previous + j] === data[start + j]) j++;
        if (j === len) break;
      }
      slot = (slot + 1) & mask;
    }
    if (starts[slot] !== -1) {
      counts[slot]++;
      continue;
    }

    if (used + 1 > limit) {
      const oldStarts = starts;
      const oldLens = lens;
      const oldCounts = counts;
      const oldHashes = hashes;
      const oldCapacity = capacity;
      capacity *= 2;
      mask = capacity - 1;
      limit = Math.floor(capacity * 0.7);
      starts = new Int32Array(capacity);
      starts.fill(-1);
      lens = new Int32Array(capacity);
      counts = new Int32Array(capacity);
      hashes = new Uint32Array(capacity);
      for (let i = 0; i < oldCapacity; i++) {
        if (oldStarts[i] === -1) continue;
        let destination = oldHashes[i] & mask;
        while (starts[destination] !== -1) destination = (destination + 1) & mask;
        starts[destination] = oldStarts[i];
        lens[destination] = oldLens[i];
        counts[destination] = oldCounts[i];
        hashes[destination] = oldHashes[i];
      }
      slot = hash & mask;
      while (starts[slot] !== -1) slot = (slot + 1) & mask;
    }
    starts[slot] = start;
    lens[slot] = len;
    counts[slot] = 1;
    hashes[slot] = hash;
    used++;
  }

  const top = new Int32Array(10);
  let topSize = 0;
  let minimum = 0;
  for (let slot = 0; slot < capacity; slot++) {
    if (starts[slot] === -1) continue;
    const count = counts[slot];
    if (topSize === 10 && count < minimum) continue;
    let position = topSize;
    while (position > 0) {
      const previous = top[position - 1];
      const previousCount = counts[previous];
      if (count < previousCount) break;
      if (count === previousCount) {
        const a = starts[slot];
        const b = starts[previous];
        const aLen = lens[slot];
        const bLen = lens[previous];
        const common = Math.min(aLen, bLen);
        let j = 0;
        while (j < common && data[a + j] === data[b + j]) j++;
        if (j === common ? aLen >= bLen : data[a + j] >= data[b + j]) break;
      }
      position--;
    }
    if (position === 10) continue;
    for (let j = Math.min(topSize, 9); j > position; j--) top[j] = top[j - 1];
    top[position] = slot;
    if (topSize < 10) topSize++;
    if (topSize === 10) minimum = counts[top[9]];
  }

  let output = '';
  for (let i = 0; i < topSize; i++) {
    const slot = top[i];
    const start = starts[slot];
    output += data.toString('ascii', start, start + lens[slot]) + ' ' + counts[slot] + '\n';
  }
  fs.writeFileSync(path.join(outputDir, file.slice(0, -3) + '.out'), output);
}

for (const file of fs.readdirSync(inputDir)) {
  if (file.endsWith('.in')) processFile(file);
}

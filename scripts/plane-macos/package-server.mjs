// Replace only the packaged server modules. Preserve native unpacked entries,
// symlinks and the desktop shell. The caller signs the resulting local app.
import fs from "node:fs";
import {createHash} from "node:crypto";
import path from "node:path";
import assert from "node:assert/strict";

const [original, dist, output] = process.argv.slice(2);
const data = fs.readFileSync(original);
const sha = input => createHash("sha256").update(input).digest("hex");
const header = data.subarray(16,16+data.readUInt32LE(12));
assert.equal(sha(header),"ee46afe0ad04b8df66f807d1946343b061ab1e18d3e121a4138e227c8a8761af","Expected official Air v0.1.17 archive");
const tree = JSON.parse(header);
const server = tree.files.apps.files.server.files.dist.files;
const modules = fs.readdirSync(dist).filter(file=>file.endsWith(".mjs"));
assert(modules.includes("bin.mjs") && modules.some(file=>file.startsWith("PlaneIssueTracker-")));
for (const name of Object.keys(server)) if(name.endsWith(".mjs")) delete server[name];
const parts = [];
let offset = 0;
function add(entry,bytes) {
  entry.offset = String(offset);
  parts.push(bytes);
  offset += bytes.length;
}
function preserve(dir) {
  for(const entry of Object.values(dir.files)) {
    if(entry.files) preserve(entry);
    else if(!entry.unpacked && entry.offset !== undefined) {
      const start = 8+data.readUInt32LE(4)+Number(entry.offset);
      const bytes = data.subarray(start,start+entry.size);
      assert.equal(bytes.length,entry.size);
      if(entry.integrity) assert.equal(sha(bytes),entry.integrity.hash);
      add(entry,bytes);
    }
  }
}
preserve(tree);
for(const name of modules) {
  const bytes = fs.readFileSync(path.join(dist,name));
  const blockSize = 4194304;
  const blocks = [];
  for(let i=0;i<bytes.length;i+=blockSize) blocks.push(sha(bytes.subarray(i,i+blockSize)));
  const entry = {size:bytes.length,integrity:{algorithm:"SHA256",hash:sha(bytes),blockSize,blocks}};
  server[name]=entry;
  add(entry,bytes);
}
const json = Buffer.from(JSON.stringify(tree));
const prefix = Buffer.alloc(16+Math.ceil(json.length/4)*4);
[4,prefix.length-8,prefix.length-12,json.length].forEach((value,i)=>prefix.writeUInt32LE(value,4*i));
json.copy(prefix,16);
fs.writeFileSync(output,Buffer.concat([prefix,...parts]),{flag:"wx"});
console.log(sha(json));

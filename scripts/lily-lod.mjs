// Makes public/models/spider-lily/lily.glb from the original Sketchfab model (39k triangles, 7.5 MB of 4096px
// textures), which the home page draws hundreds of times over. Two lighter copies, lod_0 for the front rows and lod_1
// behind them, share one 1024px WebP. The roughness map is dropped for its average: it never showed at this size.
// Run: node scripts/lily-lod.mjs <folder with the original scene.gltf, scene.bin and textures/>
// (the original is on Sketchfab, see license.txt, or in git before this file was added).
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { MeshoptSimplifier as simplifier } from "meshoptimizer";
import sharp from "sharp";

const LODS = [5000, 1400]; // triangles
const src = process.argv[2];
const gltf = JSON.parse(readFileSync(join(src, "scene.gltf"), "utf8"));
const bin = readFileSync(join(src, "scene.bin"));

const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3 };
function read(index) {
    const a = gltf.accessors[index], view = gltf.bufferViews[a.bufferView], at = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const bytes = bin.subarray(at, at + a.count * SIZE[a.type] * 4);
    return new (a.componentType === 5125 ? Uint32Array : Float32Array)(new Uint8Array(bytes).buffer);
}
const { attributes: at, indices } = gltf.meshes[0].primitives[0];
const position = read(at.POSITION), normal = read(at.NORMAL), uv = read(at.TEXCOORD_0), index = read(indices);
const count = position.length / 3;

// normals and texture coordinates count towards the error, so petals keep their curl and colour
const extra = new Float32Array(count * 5);
for (let i = 0; i < count; i++) extra.set([...normal.subarray(i * 3, i * 3 + 3), ...uv.subarray(i * 2, i * 2 + 2)], i * 5);

await simplifier.ready;
const chunks = [], bufferViews = [], accessors = [], meshes = [], nodes = [];
let offset = 0;
function view(data, target) {
    const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength), pad = Buffer.alloc((4 - (bytes.length % 4)) % 4);
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, ...(target && { target }) });
    chunks.push(bytes, pad);
    offset += bytes.length + pad.length;
    return bufferViews.length - 1;
}
function accessor(data, type, componentType, target, bounds) {
    accessors.push({ bufferView: view(data, target), componentType, count: data.length / SIZE[type], type, ...bounds });
    return accessors.length - 1;
}

LODS.forEach((triangles, n) => {
    const [kept, error] = simplifier.simplifyWithAttributes(index, position, 3, extra, 5, [0.4, 0.4, 0.4, 0.5, 0.5], null, triangles * 3, 1, ["Permissive"]);
    const order = new Map(); // only the vertices still in use
    const out = Uint16Array.from(kept, (v) => order.get(v) ?? (order.set(v, order.size), order.size - 1));
    const take = (from, size) => Float32Array.from([...order.keys()].flatMap((v) => [...from.subarray(v * size, v * size + size)]));
    const p = take(position, 3), axis = (k) => p.filter((_, i) => i % 3 === k);
    const bounds = { min: [0, 1, 2].map((k) => Math.min(...axis(k))), max: [0, 1, 2].map((k) => Math.max(...axis(k))) };
    meshes.push({ name: `lod_${n}`, primitives: [{
        attributes: { POSITION: accessor(p, "VEC3", 5126, 34962, bounds), NORMAL: accessor(take(normal, 3), "VEC3", 5126, 34962), TEXCOORD_0: accessor(take(uv, 2), "VEC2", 5126, 34962) },
        indices: accessor(out, "SCALAR", 5123, 34963), material: 0,
    }] });
    nodes.push({ name: `lod_${n}`, mesh: n });
    console.log(`lod_${n}: ${kept.length / 3} triangles, ${order.size} vertices, error ${error.toFixed(4)}`);
});

const textures = join(src, "textures", "LycorisRadiataTexture_");
const color = await sharp(`${textures}baseColor.png`).resize(1024).webp({ quality: 82 }).toBuffer();
const rough = (await sharp(`${textures}metallicRoughness.png`).stats()).channels[1].mean / 255; // glTF keeps roughness in green

// the original's nested transforms, kept as one parent chain around both copies
const chain = gltf.nodes.slice(0, 4).map((node, i) => ({ name: node.name, ...(node.matrix && { matrix: node.matrix }), children: i < 3 ? [i + 1] : nodes.map((_, n) => 4 + n) }));
const json = Buffer.from(JSON.stringify({
    asset: { version: "2.0", generator: "scripts/lily-lod.mjs", extras: gltf.asset.extras },
    extensionsUsed: ["EXT_texture_webp"], extensionsRequired: ["EXT_texture_webp"],
    scene: 0, scenes: [{ nodes: [0] }], nodes: [...chain, ...nodes], meshes,
    materials: [{ name: "lily", doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: +rough.toFixed(3) } }],
    textures: [{ extensions: { EXT_texture_webp: { source: 0 } } }], images: [{ mimeType: "image/webp", bufferView: view(color) }],
    accessors, bufferViews, buffers: [{ byteLength: offset }],
}));
const body = Buffer.concat(chunks), head = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, " ")]);
const u32 = (...n) => Buffer.from(Uint32Array.from(n).buffer);
const glb = Buffer.concat([u32(0x46546c67, 2, 28 + head.length + body.length), u32(head.length, 0x4e4f534a), head, u32(body.length, 0x004e4942), body]);
writeFileSync(new URL("../public/models/spider-lily/lily.glb", import.meta.url), glb);
console.log(`lily.glb ${(glb.length / 1024).toFixed(0)} KB (texture ${(color.length / 1024).toFixed(0)} KB, roughness ${rough.toFixed(2)})`);

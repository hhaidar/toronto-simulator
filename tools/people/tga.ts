/** Minimal TGA reader (types 2/3 raw and 10/11 run-length, 8/24/32 bit) → RGBA8, top row first. */
export interface Image { width: number; height: number; data: Uint8Array }

export function decodeTga(buf: Uint8Array): Image {
  const idLen = buf[0]!, cmap = buf[1]!, type = buf[2]!;
  const width = buf[12]! | (buf[13]! << 8), height = buf[14]! | (buf[15]! << 8), bpp = buf[16]!, desc = buf[17]!;
  if (cmap || ![2, 3, 10, 11].includes(type)) throw new Error(`unsupported TGA type ${type}`);
  const n = bpp >> 3, out = new Uint8Array(width * height * 4);
  const topDown = (desc & 0x20) !== 0;
  let p = 18 + idLen;
  const px = new Uint8Array(4);
  const read = () => {
    if (n === 1) { px[0] = px[1] = px[2] = buf[p]!; px[3] = 255; }
    else { px[0] = buf[p + 2]!; px[1] = buf[p + 1]!; px[2] = buf[p]!; px[3] = n === 4 ? buf[p + 3]! : 255; }
    p += n;
  };
  const put = (i: number) => {
    const x = i % width, y = (i / width) | 0, o = ((topDown ? y : height - 1 - y) * width + x) * 4;
    out[o] = px[0]!; out[o + 1] = px[1]!; out[o + 2] = px[2]!; out[o + 3] = px[3]!;
  };
  const total = width * height;
  if (type === 2 || type === 3) for (let i = 0; i < total; i++) { read(); put(i); }
  else for (let i = 0; i < total;) {
    const h = buf[p++]!, count = (h & 127) + 1;
    if (h & 128) { read(); for (let k = 0; k < count; k++) put(i++); }
    else for (let k = 0; k < count; k++) { read(); put(i++); }
  }
  return { width, height, data: out };
}

export async function readTga(path: string): Promise<Image> {
  return decodeTga(new Uint8Array(await Bun.file(path).arrayBuffer()));
}

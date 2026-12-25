/**
 * The few Chinese characters that stand on shop signs we draw ourselves, as outlines: `bun tools/landmarks/han.ts <folder of typefaces>` writes src/models/landmarks/han-data.ts.
 * Typeface: Noto Serif TC (SIL Open Font License 1.1), the file `NotoSerifTC[wght].ttf`; it is large and not part of the repository, its characters here are.
 */
import { join, resolve } from 'node:path';
import { Font, glyph } from './letters.ts';

const CHARS = '龍笙棧富豪麵家', dir = process.argv[2]; if (!dir) throw new Error('folder of typefaces?');
const f = new Font(await Bun.file(join(dir, 'NotoSerifTC[wght].ttf')).arrayBuffer(), { wght: 800 }), g = [...CHARS].map((ch) => glyph(f, ch));
await Bun.write(join(resolve(import.meta.dir, '../..'), 'src/models/landmarks/han-data.ts'), `/**\n * Written by tools/landmarks/han.ts, do not edit. Outlines of Noto Serif TC (SIL Open Font License 1.1); 400 units = cap height, a character is about 1.3 of it.\n */\nimport type { Cut } from './letters-data.ts';\nexport const HAN: Cut = { space: 200, k: {}, g: { ${g.join(', ')} } };\n`); console.log(`${CHARS.length} characters, ${(g.join('').length / 1024).toFixed(0)} KB`);

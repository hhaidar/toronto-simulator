/** Writes docs/credits/people.md from what a full build really used. */

const HEAD = `# People credits

All pedestrians (\`public/assets/people/\`) are made from one source:

**Microsoft Rocketbox Avatar Library**, © 2020 Microsoft, https://github.com/microsoft/Microsoft-Rocketbox, MIT License.
Reference: M. Gonzalez-Franco et al., "The Rocketbox library and the utility of freely available rigged avatars", Frontiers in Virtual Reality, 2020, https://doi.org/10.3389/frvir.2020.561558

## Used`;

const TAIL = `## Changes

\`tools/people/\` scales the avatars to everyday heights, reduces the skeleton to 36 bones, builds three levels of detail, packs
body, head and hair textures into one image each, corrects skin and fabric colours, washes the soot off one face, paints over
printed words and labels on clothing, and re-times the recordings into seamless loops with feet that stay on the ground. For
venues and bicycles it bends arms, hands and legs on top of the recordings, so that they meet the glass, the table, the bar, the
wall, the handlebar and the pedals. Where two ids name the same avatar, the second one is another figure of the first: heavier,
slimmer, curvier, taller or shorter, with the same picture. \`r1\` to \`r5\` are \`Sports_Male_04\` running without his shirt: \`tools/people/bare.ts\` paints chest and back from the skin of his arms, gives two of them darker skin, other hair and a beard, and \`extras.ts\` adds cap, sports glasses and watch, which are original to this project.
Three Sikh men, two Middle Eastern men and one from Eastern Europe are made by \`tools/people/cab.ts\` of figures from the same library: \`s1\` (body of Wood_Male_01, head of
Male_Adult_15), \`s2\` (Male_Adult_05), \`s3\` (Male_Adult_08), \`e1\` (Business_Male_06), \`e2\` (Male_Adult_13), \`e3\` (body of Male_Adult_04, head of Male_Adult_14), with skin, hair and beards painted anew; the dastars,
the long beards and the moustaches are geometry and pictures original to this project. \`wear.webp\` and \`wear.json\` say where in the pictures hair, upper and lower garment are and which
colour they have there; the program gives them other colours by that (\`src/world/looks.ts\`). Getting into a taxi, the phone in people's hands and the bicycle helmet are original to this project.
Four police officers are made by \`tools/people/police.ts\` of figures from the same library: \`p1\` (body of Security_Male_01, head of Male_Adult_11), \`p2\` (body of Security_Male_01, head of Business_Male_05),
\`p3\` (body of Female_Adult_01, head of Medical_Female_01) and \`p4\` (body of Female_Adult_01, head of Business_Female_01 with her hair pinned up and a deeper tone of skin). Their clothes are dyed; vest, lettering, radio, pouches and round patches are original to this project and show no crest, badge or name of a real force.
Three people in quilted winter jackets are made by \`tools/people/coat.ts\` in the same way: \`k1\` (body of Male_Adult_10, head of Male_Adult_16), \`k2\` (body of Male_Adult_17, head of Delivery_Male_01) and \`k3\` (body of Female_Adult_04, head of
Female_Adult_17); the quilting, zips and scarves are original to this project.

## Licence text

MIT License

Copyright (c) 2020 Microsoft

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;

export function credits(people: { id: string; avatar: string }[], recordings: string[]): string {
  const cells = people.map((p) => `| \`${p.id}\` | ${p.avatar} `), rows: string[] = [];
  for (let i = 0; i < cells.length; i += 3) rows.push(`${cells.slice(i, i + 3).join('')}|`);
  return `${HEAD}

Avatars (mesh, skeleton and colour textures, \`Assets/Avatars/\`):

| Id | Avatar | Id | Avatar | Id | Avatar |
| --- | --- | --- | --- | --- | --- |
${rows.join('\n')}

Motion capture (\`Assets/Animations/\`): ${recordings.map((r) => `\`${r}\``).join(', ')}.

${TAIL}
`;
}

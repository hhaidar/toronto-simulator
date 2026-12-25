/** Plumages of the pigeon. The painter knows six (4 white, 5 brown), painted are four: to show all, set 6 here and run tools/nature/coats.ts, which numbers the pictures of all other animals anew. */
export const PIGEON_COATS: number = 6;
/** How many coats all animals of index.ts have together; the pictures are painted by tools/nature/coats.ts, which checks this number. On its own, so that the page does not have to load the models. */
export const COATS = 30 + PIGEON_COATS;

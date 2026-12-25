/** In a finished build: the mark of every file, eight digits of its own content, by its path. `tools/build.ts` puts the list in; while developing it is empty and files go by their plain names. */
export const FILES: Readonly<Record<string, string>> = {};

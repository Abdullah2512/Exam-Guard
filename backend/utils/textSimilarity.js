/** Words that say little about what a question asks. */
const COMMON_WORDS = new Set(
  'a an and are as at be by do does for from how in is it its of on or that the their this to was what when where which who why will with you your'.split(' ')
);

const toWords = (text) =>
  new Set(
    (String(text).toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter((word) => !COMMON_WORDS.has(word))
  );

/** Share of the two texts' distinct words that both use, from 0 to 1. */
const getSimilarity = (first, second) => {
  const a = toWords(first);
  const b = toWords(second);
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const word of a) if (b.has(word)) shared += 1;
  return shared / (a.size + b.size - shared);
};

module.exports = { getSimilarity };

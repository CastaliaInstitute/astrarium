export const chromosomeLength = 45090682;
export const referenceAssembly = 'T2T-CHM13 v2.0';
export const referenceLink = 'https://www.ncbi.nlm.nih.gov/nuccore/NC_060945.1';
export const chromosomeSample = {
  id: 'Chromosome 21', chrom: 'chr21', start: 20000001, end: 20000144,
  assembly: referenceAssembly,
  sequence: 'GTCTTGGGGCTTGCACCCTCTGAAGCAATGCCTGAGCTGCATGTTGGCCCCTTTTAGCCATGGCTGGGATGCAGGGCAGGGCACAAAGCTCTGAGGCTGCATAAAGCGCAAGGCCGTAGGCCCACTACACAAAACCAATTTTTC'
};

let chromosome;
export async function readChromosome(start) {
  if (!Number.isInteger(start) || start < 1 || start > chromosomeLength - 143) {
    throw new RangeError('Select a start position between 1 and 45,090,539.');
  }
  chromosome ??= fetch(new URL('./assets/chr21-chm13.bin', import.meta.url))
    .then(async response => {
      if (!response.ok) throw new Error('The chromosome sequence could not be loaded.');
      const data = new Uint8Array(await response.arrayBuffer());
      if (data.length !== Math.ceil(chromosomeLength / 4)) throw new Error('Incomplete chromosome sequence.');
      return data;
    }).catch(error => { chromosome = undefined; throw error; });
  const data = await chromosome;
  let sequence = '';
  for (let position = start - 1; position < start + 143; position++) {
    const shift = 6 - 2 * (position % 4);
    sequence += 'TCAG'[(data[Math.floor(position / 4)] >> shift) & 3];
  }
  return { ...chromosomeSample, start, end: start + 143, sequence };
}

/** イラストは含めていない。必要なら Glyphlet の src/lib/svg/illustrations.ts で置き換える。 */
export const illustrationParts = {} as const;

export type IllustrationName = keyof typeof illustrationParts;

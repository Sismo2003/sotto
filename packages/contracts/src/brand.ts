// The project's name, for code. Mirrors /project.json: change both with `npm run rename -- <NewName>`.
export const BRAND = {
  /** Display name: persona default, admin UI, logs. */
  name: "Sotto",
  /** Lower-case slug: npm scope, default wake word, container and database names. */
  slug: "sotto",
} as const;

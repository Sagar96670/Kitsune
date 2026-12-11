const ANIME_MARKERS = /(^|[^a-z])(anime|animation|animated)([^a-z]|$)/i;

function values(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(values);
  if (typeof value === "string") return value.split(/[,|/]/).map((part) => part.trim()).filter(Boolean);
  if (value && typeof value === "object") {
    const item = value as Record<string, unknown>;
    return [item.name, item.label, item.title, item.value].flatMap(values);
  }
  return [];
}

/**
 * MovieBox is a mixed catalogue. Only positively identified anime is allowed
 * into Kitsune; subjectType alone is intentionally not enough because it
 * only distinguishes movie/series, not anime from live-action.
 */
export function isAnimeContent(input: any, sectionName = ""): boolean {
  const item = input?.subject ?? input?.data?.subject ?? input ?? {};
  if (item.isAnime === true || item.is_anime === true || item.isAnimation === true) return true;

  const section = String(sectionName || "");
  if (ANIME_MARKERS.test(section)) return true;

  const metadata = [
    item.type,
    item.mediaType,
    item.contentType,
    item.subjectTypeName,
    item.category,
    item.categories,
    item.genre,
    item.genres,
    item.tags,
    item.classify,
    item.classification,
    item.subCategory,
    item.sub_category,
  ].flatMap(values);

  return metadata.some((value) => ANIME_MARKERS.test(value));
}

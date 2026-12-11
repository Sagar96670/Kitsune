const ANIME_MARKERS = /(^|[^a-z])(anime|animation|animated)([^a-z]|$)/i;

function values(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(values);
  if (typeof value === "string") return value.split(/[,|/]/).map((part) => part.trim()).filter(Boolean);
  if (value && typeof value === "object") {
    const item = value as Record<string, unknown>;
    return [item.name, item.label, item.title, item.value, item.genre, item.type].flatMap(values);
  }
  return [];
}

/** Positive metadata classifier for mixed endpoints; the dedicated /animation
 * catalogue is trusted separately by the home route. */
export function isAnimeContent(input: any, sectionName = ""): boolean {
  const item = input?.subject ?? input?.data?.subject ?? input?.data ?? input ?? {};
  if (
    item.isAnime === true ||
    item.is_anime === true ||
    item.isAnimation === true ||
    item.is_animation === true
  ) return true;

  if (ANIME_MARKERS.test(String(sectionName || ""))) return true;

  const metadata = [
    item.type,
    item.typeName,
    item.mediaType,
    item.media_type,
    item.contentType,
    item.content_type,
    item.subjectTypeName,
    item.category,
    item.categories,
    item.genre,
    item.genres,
    item.genreList,
    item.genre_list,
    item.tags,
    item.tagList,
    item.classify,
    item.classification,
    item.subCategory,
    item.sub_category,
  ].flatMap(values);

  return metadata.some((value) => ANIME_MARKERS.test(value));
}

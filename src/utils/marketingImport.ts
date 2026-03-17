import type { NewsItem, Slide } from '../components/MarketingContext';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

const isNonEmptyString = (value: unknown) =>
  typeof value === 'string' && value.trim().length > 0;

const normalizeNumericId = (value: unknown) => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === 'string' && value.trim() !== '' && !Number.isNaN(Number(value))) {
    return Number(value);
  }

  return null;
};

export const validateSlidesImport = (payload: unknown): Slide[] => {
  if (!Array.isArray(payload)) {
    throw new Error('Slides file must contain a JSON array of slide objects.');
  }

  const slides = payload.map((item, index) => {
    if (!isRecord(item)) {
      throw new Error(`Slide ${index + 1} must be an object.`);
    }

    const id = normalizeNumericId(item.id);
    if (id === null) {
      throw new Error(`Slide ${index + 1} must include a numeric id.`);
    }

    if (!isNonEmptyString(item.title)) {
      throw new Error(`Slide ${index + 1} must include a title.`);
    }

    if (!isNonEmptyString(item.subtitle)) {
      throw new Error(`Slide ${index + 1} must include a subtitle.`);
    }

    if (!isNonEmptyString(item.image)) {
      throw new Error(`Slide ${index + 1} must include an image URL.`);
    }

    if (!isNonEmptyString(item.cta)) {
      throw new Error(`Slide ${index + 1} must include CTA text.`);
    }

    if (!isNonEmptyString(item.color)) {
      throw new Error(`Slide ${index + 1} must include a theme color.`);
    }

    return {
      id,
      title: String(item.title).trim(),
      subtitle: String(item.subtitle).trim(),
      description: typeof item.description === 'string' ? item.description.trim() : '',
      image: String(item.image).trim(),
      cta: String(item.cta).trim(),
      color: String(item.color).trim(),
    };
  });

  const ids = new Set<number>();
  for (const slide of slides) {
    if (ids.has(slide.id)) {
      throw new Error(`Slide ids must be unique. Duplicate id: ${slide.id}.`);
    }
    ids.add(slide.id);
  }

  return slides;
};

export const validateNewsImport = (payload: unknown): NewsItem[] => {
  if (!Array.isArray(payload)) {
    throw new Error('News file must contain a JSON array of news items.');
  }

  const newsItems = payload.map((item, index) => {
    if (!isRecord(item)) {
      throw new Error(`News item ${index + 1} must be an object.`);
    }

    const id = normalizeNumericId(item.id);
    if (id === null) {
      throw new Error(`News item ${index + 1} must include a numeric id.`);
    }

    if (!isNonEmptyString(item.content)) {
      throw new Error(`News item ${index + 1} must include content.`);
    }

    if (typeof item.active !== 'boolean') {
      throw new Error(`News item ${index + 1} must include a boolean active flag.`);
    }

    return {
      id,
      content: String(item.content).trim(),
      active: item.active,
    };
  });

  const ids = new Set<number>();
  for (const newsItem of newsItems) {
    if (ids.has(newsItem.id)) {
      throw new Error(`News ids must be unique. Duplicate id: ${newsItem.id}.`);
    }
    ids.add(newsItem.id);
  }

  return newsItems;
};

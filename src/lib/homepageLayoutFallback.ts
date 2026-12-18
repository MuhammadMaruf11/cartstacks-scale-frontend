export type HomepageLayoutSource = "draft" | "published" | "default";

export interface HomepageLayoutFallbackOptions<TLayout, TLegacy> {
  readDraft: () => Promise<unknown>;
  readPublished: () => Promise<unknown>;
  readLegacy: () => Promise<unknown>;
  isMissing: (error: unknown) => boolean;
  parseLayout: (value: unknown) => TLayout | null;
  parseLegacy: (value: unknown) => TLegacy;
  buildDefault: (legacy: TLegacy | null) => TLayout;
}

/** Unwraps the existing settings response forms and rejects malformed envelopes. */
export function unwrapSettingValue(raw: unknown): unknown {
  if (!isRecord(raw)) throw new Error("The Homepage setting response was invalid.");
  const wrapped = isRecord(raw.data) && Object.prototype.hasOwnProperty.call(raw.data, "value") ? raw.data : raw;
  if (!Object.prototype.hasOwnProperty.call(wrapped, "value")) throw new Error("The Homepage setting response was invalid.");
  return wrapped.value;
}

export async function loadHomepageLayout<TLayout, TLegacy>(
  options: HomepageLayoutFallbackOptions<TLayout, TLegacy>,
): Promise<{ layout: TLayout; source: HomepageLayoutSource }> {
  try {
    const value = await options.readDraft();
    const draft = options.parseLayout(value);
    if (!draft) throw new Error("The draft layout response was invalid.");
    return { layout: draft, source: "draft" };
  } catch (error) {
    if (!options.isMissing(error)) throw error;
  }

  const publishedValue = await readIfMissing(options.readPublished, options.isMissing);
  if (publishedValue !== null) {
    const published = options.parseLayout(publishedValue);
    if (!published) throw new Error("The published layout response was invalid.");
    return { layout: published, source: "published" };
  }

  const legacyValue = await readIfMissing(options.readLegacy, options.isMissing);
  if (legacyValue !== null) {
    const legacy = options.parseLegacy(legacyValue);
    return { layout: options.buildDefault(legacy), source: "default" };
  }

  return { layout: options.buildDefault(null), source: "default" };
}

async function readIfMissing(
  read: () => Promise<unknown>,
  isMissing: (error: unknown) => boolean,
): Promise<unknown | null> {
  try {
    const value = await read();
    return value === undefined || value === null ? null : value;
  } catch (error) {
    if (isMissing(error)) return null;
    throw error;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

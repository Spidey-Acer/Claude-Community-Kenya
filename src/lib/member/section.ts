/** One part of the member home: it either loaded or it did not. A failure never takes the page down. */
export type Section<T> = { ok: true; data: T } | { ok: false };

export async function section<T>(name: string, load: () => Promise<T>): Promise<Section<T>> {
  try {
    return { ok: true, data: await load() };
  } catch (error) {
    console.error(`[MEMBER_HOME] ${name} failed:`, error);
    return { ok: false };
  }
}

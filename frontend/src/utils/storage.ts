/** Browser storage that never throws (private windows, blocked site data). */
function wrap(area: () => Storage) {
  return {
    get(key: string): string | null {
      try {
        return area().getItem(key);
      } catch {
        return null;
      }
    },
    set(key: string, value: string | null): void {
      try {
        if (value === null) area().removeItem(key);
        else area().setItem(key, value);
      } catch {
        // Remembering this is a convenience only.
      }
    },
  };
}

export const tabStorage = wrap(() => sessionStorage);
export const deviceStorage = wrap(() => localStorage);

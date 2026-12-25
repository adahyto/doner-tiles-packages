import { InjectionToken, type Provider } from '@angular/core';

/** What a field says about an error: a text, or a function of the error, which may read signals (a language, for example). */
export type DnrErrorMessage = string | ((error: any) => string);

export interface DonerTilesOptions {
  /** Messages for `<dnr-error>` by the name of the error: `required`, `email`, `minlength`… `other` is for the rest. */
  errors?: Record<string, DnrErrorMessage>;
}

export const DONER_TILES = new InjectionToken<DonerTilesOptions>('DONER_TILES', { providedIn: 'root', factory: () => ({}) });

export function provideDonerTiles(options: DonerTilesOptions): Provider {
  return { provide: DONER_TILES, useValue: options };
}

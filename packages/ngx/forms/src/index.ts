import { DnrError, DnrField, DnrHint, DnrInput, DnrLabel } from './field';

export { DnrError, DnrField, DnrHint, DnrInput, DnrLabel };

/** Everything a field needs, for `imports` of a component. */
export const DNR_FIELD = [DnrField, DnrLabel, DnrInput, DnrHint, DnrError] as const;

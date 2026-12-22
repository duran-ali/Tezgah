/**
 * Three layouts, the same as in the style sheets: upright phones and tablets (everything in one column),
 * phones on their side (three slim columns) and wide screens.
 */
export const upright = () => matchMedia('(max-width: 900px) and (orientation: portrait)').matches;

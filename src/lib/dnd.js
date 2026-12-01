// Same as @dnd-kit/modifiers' restrictToVerticalAxis, without the extra package.
export const restrictToVerticalAxis = ({ transform }) => ({ ...transform, x: 0 });

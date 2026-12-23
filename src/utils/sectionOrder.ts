import { ResumeDocument, SectionType } from '../types/resume';

/**
 * Every section on the page, in the order a person reads it.
 *
 * Single-column templates still keep two lists (left/right) and the page
 * alternates between them, so both must be used here too. Two-column pages read
 * main column first, then the sidebar, whichever side it is on.
 */
export function visibleSections(doc: ResumeDocument): SectionType[] {
  const { leftSections: left, rightSections: right, singleColumn } = doc.layout;
  if (singleColumn) {
    const mixed = Array.from({ length: Math.max(left.length, right.length) }, (_, i) => [left[i], right[i]]).flat();
    return [...new Set(mixed.filter(Boolean))];
  }
  const sidebarOnLeft = !left.includes('experience') && right.includes('experience');
  return [...new Set(sidebarOnLeft ? [...right, ...left] : [...left, ...right])];
}

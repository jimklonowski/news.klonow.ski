// The paper's sections. A feed belongs to one of them (shared/utils/sources.ts) or to none: a
// newsroom's "top stories" feed is every subject at once, so what it carries shows on the front
// page only, unless another feed's copy of the same story puts it in a section.

export const SECTIONS = [
  { id: 'world', label: 'World' },
  { id: 'us', label: 'US' },
  { id: 'politics', label: 'Politics' },
  { id: 'business', label: 'Business' },
  { id: 'tech', label: 'Tech' },
  { id: 'science', label: 'Science & Health' },
  { id: 'sports', label: 'Sports' },
  { id: 'chicago', label: 'Chicago' }
] as const

export type SectionId = (typeof SECTIONS)[number]['id']

export const SECTION_IDS: readonly SectionId[] = SECTIONS.map(s => s.id)

export function isSectionId(value: unknown): value is SectionId {
  return typeof value === 'string' && (SECTION_IDS as readonly string[]).includes(value)
}

/** `Science & Health` for `science`. */
export function sectionLabel(id: SectionId): string {
  return SECTIONS.find(s => s.id === id)!.label
}

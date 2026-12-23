import { ResumeDocument, SectionType, TemplateDefinition, TemplateId } from '../types/resume';

/** Leaving one of these puts the sections back in the usual order. */
const TEMPLATES_WITH_OWN_ORDER: TemplateId[] = [
  'combined',
  'tech',
  'skill-based',
  'hybrid',
  'it',
  'functional',
  'college',
];

/**
 * Switches a resume to a template, keeping every section the person already has. Every template
 * is one column with no photo, which is what hiring software reads best.
 */
export function applyTemplate(
  prev: ResumeDocument,
  tpl: TemplateDefinition,
  keepCurrentStyle = false
): ResumeDocument {
  const existingAll = [...prev.layout.leftSections, ...prev.layout.rightSections];
  let nextLeft = prev.layout.leftSections;
  let nextRight = prev.layout.rightSections;

  if (tpl.defaultLeftSections && tpl.defaultRightSections) {
    const defaultSet = new Set([...tpl.defaultLeftSections, ...tpl.defaultRightSections]);
    const extras = existingAll.filter((s) => !defaultSet.has(s));
    nextLeft = tpl.defaultLeftSections.filter((s) => existingAll.includes(s));
    nextRight = [...tpl.defaultRightSections.filter((s) => existingAll.includes(s)), ...extras];
  } else if (TEMPLATES_WITH_OWN_ORDER.includes(prev.templateId)) {
    const defaultLeft: SectionType[] = ['experience', 'projects', 'education'];
    const defaultRight: SectionType[] = ['skills', 'achievements', 'languages', 'interests'];
    const defaultSet = new Set([...defaultLeft, ...defaultRight]);
    const extras = existingAll.filter((s) => !defaultSet.has(s));
    nextLeft = defaultLeft.filter((s) => existingAll.includes(s));
    nextRight = [...defaultRight.filter((s) => existingAll.includes(s)), ...extras];
  }

  return {
    ...prev,
    updatedAt: new Date().toISOString(),
    templateId: tpl.id,
    themeId: keepCurrentStyle ? prev.themeId : tpl.defaultThemeId,
    fontId: keepCurrentStyle ? prev.fontId : tpl.defaultFontId,
    layout: {
      ...prev.layout,
      singleColumn: true,
      columnBalance: 0,
      showPhoto: false,
      showListLabels: false,
      leftSections: nextLeft,
      rightSections: nextRight,
    },
    sectionSettings: keepCurrentStyle ? prev.sectionSettings : {},
  };
}

import { ResumeDocument, SectionType, TemplateDefinition } from '../types/resume';

/** Switches a resume to a template, keeping every section the person already has. */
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
    nextLeft = tpl.defaultLeftSections;
    nextRight = [...tpl.defaultRightSections, ...extras];
  } else if (
    prev.templateId === 'skill-based' ||
    prev.templateId === 'functional' ||
    prev.templateId === 'college'
  ) {
    const defaultLeft: SectionType[] = ['experience', 'projects', 'education'];
    const defaultRight: SectionType[] = ['skills', 'achievements', 'languages', 'interests'];
    const defaultSet = new Set([...defaultLeft, ...defaultRight]);
    const extras = existingAll.filter((s) => !defaultSet.has(s));
    nextLeft = defaultLeft;
    nextRight = [...defaultRight, ...extras];
  }

  return {
    ...prev,
    updatedAt: new Date().toISOString(),
    templateId: tpl.id,
    themeId: keepCurrentStyle ? prev.themeId : tpl.defaultThemeId,
    fontId: keepCurrentStyle ? prev.fontId : tpl.defaultFontId,
    layout: {
      ...prev.layout,
      singleColumn: tpl.defaultSingleColumn,
      columnBalance: 0,
      showPhoto: tpl.defaultShowPhoto,
      pictureStyle: tpl.defaultPictureStyle,
      leftSections: nextLeft,
      rightSections: nextRight,
    },
  };
}

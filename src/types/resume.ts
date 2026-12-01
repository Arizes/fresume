export type DocumentType = 'resume' | 'cover-letter';

export type TemplateId =
  | 'modern'
  | 'professional'
  | 'executive'
  | 'creative'
  | 'simple'
  | 'functional'
  | 'college'
  | 'basic'
  | 'tech'
  | 'skill-based'
  | 'general'
  | 'hybrid'
  | 'it'
  | 'minimalist'
  | 'traditional'
  | 'combined'
  | 'foundation'
  | 'heritage'
  | 'expanse'
  | 'impact'
  | 'precision'
  | 'endurance'
  | 'pulse'
  | 'structure';

export type TemplateHeaderStyle =
  | 'creative-banner'
  | 'basic-clean'
  | 'modern-split'
  | 'executive-classic'
  | 'simple-blackbar'
  | 'functional-asymmetric'
  | 'professional-3zone'
  | 'college-split'
  | 'skillbased-sidebar'
  | 'minimalist-centered'
  | 'hybrid-stacked'
  | 'traditional-notched'
  | 'general-chevron'
  | 'it-3zone-card'
  | 'tech-dual-card'
  | 'combined-asymmetric'
  | 'foundation-editorial'
  | 'heritage-framed'
  | 'expanse-panoramic'
  | 'impact-stripe'
  | 'precision-swiss'
  | 'endurance-topbar'
  | 'pulse-ribbon';

export type TemplateHeadingStyle =
  | 'accent-underline'
  | 'dark-underline'
  | 'none-stark'
  | 'circle-icon'
  | 'circle-icon-ruled'
  | 'diamond-ring-arrow'
  | 'square-outline-triangle'
  | 'square-filled-icon'
  | 'triple-bar-icon'
  | 'circle-outline-icon'
  | 'double-diamond-icon';

export type TemplateColumnMode =
  | 'single'
  | 'two-50-50'
  | 'left-sidebar-white'
  | 'left-sidebar-dark'
  | 'right-sidebar-tinted'
  | 'right-sidebar-shaded'
  | 'two-50-50-right-shaded';

export type TemplateSkillDisplay =
  | 'filled-pills'
  | 'outlined-chips'
  | 'outlined-capsules'
  | 'plain-grid'
  | 'borderless-inline'
  | 'stacked-tinted'
  | 'stacked-gray'
  | 'soft-pills';

export type TemplateBulletStyle =
  | 'disc'
  | 'hollow-circle'
  | 'accent-dot'
  | 'accent-square'
  | 'accent-triangle'
  | 'dash'
  | 'dash-bracket';

export type TemplateTimelineStyle = 'none' | 'hollow-circles' | 'solid-dots' | 'accent-tab' | 'dash-marker';

export type PaperSize = 'a4' | 'letter';
export type PictureStyle = 'circle' | 'rounded' | 'square' | 'cut-corner' | 'hexagon';
export type RatingStyle = 'pills' | 'bars' | 'dots' | 'stars' | 'minimal';
export type DateFormat = 'm-d-y' | 'd-m-y' | 'y-m-d';
export type ExperienceLevel = 'student' | 'graduate' | 'intermediate' | 'senior' | 'freelancer';
export type ColumnId = 'left' | 'right';

export type CoreSectionType =
  | 'experience'
  | 'education'
  | 'skills'
  | 'projects'
  | 'achievements'
  | 'languages'
  | 'interests';

export type SpecializedSectionType =
  | 'awards'
  | 'causes'
  | 'certificates'
  | 'cited-publications'
  | 'conferences'
  | 'freelance'
  | 'organizations'
  | 'publications'
  | 'references'
  | 'soft-skills'
  | 'teaching'
  | 'technical-skills'
  | 'testimonials'
  | 'volunteer';

export type CustomSectionType = `custom-${string}`;
export type SectionType = CoreSectionType | SpecializedSectionType | CustomSectionType;

export interface CustomSectionDefinition {
  id: CustomSectionType;
  label: string;
  kind: 'timeline' | 'simple' | 'skills';
}

export interface SectionEntry {
  id: string;
  title: string;
  subtitle?: string;
  location?: string;
  startDate?: string; // YYYY-MM
  endDate?: string;   // YYYY-MM or 'present'
  description?: string;
  listLabel?: string;
  bullets?: string[];
  contactName?: string;
  contactEmail?: string;
  level?: number;     // 1-5 for skills/languages
  proficiency?: string;
  gpa?: string;       // education only
  icon?: string;
  url?: string;
}

export interface HeaderData {
  fullName: string;
  title: string;
  summary: string;
  photoDataUrl?: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  linkedin: string;
  github: string;
  twitter?: string;
  stackoverflow?: string;
  dribbble?: string;
  medium?: string;
}

export interface CoverLetterData {
  recipientName: string;
  recipientTitle: string;
  companyName: string;
  companyAddress: string;
  date: string;
  salutation: string;
  bodyParagraphs: string[];
  signOff: string;
  showSignature?: boolean;
  signatureText?: string;
  signatureStyle?: 'script' | 'italic-serif' | 'clean';
}

export interface LayoutConfig {
  paperSize: PaperSize;
  singleColumn: boolean;
  columnBalance: number; // -11 to +11 discrete ruler steps
  margins: number;       // px (20 to 64)
  contentSpacing: number; // px (8 to 28)
  showListLabels: boolean;
  showPhoto: boolean;
  pictureStyle: PictureStyle;
  photoSize: number;     // px (64 to 120)
  showTitle: boolean;
  showSummary: boolean;
  showCreationDate: boolean;
  showPageNumber: boolean;
  pageNumberFormat: 'slash' | 'of';
  leftSections: SectionType[];
  rightSections: SectionType[];
}

export interface TypographyConfig {
  fontSize: number;      // px (11 to 17)
  wordSpacing: number;   // px (-1 to 4)
  letterSpacing: number; // px (-0.4 to 1.8)
  lineHeight?: number;   // multiplier (1.2 to 1.8, default 1.46)
}

export interface PreferencesConfig {
  dateFormat: DateFormat;
  dateSeparator: '/' | '-' | '.';
  useMonthName: boolean;
  presentLabel: string;
  experienceLevel: ExperienceLevel;
  country: string;
}

export interface SectionStyleSettings {
  ratingStyle: RatingStyle;
  showIcons: boolean;
}

export interface ResumeDocument {
  id: string;
  title: string;
  type: DocumentType;
  createdAt: string;
  updatedAt: string;
  templateId: TemplateId;
  themeId: string;
  customTheme?: {
    main: string;
    accent: string;
  };
  fontId: string;
  backgroundId: string;
  applyColorToBackground: boolean;
  layout: LayoutConfig;
  typography: TypographyConfig;
  preferences: PreferencesConfig;
  customSections?: CustomSectionDefinition[];
  sectionTitles: Partial<Record<SectionType, string>>;
  sectionSettings: Partial<Record<SectionType, SectionStyleSettings>>;
  header: HeaderData;
  sections: Partial<Record<SectionType, SectionEntry[]>>;
  coverLetter: CoverLetterData;
  targetJobTitle?: string;
  targetCompany?: string;
  targetJobDescription?: string;
}

export type AiProviderKind = 'local' | 'anthropic' | 'openai' | 'gemini' | 'ollama';

export interface AiProviderConfig {
  provider: AiProviderKind;
  apiKey: string;
  model: string;
  baseUrl?: string;
}

export type JobApplicationStatus = 'saved' | 'applied' | 'interviewing' | 'offer' | 'rejected';

export interface JobApplication {
  id: string;
  company: string;
  role: string;
  location: string;
  salary?: string;
  url?: string;
  status: JobApplicationStatus;
  jobDescription: string;
  documentId?: string;
  coverLetterId?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SavedSnippet {
  id: string;
  sectionType: SectionType;
  savedAt: string;
  entry: SectionEntry;
}

export interface TemplateDefinition {
  id: TemplateId;
  name: string;
  category: 'Classic' | 'Modern' | 'Creative' | 'Technical' | 'Executive';
  description: string;
  headerStyle: TemplateHeaderStyle;
  headingStyle: TemplateHeadingStyle;
  columnMode: TemplateColumnMode;
  timelineStyle: TemplateTimelineStyle;
  bulletStyle: TemplateBulletStyle;
  skillDisplay: TemplateSkillDisplay;
  languageStyle: 'bars' | 'grid-3' | 'grid-2' | 'stacked';
  defaultSingleColumn: boolean;
  defaultLeftRatio: number; // percentage e.g. 50, 33, 67
  defaultShowPhoto: boolean;
  defaultPictureStyle: PictureStyle;
  defaultThemeId: string;
  defaultFontId: string;
  defaultLeftSections?: SectionType[];
  defaultRightSections?: SectionType[];
  originallyPro?: boolean;
}

export interface ColorTheme {
  id: string;
  name: string;
  main: string;
  accent: string;
  muted: string;
  faint: string;
  textOnMain: string;
  group: string;
}

export interface FontOption {
  id: string;
  name: string;
  family: string;
  category: 'Sans-Serif' | 'Serif';
}

export interface BackgroundOption {
  id: string;
  name: string;
  cssPattern: (color: string) => string;
  backgroundSize?: string;
}

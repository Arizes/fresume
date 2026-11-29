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
  | 'combined';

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

export type SectionType = CoreSectionType | SpecializedSectionType;

export interface SectionEntry {
  id: string;
  title: string;
  subtitle?: string;
  location?: string;
  startDate?: string; // YYYY-MM
  endDate?: string;   // YYYY-MM or 'present'
  description?: string;
  bullets?: string[];
  contactName?: string;
  contactEmail?: string;
  level?: number;     // 1-5 for skills/languages
  proficiency?: string; // e.g. 'Native or Bilingual Proficiency'
  icon?: string;      // for interests / causes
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
}

export interface LayoutConfig {
  paperSize: PaperSize;
  singleColumn: boolean;
  columnBalance: number; // -15 to +15 (% shift from 50/50 or template default)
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
  fontId: string;
  backgroundId: string;
  applyColorToBackground: boolean;
  layout: LayoutConfig;
  typography: TypographyConfig;
  preferences: PreferencesConfig;
  sectionTitles: Partial<Record<SectionType, string>>;
  sectionSettings: Partial<Record<SectionType, SectionStyleSettings>>;
  header: HeaderData;
  sections: Partial<Record<SectionType, SectionEntry[]>>;
  coverLetter: CoverLetterData;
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
  headerVariant: 'banner' | 'split' | 'centered' | 'minimal' | 'sidebar-accent' | 'boxed';
  sectionHeadingVariant: 'underline' | 'pill' | 'left-bar' | 'uppercase-clean' | 'dotted' | 'filled';
  defaultSingleColumn: boolean;
  defaultLeftRatio: number; // percentage e.g. 60
  defaultThemeId: string;
  defaultFontId: string;
  originallyPro?: boolean;
}

export interface ColorTheme {
  id: string;
  name: string;
  main: string;
  accent: string;
  muted: string;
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

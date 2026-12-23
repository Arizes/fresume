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

/**
 * Template looks are built only from type, spacing, borders and background colours, so none of it
 * reaches the text a hiring system reads. Text always runs top to bottom in one order.
 */
export type TemplateHeaderStyle =
  | 'plain'
  | 'contact-lines' // thin lines above and below the contact details
  | 'double-rule' // double lines above and below everything
  | 'stripes' // a thick and a thin stripe under the header
  | 'underbar' // short accent bar under the title
  | 'bar' // thick upright bar beside the name
  | 'tint' // pale colour behind the header
  | 'accent-block' // solid accent colour
  | 'gradient' // main to accent, with one round corner
  | 'grid' // solid colour with faint graph-paper lines
  | 'window' // rounded dark panel set in from the page edge
  | 'strip' // solid name block with a pale strip for the contacts
  | 'shapes'; // geometric shapes in the corner

export type TemplateHeadingStyle =
  | 'plain'
  | 'accent-rule' // accent colour, line below
  | 'hairline' // thin grey line below
  | 'line-above' // strong line above
  | 'flanked' // centered between two lines
  | 'double' // centered over a double line
  | 'centered'
  | 'tag' // solid label
  | 'solid' // full-width solid band
  | 'left-bar'
  | 'bleed' // pale band that runs off both page edges
  | 'two-tone' // thin line with a thick accent start
  | 'tab-above' // the same, above the heading
  | 'short-rule' // short accent bar below
  | 'capsule' // rounded pale band
  | 'outline' // outlined label
  | 'cursor'; // small accent block in front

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
  /** Website of the company or school. Its name links here. */
  url?: string;
  /** Small PNG saved with the resume, so printing needs no other site. */
  logoDataUrl?: string;
  /** The company name the link and logo were looked up for. */
  logoFor?: string;
  /** They were filled in automatically and not confirmed yet. */
  logoAsk?: boolean;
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
  /** Company logos beside entries. On unless set to false. */
  showLogos?: boolean;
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
  align: 'left' | 'center';
  header: TemplateHeaderStyle;
  nameColor: 'main' | 'accent' | 'ink';
  /** Name size relative to the body text. Long names shrink a little. */
  nameSize: number;
  nameCaps?: boolean;
  /** Second typeface for the name and headings, used while the template's own font is selected. */
  display?: { family: string; weight: number; italic?: boolean };
  /** Contact details in a row with separators, or as cells with a line on top. */
  contacts?: 'cells';
  heading: TemplateHeadingStyle;
  /** Headings are small capitals unless this gives a size for normal letters. */
  headingSize?: number;
  /**
   * Where the dates go. `leader` draws a dotted line from the title to the date. There is no
   * dates-in-the-margin option: readers that guess at columns then misplace the headings.
   */
  entry: 'dates-right' | 'dates-top' | 'leader' | 'stacked';
  /**
   * indent: headings hang to the left of the text. zebra: every other section is tinted.
   * lead: the first section shares the tinted header. ruled: thin lines between entries.
   */
  body?: 'indent' | 'zebra' | 'lead' | 'ruled';
  /** Decoration repeated on every page. */
  page?: 'frame' | 'rail' | 'edges';
  bullet: 'disc' | 'dash';
  defaultThemeId: string;
  defaultFontId: string;
  /** Section order. The page alternates between the two lists. */
  defaultLeftSections?: SectionType[];
  defaultRightSections?: SectionType[];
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

import { HeaderData, ResumeDocument, SectionEntry, SectionType, TemplateId } from './resume';

export type InterviewPhase =
  | 'welcome'
  | 'basics'
  | 'target'
  | 'experience'
  | 'education'
  | 'skills'
  | 'projects'
  | 'summary'
  | 'template'
  | 'refine';

export type ResumeOp =
  | {
      op: 'setHeader';
      fields: Partial<
        Pick<
          HeaderData,
          | 'fullName'
          | 'title'
          | 'summary'
          | 'email'
          | 'phone'
          | 'location'
          | 'website'
          | 'linkedin'
          | 'github'
        >
      >;
    }
  | {
      op: 'upsertEntry';
      section: SectionType;
      id?: string;
      match?: { title?: string; subtitle?: string };
      fields: Partial<Omit<SectionEntry, 'id' | 'bullets'>>;
      bullets?: string[];
    }
  | {
      op: 'setBullets';
      section: SectionType;
      id: string;
      bullets: string[];
    }
  | {
      op: 'addBullets';
      section: SectionType;
      id: string;
      bullets: string[];
    }
  | {
      op: 'editBullet';
      section: SectionType;
      id: string;
      index: number;
      text: string;
    }
  | {
      op: 'removeEntry';
      section: SectionType;
      id: string;
    }
  | {
      op: 'reorderEntries';
      section: SectionType;
      ids: string[];
    }
  | {
      op: 'setSkills';
      section?: 'skills' | 'technical-skills' | 'soft-skills';
      items: Array<{ title: string; level?: number }>;
      mode: 'merge' | 'replace';
    }
  | {
      op: 'setTarget';
      targetJobTitle?: string;
      targetCompany?: string;
      targetJobDescription?: string;
    }
  | {
      op: 'setTemplate';
      templateId: TemplateId;
      themeId?: string;
      reason: string;
    };

export interface OpDiffItem {
  id: string;
  label: string;
  section?: SectionType | 'header' | 'template' | 'target';
  entryId?: string;
  before?: string;
  after?: string;
}

export interface TemplateRecommendation {
  templateId: TemplateId;
  reason: string;
}

export interface AssistantTurn {
  reply: string;
  ops: ResumeOp[];
  followUps?: string[];
  chips: string[];
  phase: InterviewPhase;
  templateRecommendations?: TemplateRecommendation[];
  source: 'ai' | 'local';
  fallbackNote?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  phase?: InterviewPhase;
  fallbackNote?: string;
  chips?: string[];
  /** What this reply changed in the draft. */
  changes?: string[];
  /** The person pressed Stop before the reply finished. */
  stopped?: boolean;
}

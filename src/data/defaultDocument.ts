import { ResumeDocument, SectionEntry, SectionType, TemplateId } from '../types/resume';
import { applyTemplate } from '../utils/applyTemplate';
import { TEMPLATES } from './presets';

/** The look of a new resume, and the one picked first on the home page. */
export const STARTER_TEMPLATE: TemplateId = 'basic';

export function createId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function createEmptyEntry(
  sectionType: SectionType,
  customKind?: 'timeline' | 'simple' | 'skills'
): SectionEntry {
  // New entries start blank; the canvas shows placeholder hints until the user types.
  const id = createId();
  if (customKind === 'skills') return { id, title: '', level: 4 };
  if (customKind === 'simple') return { id, title: '', subtitle: '', description: '' };
  switch (sectionType) {
    case 'skills':
    case 'soft-skills':
    case 'technical-skills':
      return { id, title: '', level: 4 };
    case 'languages':
      return { id, title: '', level: 4, proficiency: 'Professional Working Proficiency' };
    case 'interests':
    case 'causes':
      return { id, title: '' };
    case 'references':
      return { id, title: '', subtitle: '', contactName: '', contactEmail: '' };
    case 'achievements':
    case 'awards':
    case 'certificates':
    case 'conferences':
    case 'publications':
    case 'cited-publications':
    case 'testimonials':
      return { id, title: '', subtitle: '', description: '' };
    default:
      return { id, title: '', subtitle: '', location: '', bullets: [''] };
  }
}

export function createDefaultDocument(
  type: 'resume' | 'cover-letter' = 'resume',
  title?: string
): ResumeDocument {
  const now = new Date().toISOString();
  return {
    id: createId(),
    title: title ?? (type === 'cover-letter' ? 'My Cover Letter' : 'Software Engineer Resume'),
    type,
    createdAt: now,
    updatedAt: now,
    templateId: 'modern',
    themeId: 'slate-teal',
    fontId: 'ubuntu',
    backgroundId: 'none',
    applyColorToBackground: false,
    layout: {
      paperSize: 'letter',
      singleColumn: false,
      columnBalance: 0,
      margins: 40,
      contentSpacing: 15,
      showListLabels: true,
      showPhoto: true,
      pictureStyle: 'circle',
      photoSize: 84,
      showTitle: true,
      showSummary: true,
      showCreationDate: false,
      showPageNumber: true,
      pageNumberFormat: 'of',
      leftSections: ['experience', 'projects', 'education'],
      rightSections: ['skills', 'achievements', 'languages', 'interests'],
    },
    typography: {
      fontSize: 13.5,
      wordSpacing: 0,
      letterSpacing: 0,
    },
    preferences: {
      dateFormat: 'm-d-y',
      dateSeparator: '/',
      useMonthName: true,
      presentLabel: 'Present',
      experienceLevel: 'senior',
      country: 'United States',
    },
    sectionTitles: {},
    sectionSettings: {
      skills: { ratingStyle: 'pills', showIcons: false },
      'technical-skills': { ratingStyle: 'bars', showIcons: false },
      'soft-skills': { ratingStyle: 'pills', showIcons: false },
      languages: { ratingStyle: 'dots', showIcons: false },
      interests: { ratingStyle: 'pills', showIcons: true },
      causes: { ratingStyle: 'pills', showIcons: true },
    },
    header: {
      fullName: 'Alex Rivera',
      title: 'Senior Full-Stack Engineer',
      summary:
        'Product-minded software engineer with 7+ years of experience building high-throughput web applications, design systems, and real-time collaborative editors. Passionate about clean architecture, web performance, and open-source tooling.',
      email: 'alex.rivera@example.com',
      phone: '+1 (555) 234-8910',
      location: 'Austin, TX',
      website: 'alexrivera.dev',
      linkedin: 'linkedin.com/in/alexrivera',
      github: 'github.com/alexrivera',
    },
    sections: {
      experience: [
        {
          id: createId(),
          title: 'Staff Frontend Engineer',
          subtitle: 'CloudScale Systems',
          location: 'Austin, TX (Hybrid)',
          startDate: '2023-03',
          endDate: 'present',
          bullets: [
            'Architected a real-time WYSIWYG document editor serving 420k+ monthly active users, cutting render latency by 58%.',
            'Led a team of 5 engineers migrating legacy jQuery views to React and TypeScript, reducing bundle size by 41%.',
            'Designed a CSS-variable theming engine supporting 70+ live color palettes and print-ready PDF exports.',
          ],
        },
        {
          id: createId(),
          title: 'Senior Software Engineer',
          subtitle: 'Northstar Analytics',
          location: 'Remote',
          startDate: '2020-01',
          endDate: '2023-02',
          bullets: [
            'Built an interactive SQL and dashboard studio handling 1.2M daily queries with sub-200ms p95 UI updates.',
            'Established automated accessibility (WCAG 2.1 AA) and CI visual regression checks across 65 UI components.',
          ],
        },
      ],
      projects: [
        {
          id: createId(),
          title: 'Fresumey Open-Source Builder',
          subtitle: 'Creator & Maintainer',
          startDate: '2025-01',
          endDate: 'present',
          bullets: [
            'Created a zero-paywall, privacy-first resume and cover letter studio with ATS scoring and 24 templates.',
          ],
        },
      ],
      education: [
        {
          id: createId(),
          title: 'B.S. in Computer Science',
          subtitle: 'University of Texas at Austin',
          location: 'Austin, TX',
          startDate: '2015-09',
          endDate: '2019-05',
          bullets: ['Graduated with Honors; Undergraduate Research Assistant in Human-Computer Interaction.'],
        },
      ],
      skills: [
        { id: createId(), title: 'TypeScript', level: 5 },
        { id: createId(), title: 'React / Next.js', level: 5 },
        { id: createId(), title: 'Node.js', level: 4 },
        { id: createId(), title: 'Tailwind CSS', level: 5 },
        { id: createId(), title: 'PostgreSQL', level: 4 },
        { id: createId(), title: 'System Design', level: 4 },
        { id: createId(), title: 'Web Performance', level: 5 },
        { id: createId(), title: 'GraphQL & REST', level: 4 },
      ],
      achievements: [
        {
          id: createId(),
          title: 'Engineering Excellence Award',
          subtitle: 'CloudScale Systems',
          startDate: '2024-11',
          description: 'Recognized for delivering the v2 editor ahead of schedule with 99.98% client stability.',
        },
        {
          id: createId(),
          title: 'Speaker — React Conf',
          subtitle: 'Zero-Jank Inline Editing',
          startDate: '2024-05',
          description: 'Presented DOM-native rich text and CSS custom-property layout techniques to 1,200+ engineers.',
        },
      ],
      languages: [
        { id: createId(), title: 'English', level: 5, proficiency: 'Native or Bilingual Proficiency' },
        { id: createId(), title: 'Spanish', level: 4, proficiency: 'Full Professional Proficiency' },
      ],
      interests: [
        { id: createId(), title: 'Open Source', icon: 'Code2' },
        { id: createId(), title: 'Trail Running', icon: 'Mountain' },
        { id: createId(), title: 'Typography', icon: 'BookOpen' },
        { id: createId(), title: 'Photography', icon: 'Camera' },
      ],
    },
    coverLetter: {
      recipientName: 'Hiring Manager',
      recipientTitle: 'VP of Engineering',
      companyName: 'Acme Technologies',
      companyAddress: '500 Innovation Way, San Francisco, CA',
      date: new Date().toISOString().slice(0, 10),
      salutation: 'Dear Hiring Manager,',
      bodyParagraphs: [
        'I am excited to apply for the Senior Full-Stack Engineer position at Acme Technologies. With over seven years of experience designing fast, accessible web applications and real-time editors, I admire Acme’s commitment to thoughtful developer tooling and user-first design.',
        'At CloudScale Systems, I led the architecture of our v2 collaborative editor—serving more than 420,000 monthly active users—where I reduced render latency by 58% and built a dynamic theming system from the ground up. Previously at Northstar Analytics, I spearheaded our design system and accessibility standards across 65 shared components.',
        'I would welcome the opportunity to bring my product sensibility, frontend architecture depth, and collaborative leadership to your engineering team. Thank you for your time and consideration.',
      ],
      signOff: 'Sincerely,',
    },
  };
}

/**
 * A new, empty resume: the same layout and styling defaults as the sample,
 * with no content. Fields show placeholder hints in the editor and print blank.
 */
export function createBlankDocument(title = 'Untitled Resume'): ResumeDocument {
  // One column and no photo: the layout hiring software reads most reliably.
  const start = TEMPLATES.find((t) => t.id === STARTER_TEMPLATE)!;
  const doc = applyTemplate(createDefaultDocument('resume', title), start);
  doc.header = {
    fullName: '',
    title: '',
    summary: '',
    email: '',
    phone: '',
    location: '',
    website: '',
    linkedin: '',
    github: '',
  };
  doc.sections = {
    experience: [createEmptyEntry('experience')],
    education: [createEmptyEntry('education')],
    skills: [createEmptyEntry('skills')],
    languages: [createEmptyEntry('languages')],
  };
  doc.layout = {
    ...doc.layout,
    leftSections: ['experience', 'education'],
    rightSections: ['skills', 'languages'],
  };
  doc.updatedAt = doc.createdAt;
  return doc;
}

/** True for the untouched built-in sample (so it can be swapped for a blank resume). */
export function isPristineSample(doc: ResumeDocument): boolean {
  return doc.type === 'resume' && doc.header?.fullName === 'Alex Rivera' && doc.createdAt === doc.updatedAt;
}

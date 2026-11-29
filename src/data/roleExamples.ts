import { createDefaultDocument, createId } from './defaultDocument';
import { ResumeDocument, TemplateId } from '../types/resume';

export interface RoleExamplePreset {
  id: string;
  role: string;
  category: 'Tech' | 'Product & Design' | 'Business & Finance' | 'Student & Career Start' | 'Executive';
  tagline: string;
  templateId: TemplateId;
  themeId: string;
  build: () => ResumeDocument;
}

export const ROLE_EXAMPLES: RoleExamplePreset[] = [
  {
    id: 'swe',
    role: 'Software Engineer',
    category: 'Tech',
    tagline: 'Full-stack architecture, TypeScript/React, measurable latency & scale metrics.',
    templateId: 'tech',
    themeId: 'charcoal-gold',
    build: () => {
      const doc = createDefaultDocument('resume', 'Software Engineer Resume');
      doc.templateId = 'tech';
      doc.themeId = 'charcoal-gold';
      doc.fontId = 'overpass';
      return doc;
    },
  },
  {
    id: 'product-manager',
    role: 'Product Manager',
    category: 'Product & Design',
    tagline: 'B2B SaaS roadmaps, retention growth, A/B experimentation & stakeholder alignment.',
    templateId: 'modern',
    themeId: 'navy-sky',
    build: () => {
      const doc = createDefaultDocument('resume', 'Product Manager Resume');
      doc.templateId = 'modern';
      doc.themeId = 'navy-sky';
      doc.fontId = 'ubuntu';
      doc.header = {
        fullName: 'Maya Lin',
        title: 'Senior Product Manager',
        summary:
          'Customer-obsessed Product Manager with 6+ years driving B2B SaaS growth, self-serve onboarding, and AI workflow products. Track record of lifting activation by 31% and shipping revenue-critical roadmaps with cross-functional teams.',
        email: 'maya.lin@example.com',
        phone: '+1 (415) 555-0192',
        location: 'San Francisco, CA',
        website: 'mayalin.pm',
        linkedin: 'linkedin.com/in/mayalin',
        github: '',
      };
      doc.sections.experience = [
        {
          id: createId(),
          title: 'Senior Product Manager — Growth & Activation',
          subtitle: 'PulseFlow SaaS',
          location: 'San Francisco, CA',
          startDate: '2022-06',
          endDate: 'present',
          bullets: [
            'Spearheaded self-serve onboarding redesign across 140K monthly signups, lifting day-14 activation by 31% and adding $2.4M ARR.',
            'Prioritized and launched an AI workflow assistant adopted by 48% of enterprise accounts within 90 days.',
            'Established weekly experimentation cadence running 40+ A/B tests per year with product analytics and design.',
          ],
        },
        {
          id: createId(),
          title: 'Product Manager',
          subtitle: 'Beacon Commerce',
          location: 'Seattle, WA',
          startDate: '2019-07',
          endDate: '2022-05',
          bullets: [
            'Owned checkout and billing roadmap processing $85M+ annual GMV, reducing cart abandonment by 14%.',
            'Partnered with Sales and Customer Success to launch tiered enterprise plans that grew average contract value by 22%.',
          ],
        },
      ];
      doc.sections.skills = [
        { id: createId(), title: 'Product Strategy', level: 5 },
        { id: createId(), title: 'A/B Testing', level: 5 },
        { id: createId(), title: 'SQL & Amplitude', level: 4 },
        { id: createId(), title: 'Agile / Scrum', level: 5 },
        { id: createId(), title: 'PRDs & Roadmapping', level: 5 },
        { id: createId(), title: 'Stakeholder Alignment', level: 5 },
        { id: createId(), title: 'Pricing & Packaging', level: 4 },
      ];
      doc.sections.education = [
        {
          id: createId(),
          title: 'B.A. in Economics & Cognitive Science',
          subtitle: 'UC Berkeley',
          location: 'Berkeley, CA',
          startDate: '2015-08',
          endDate: '2019-05',
          bullets: ['Dean’s Honors List; Product Management Club VP.'],
        },
      ];
      doc.sections.projects = [];
      doc.layout.leftSections = ['experience', 'education'];
      doc.layout.rightSections = ['skills', 'achievements', 'languages'];
      return doc;
    },
  },
  {
    id: 'data-analyst',
    role: 'Data Analyst / Scientist',
    category: 'Tech',
    tagline: 'Python, SQL, forecasting models, executive BI dashboards & revenue attribution.',
    templateId: 'hybrid',
    themeId: 'slate-teal',
    build: () => {
      const doc = createDefaultDocument('resume', 'Data Analyst Resume');
      doc.templateId = 'hybrid';
      doc.themeId = 'slate-teal';
      doc.fontId = 'roboto';
      doc.header = {
        fullName: 'Daniel Okafor',
        title: 'Senior Data Analyst',
        summary:
          'Analytical Data Specialist with 5+ years turning raw product and financial datasets into clear executive decisions using SQL, Python, dbt, and Tableau. Reduced reporting latency by 70% and uncovered $1.6M in retention opportunities.',
        email: 'daniel.okafor@example.com',
        phone: '+1 (312) 555-0147',
        location: 'Chicago, IL',
        website: 'danielokafor.io',
        linkedin: 'linkedin.com/in/danielokafor',
        github: 'github.com/dokafor-data',
      };
      doc.sections.experience = [
        {
          id: createId(),
          title: 'Senior Data Analyst',
          subtitle: 'Harbor Health Tech',
          location: 'Chicago, IL',
          startDate: '2022-02',
          endDate: 'present',
          bullets: [
            'Built automated dbt + Snowflake data models powering 25+ executive Tableau dashboards, cutting weekly reporting hours by 70%.',
            'Developed a Python churn-propensity model that flagged at-risk accounts 45 days early, preserving $1.6M in annual renewals.',
            'Designed statistical A/B test evaluation frameworks used across Marketing and Product teams.',
          ],
        },
        {
          id: createId(),
          title: 'Business Intelligence Analyst',
          subtitle: 'Midwest Logistics Group',
          location: 'Chicago, IL',
          startDate: '2020-01',
          endDate: '2022-01',
          bullets: [
            'Analyzed 12M+ shipment records in SQL and Python to optimize carrier routing, saving $420K in annual freight spend.',
            'Automated monthly KPI packs for C-suite leadership with 99.9% reconciliation accuracy.',
          ],
        },
      ];
      doc.sections.skills = [
        { id: createId(), title: 'SQL (Snowflake / Postgres)', level: 5 },
        { id: createId(), title: 'Python (Pandas / scikit-learn)', level: 5 },
        { id: createId(), title: 'dbt & Airflow', level: 4 },
        { id: createId(), title: 'Tableau / Power BI', level: 5 },
        { id: createId(), title: 'Statistical Modeling', level: 4 },
        { id: createId(), title: 'A/B Experimentation', level: 4 },
      ];
      doc.sections.education = [
        {
          id: createId(),
          title: 'M.S. in Applied Statistics',
          subtitle: 'Northwestern University',
          location: 'Evanston, IL',
          startDate: '2018-09',
          endDate: '2019-12',
          bullets: ['Thesis on time-series demand forecasting for multi-echelon supply chains.'],
        },
      ];
      return doc;
    },
  },
  {
    id: 'ux-designer',
    role: 'UX / Product Designer',
    category: 'Product & Design',
    tagline: 'Design systems, Figma prototyping, usability testing & WCAG accessibility.',
    templateId: 'creative',
    themeId: 'dusk-copper',
    build: () => {
      const doc = createDefaultDocument('resume', 'Product Designer Resume');
      doc.templateId = 'creative';
      doc.themeId = 'dusk-copper';
      doc.fontId = 'montserrat';
      doc.header = {
        fullName: 'Sofia Alvarez',
        title: 'Senior Product Designer',
        summary:
          'Human-centered Product Designer with 6+ years crafting intuitive SaaS workflows, accessible design systems, and research-backed interfaces. Increased task completion by 38% across flagship enterprise apps.',
        email: 'sofia.alvarez@example.com',
        phone: '+1 (646) 555-0188',
        location: 'New York, NY',
        website: 'sofiaalvarez.design',
        linkedin: 'linkedin.com/in/sofiaalvarez',
        github: '',
        dribbble: 'dribbble.com/sofiaalvarez',
      };
      doc.sections.experience = [
        {
          id: createId(),
          title: 'Senior Product Designer',
          subtitle: 'Kinetix Workspace',
          location: 'New York, NY',
          startDate: '2022-04',
          endDate: 'present',
          bullets: [
            'Led the end-to-end redesign of Kinetix’s collaborative canvas, raising user task completion rates by 38% and NPS by 19 points.',
            'Architected a 90-component Figma + React token design system with WCAG 2.1 AA contrast compliance, cutting UI QA defects by 45%.',
            'Moderated 60+ customer discovery and usability sessions to guide quarterly roadmap priorities.',
          ],
        },
      ];
      doc.sections.skills = [
        { id: createId(), title: 'Figma & Prototyping', level: 5 },
        { id: createId(), title: 'Design Systems', level: 5 },
        { id: createId(), title: 'UX Research', level: 5 },
        { id: createId(), title: 'Interaction Design', level: 5 },
        { id: createId(), title: 'WCAG Accessibility', level: 4 },
        { id: createId(), title: 'HTML / CSS / Tailwind', level: 4 },
      ];
      return doc;
    },
  },
  {
    id: 'college-intern',
    role: 'College Student / Intern',
    category: 'Student & Career Start',
    tagline: 'Education-forward layout highlighting coursework, capstone projects & leadership.',
    templateId: 'college',
    themeId: 'graphite-blue',
    build: () => {
      const doc = createDefaultDocument('resume', 'College Internship Resume');
      doc.templateId = 'college';
      doc.themeId = 'graphite-blue';
      doc.fontId = 'nunito';
      doc.preferences.experienceLevel = 'student';
      doc.layout.showPhoto = false;
      doc.layout.leftSections = ['education', 'projects', 'experience'];
      doc.layout.rightSections = ['skills', 'achievements', 'languages', 'interests'];
      doc.header = {
        fullName: 'Ethan Park',
        title: 'Computer Science Undergraduate — Software Engineering Intern',
        summary:
          'Motivated Computer Science junior (3.9 GPA) with hands-on internship and open-source experience in TypeScript, Python, and full-stack web apps. Eager to contribute clean, well-tested code to a collaborative engineering team.',
        email: 'ethan.park@university.edu',
        phone: '+1 (206) 555-0133',
        location: 'Seattle, WA',
        website: 'ethanpark.dev',
        linkedin: 'linkedin.com/in/ethanpark',
        github: 'github.com/ethanpark',
      };
      doc.sections.education = [
        {
          id: createId(),
          title: 'B.S. in Computer Science (GPA: 3.9/4.0)',
          subtitle: 'University of Washington',
          location: 'Seattle, WA',
          startDate: '2023-09',
          endDate: 'present',
          listLabel: 'Relevant Coursework',
          bullets: [
            'Data Structures & Algorithms, Operating Systems, Database Internals, Distributed Systems.',
            'Teaching Assistant for Intro to Software Design (mentored 45 students weekly).',
          ],
        },
      ];
      doc.sections.experience = [
        {
          id: createId(),
          title: 'Software Engineering Intern',
          subtitle: 'Cascade Cloud Labs',
          location: 'Seattle, WA',
          startDate: '2025-06',
          endDate: '2025-08',
          bullets: [
            'Built a real-time log filtering toolbar in React & TypeScript used daily by 120+ internal engineers.',
            'Wrote 35+ automated Playwright integration tests that caught 4 regression bugs before production launch.',
          ],
        },
      ];
      return doc;
    },
  },
  {
    id: 'executive',
    role: 'VP / Executive Director',
    category: 'Executive',
    tagline: 'Single-column authoritative layout built for P&L ownership, board strategy & org scale.',
    templateId: 'executive',
    themeId: 'obsidian-slate',
    build: () => {
      const doc = createDefaultDocument('resume', 'Executive Director Resume');
      doc.templateId = 'executive';
      doc.themeId = 'obsidian-slate';
      doc.fontId = 'merriweather';
      doc.layout.singleColumn = true;
      doc.layout.showPhoto = false;
      doc.layout.leftSections = ['experience', 'skills', 'education', 'achievements'];
      doc.layout.rightSections = [];
      doc.header = {
        fullName: 'Catherine Brooks, MBA',
        title: 'VP of Operations & Commercial Strategy',
        summary:
          'Transformational Operations Executive with 14+ years scaling multi-region SaaS and fintech organizations from $25M to $180M+ ARR. Proven track record in P&L governance, M&A integration, and building high-retention leadership teams.',
        email: 'catherine.brooks@example.com',
        phone: '+1 (212) 555-0174',
        location: 'Boston, MA',
        website: '',
        linkedin: 'linkedin.com/in/catherinebrooks',
        github: '',
      };
      doc.sections.experience = [
        {
          id: createId(),
          title: 'Vice President of Global Operations',
          subtitle: 'Vanguard Financial Software',
          location: 'Boston, MA',
          startDate: '2021-01',
          endDate: 'present',
          bullets: [
            'Directed a 140-person global operations organization with full $48M P&L accountability, expanding EBITDA margin from 16% to 29%.',
            'Led post-merger operational integration of two European acquisitions 6 weeks ahead of board schedule, realizing $6.5M in annual synergies.',
            'Reduced enterprise customer churn from 11% to 4.8% by launching executive QBR playbooks and predictive health scoring.',
          ],
        },
      ];
      doc.sections.skills = [
        { id: createId(), title: 'P&L Management', level: 5 },
        { id: createId(), title: 'M&A Integration', level: 5 },
        { id: createId(), title: 'Board Reporting', level: 5 },
        { id: createId(), title: 'Global Scaling', level: 5 },
        { id: createId(), title: 'Financial Forecasting', level: 5 },
        { id: createId(), title: 'Executive Leadership', level: 5 },
      ];
      doc.sections.education = [
        {
          id: createId(),
          title: 'Master of Business Administration (MBA)',
          subtitle: 'MIT Sloan School of Management',
          location: 'Cambridge, MA',
          startDate: '2012-09',
          endDate: '2014-05',
          bullets: ['Concentration in Enterprise Management & Corporate Finance.'],
        },
      ];
      return doc;
    },
  },
];

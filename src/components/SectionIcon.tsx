import React from 'react';
import {
  Award,
  BadgeCheck,
  BookOpen,
  Briefcase,
  Building2,
  Cpu,
  FolderGit2,
  GraduationCap,
  HandHeart,
  Heart,
  Languages,
  Layers,
  MessageSquareQuote,
  Presentation,
  Quote,
  Sparkles,
  Trophy,
  UserCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { SectionType } from '../types/resume';

const SECTION_ICON_MAP: Record<SectionType, React.ComponentType<{ className?: string }>> = {
  experience: Briefcase,
  education: GraduationCap,
  skills: Wrench,
  projects: FolderGit2,
  achievements: Trophy,
  languages: Languages,
  interests: Heart,
  awards: Award,
  causes: HandHeart,
  certificates: BadgeCheck,
  'cited-publications': Quote,
  conferences: Presentation,
  freelance: Layers,
  organizations: Building2,
  publications: BookOpen,
  references: UserCheck,
  'soft-skills': Sparkles,
  teaching: Presentation,
  'technical-skills': Cpu,
  testimonials: MessageSquareQuote,
  volunteer: Users,
};

export const SectionIcon: React.FC<{ type: SectionType; className?: string }> = ({
  type,
  className = 'h-3.5 w-3.5',
}) => {
  const Icon = SECTION_ICON_MAP[type] || Briefcase;
  return <Icon className={className} />;
};

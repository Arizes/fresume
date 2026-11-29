import React from 'react';
import {
  Award,
  Bike,
  BookOpen,
  Camera,
  Code2,
  Coffee,
  Compass,
  Cpu,
  Globe,
  Heart,
  Leaf,
  Lightbulb,
  Mountain,
  Music,
  Palette,
  Rocket,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Compass,
  Camera,
  BookOpen,
  Music,
  Code2,
  Mountain,
  Globe,
  Heart,
  Cpu,
  Palette,
  Bike,
  Coffee,
  Leaf,
  Award,
  Lightbulb,
  Rocket,
};

export const InterestIcon: React.FC<{ name?: string; className?: string }> = ({
  name = 'Compass',
  className = 'h-3.5 w-3.5',
}) => {
  const Comp = ICON_MAP[name] || Compass;
  return <Comp className={className} />;
};

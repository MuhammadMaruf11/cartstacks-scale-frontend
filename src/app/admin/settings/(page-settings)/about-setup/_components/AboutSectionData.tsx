export interface StatItem {
  number: string;
  label: string;
}

export interface AboutSection {
  id: string;
  sortIndex: number;
  type: "hero_banner" | "stats" | "mission_vision";
  name: string;
  isActive: boolean;
  content: {
    title?: string;
    subtitle?: string;
    image?: string;
    statsList?: StatItem[];
    missionText?: string;
    visionText?: string;
  };
}

// Starting template for the admin About Setup builder only — structure to
// edit from, not real content. Sections start inactive and with empty
// fields so that if an admin saves without filling them in, the public
// About page shows nothing rather than fabricated numbers/copy. The public
// page itself (about/_components/index.tsx) never falls back to this.
export const initialAboutSections: AboutSection[] = [
  {
    id: "1",
    sortIndex: 1,
    type: "hero_banner",
    name: "Main Hero Banner",
    isActive: false,
    content: {
      title: "",
      subtitle: "",
      image: "",
    },
  },
  {
    id: "2",
    sortIndex: 2,
    type: "stats",
    name: "Company Statistics",
    isActive: false,
    content: {
      statsList: [],
    },
  },
  {
    id: "3",
    sortIndex: 3,
    type: "mission_vision",
    name: "Mission & Vision",
    isActive: false,
    content: {
      missionText: "",
      visionText: "",
    },
  },
];

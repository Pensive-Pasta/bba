import type { ContentBlock } from "./StudioPage";
import type { HeroImage } from "./HeroMedia";

export interface Insight {
  _id?: string;
  title: string;
  slug: {
    current: string;
  };
  type: "news" | "projects" | "thinking";
  publishedAt: string;
  actualPublishedAt?: string;
  image?: HeroImage | null;
  contentBlocks?: ContentBlock[];
}

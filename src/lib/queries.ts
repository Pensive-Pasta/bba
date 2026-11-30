const youtubeVideoBlockProjection = `_type == "youtubeVideoBlock" => { url, caption }`;

// Shared by the existing Project, Insight and Studio block arrays.
const galleryBlockProjection = `
_type == "galleryBlock" => {
  heading,
  presentation,
  "images": coalesce(images, [])[]{
    _key,
    altText,
    decorative,
    caption,
    editorialLayout,
    crop,
    hotspot,
    asset->{ url, altText, metadata{ dimensions{ width, height } } }
  }
}`;

// Keep detail eligibility in one place, including for route enumeration.
export const caseStudyCondition = `_type == "project" && !(_id in path("drafts.**")) &&
  caseStudyEnabled == true && defined(slug.current) &&
  (defined(heroImage.asset->url) || defined(heroVideo.asset->url)) &&
  count(contentBlocks[_type == "textBlock" && length(pt::text(content)) > 0]) > 0`;

export const projectSummaryProjection = `
  _id,
  projectNumber,
  title,
  slug,
  postCode,
  county,
  year,
  type,
  typology,
  includeInWorkIndex,
  caseStudyEnabled,
  "caseStudyText": pt::text(contentBlocks[_type == "textBlock"].content[]),
  heroImage{ altText, decorative, crop, hotspot, asset->{ url, altText, metadata{ dimensions{ width, height } } } },
  "heroVideo": heroVideo.asset->{ url, mimeType },
  "imageUrl": heroImage.asset->url
`;

const homePageProjection = `{
  title,
  intro,
  "projectTiles": coalesce(projectTiles, [])[]{
    display,
    label,
    "project": select(coalesce(project->excludeFromHomepage, false) == false => project->{${projectSummaryProjection}})
  },
  "mediaProjects": *[_type == "project" && !(_id in path("drafts.**")) &&
    coalesce(excludeFromHomepage, false) == false &&
    defined(postCode) && postCode != "" &&
    defined(heroImage.asset->url)]{${projectSummaryProjection}},
  "postcodeProjects": *[_type == "project" && !(_id in path("drafts.**")) &&
    coalesce(excludeFromHomepage, false) == false &&
    defined(postCode) && postCode != ""]{_id, postCode},
  landingHeading,
  heroImage{ altText, decorative, crop, hotspot, asset->{ url, altText, metadata{ lqip, dimensions{ width, height } } } },
  "heroVideo": heroVideo.asset->{ url, mimeType },
  mobileHeroImage{ altText, decorative, crop, hotspot, asset->{ url, altText, metadata{ lqip, dimensions{ width, height } } } },
  "mobileHeroVideo": mobileHeroVideo.asset->{ url, mimeType },
  "landingFallbackProject": *[_type == "project" && slug.current == "copper-house" && coalesce(excludeFromHomepage, false) == false][0]{
    title,
    postCode,
    heroImage{ altText, decorative, crop, hotspot, asset->{ url, altText, metadata{ lqip, dimensions{ width, height } } } }
  },
  featuredPage{ pageSlug },
  seo{
    metaTitle,
    metaDescription,
    ogImage{ altText, crop, hotspot, asset->{ url, altText, metadata{ dimensions{ width, height } } } }
  }
}`;

export const getHomePageQuery = `*[_type == "homePage"][0]${homePageProjection}`;

const workPageProjection = `{
  title,
  description,
  featuredPage{ pageSlug },
  "projects": coalesce(projects, [])[]->{${projectSummaryProjection}},
  "indexProjects": *[_type == "project" && !(_id in path("drafts.**")) && includeInWorkIndex == true]{${projectSummaryProjection}},
  seo{
    metaTitle,
    metaDescription,
    ogImage{ altText, crop, hotspot, asset->{ url, altText, metadata{ dimensions{ width, height } } } }
  }
}`;

export const getWorkPageQuery = `*[_type == "workPage"][0]${workPageProjection}`;

export const getCaseStudiesQuery = `*[${caseStudyCondition}]{${projectSummaryProjection}}`;

const projectPageProjection = `{
  ${projectSummaryProjection},
  heroImage{ altText, decorative, crop, hotspot, asset->{ url, altText, metadata{ lqip, dimensions{ width, height } } } },
  "altText": heroImage.altText,
  mobileHeroImage{ altText, decorative, crop, hotspot, asset->{ url, altText, metadata{ lqip, dimensions{ width, height } } } },
  "mobileHeroVideo": mobileHeroVideo.asset->{ url, mimeType },
  seo{
    metaTitle,
    metaDescription,
    ogImage{ altText, crop, hotspot, asset->{ url, altText, metadata{ dimensions{ width, height } } } }
  },
  // Default to [] if missing
  "contentBlocks": coalesce(contentBlocks, [])[]{
    _type,
    _key,
    // imageBlock: default images to []
    _type == "imageBlock" => {
      "images": coalesce(images, [])[]{
        altText,
        decorative,
        caption,
        size,
        crop,
        hotspot,
        asset->{ url, altText, metadata{ dimensions{ width, height } } }
      }
    },
    // textBlock
    _type == "textBlock" => { content },
    ${youtubeVideoBlockProjection},
    ${galleryBlockProjection}
  },
      credits[] {
    label,
    value
  }
}
`;

export const getProjectBySlugQuery = `
*[${caseStudyCondition} && slug.current == $slug][0]${projectPageProjection}`;

const studioPageProjection = `{
  title,
  intro,
  featuredPage{ pageSlug },
  // Content blocks for sections
  "profileBlocks": coalesce(profileBlocks, [])[]{
    _type,
    _key,
    _type == "imageBlock" => {
      "images": coalesce(images, [])[]{
        altText,
        decorative,
        caption,
        size,
        crop,
        hotspot,
        asset->{ url, altText, metadata{ dimensions{ width, height } } }
      }
    },
    _type == "textBlock" => { content },
    ${galleryBlockProjection}
  },

  "valuesBlocks": coalesce(valuesBlocks, [])[]{
    _type,
    _key,
    _type == "imageBlock" => {
      "images": coalesce(images, [])[]{
        altText,
        decorative,
        caption,
        size,
        crop,
        hotspot,
        asset->{ url, altText, metadata{ dimensions{ width, height } } }
      }
    },
    _type == "textBlock" => { content },
    ${galleryBlockProjection}
  },

  "awardsBlocks": coalesce(awardsBlocks, [])[]{
    _type,
    _key,
    _type == "imageBlock" => {
      "images": coalesce(images, [])[]{
        altText,
        decorative,
        caption,
        size,
        crop,
        hotspot,
        asset->{ url, altText, metadata{ dimensions{ width, height } } }
      }
    },
    _type == "textBlock" => { content },
    ${galleryBlockProjection}
  },

  "peopleBlocks": peopleBlocks[]{
    _type,
    _key,
    _type == "imageBlock" => {
      "images": coalesce(images, [])[]{
        altText,
        decorative,
        caption,
        size,
        crop,
        hotspot,
        asset->{ url, altText, metadata{ dimensions{ width, height } } }
      }
    },
    _type == "textBlock" => { content },
    ${galleryBlockProjection}
  },

  // Legacy People intro remains available until People Content is populated.
  "peopleIntro": peopleIntro.content,

  // People list
  "people": coalesce(people, [])[]{
    name,
    position,
    bio,
    socialLink,
    email,
    "image": {
      "url": image.asset->url,
      "alt": coalesce(image.alt, image.asset->altText),
      "decorative": image.decorative
    }
  },

  // SEO
  seo{
    metaTitle,
    metaDescription,
    ogImage{ altText, crop, hotspot, asset->{ url, altText, metadata{ dimensions{ width, height } } } }
  }
}`;

export const getStudioPageQuery = `*[_type == "studioPage"][0]${studioPageProjection}`;

const insightsPageProjection = `{
  title,
  description,
  featuredPage{ pageSlug },
  seo{
    metaTitle,
    metaDescription,
    ogImage{ altText, crop, hotspot, asset->{ url, altText, metadata{ dimensions{ width, height } } } }
  }
}`;

export const getInsightPageQuery = `*[_type == "insightPage"][0]${insightsPageProjection}`;

const insightCondition = `_type == "insight" && !(_id in path("drafts.**")) && defined(slug.current)`;

export const getYouTubeThumbnailUrlsQuery = `*[(${caseStudyCondition}) || (${insightCondition})]{
  "urls": coalesce(contentBlocks[_type == "youtubeVideoBlock"].url, [])
}`;

export const getInsightsQuery = `*[${insightCondition}] | order(publishedAt desc){
  _id,
  title,
  slug,
  type,
  "image": (contentBlocks[_type in ["imageBlock", "galleryBlock"]].images[])[defined(asset->url)][0]{
    altText,
    decorative,
    crop,
    hotspot,
    asset->{ url, altText, metadata{ dimensions{ width, height } } }
  },
  "publishedAt": coalesce(publishedAt, _createdAt)
}`;

const insightPageProjection = `{
  _id,
  slug,
  title,
  _updatedAt,
  actualPublishedAt,
  "publishedAt": coalesce(publishedAt, _createdAt),
  seo{
    metaTitle,
    metaDescription,
    ogImage{ altText, crop, hotspot, asset->{ url, altText, metadata{ dimensions{ width, height } } } }
  },
  "contentBlocks": coalesce(contentBlocks, [])[]{
    _type,
    _key,
    _type == "imageBlock" => {
      "images": coalesce(images, [])[]{
        altText,
        decorative,
        caption,
        size,
        crop,
        hotspot,
        asset->{ url, altText, metadata{ dimensions{ width, height } } }
      }
    },
    _type == "textBlock" => { content },
    ${youtubeVideoBlockProjection},
    ${galleryBlockProjection}
  }
}
`;

export const getInsightBySlugQuery = `
*[${insightCondition} && slug.current == $slug][0]${insightPageProjection}`;

const contactPageProjection = `{
  title,
  description,
  featuredPage{ pageSlug },
  email,
  tel,
  manchesterTel,
  mapCards{
    locationA{ label, addressLines, postcodeBadge, mapsLink, embedSrc },
    locationB{ label, addressLines, postcodeBadge, mapsLink, embedSrc }
  },
  seo{
    metaTitle,
    metaDescription,
    ogImage{ altText, crop, hotspot, asset->{ url, altText, metadata{ dimensions{ width, height } } } }
  }
}
`;

export const getContactPageQuery = `
*[_type=="contactPage"][0]${contactPageProjection}`;

const legalPageProjection = `{
  title,
  lastUpdated,
  body,
  seo{
    metaTitle,
    metaDescription,
    ogImage{ altText, crop, hotspot, asset->{ url, altText, metadata{ dimensions{ width, height } } } }
  }
}
`;

export const getLegalPageQuery = `
*[_type=="legalPage"][0]${legalPageProjection}`;

// The authenticated drafts perspective resolves draft references too. Preview
// deliberately fetches by ID without public route/readiness restrictions.
export const previewDocumentQueries: Record<string, string> = {
  homePage: `*[_type == "homePage" && _id == $id][0]${homePageProjection}`,
  workPage: `*[_type == "workPage" && _id == $id][0]${workPageProjection}`,
  studioPage: `*[_type == "studioPage" && _id == $id][0]${studioPageProjection}`,
  insightPage: `*[_type == "insightPage" && _id == $id][0]${insightsPageProjection}`,
  contactPage: `*[_type == "contactPage" && _id == $id][0]${contactPageProjection}`,
  legalPage: `*[_type == "legalPage" && _id == $id][0]${legalPageProjection}`,
  project: `*[_type == "project" && _id == $id][0]${projectPageProjection}`,
  insight: `*[_type == "insight" && _id == $id][0]${insightPageProjection}`,
};

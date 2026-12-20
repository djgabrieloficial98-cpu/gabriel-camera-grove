export const pageMeta = (title: string, description: string) => ({
  meta: [
    { title: `${title} | DJ GABRIEL CAMERA` },
    { name: "description", content: description },
    { property: "og:title", content: `${title} | DJ GABRIEL CAMERA` },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ],
});

export const pageHead = (title: string, description: string) => ({
  meta: [
    { title: `${title} | GreyMarket` },
    { name: "description", content: description },
    { property: "og:title", content: `${title} | GreyMarket` },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ],
});

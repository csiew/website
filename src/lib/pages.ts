export type PageKey = "home" | "projects" | "posts" | "places" | "tags" | "not-found";
export type TabKey = "home" | "projects" | "posts" | "places";
export type MenuTab = { key: TabKey; label: string; href: string; colour: string };
export type PageMeta = { colour: string; activeTab: TabKey | null };

export const MENU_TABS: readonly MenuTab[] = [
  { key: "home", label: "Home", href: "/", colour: "#f4d23c" },
  { key: "projects", label: "Projects", href: "/projects", colour: "#f06a2c" },
  { key: "posts", label: "Posts", href: "/posts", colour: "#43c6ac" },
  { key: "places", label: "Places", href: "/places", colour: "#9c82e0" },
];

export const PAGE_META: Record<PageKey, PageMeta> = {
  home: { colour: "#f4d23c", activeTab: "home" },
  projects: { colour: "#f06a2c", activeTab: "projects" },
  posts: { colour: "#43c6ac", activeTab: "posts" },
  places: { colour: "#9c82e0", activeTab: "places" },
  tags: { colour: "#6dbe4e", activeTab: null },
  "not-found": { colour: "#3ba6dd", activeTab: null },
};

"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ICONS: Record<string, React.ReactNode> = {
  home: (
    <path d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z" />
  ),
  topics: <path d="M5 6h14M5 12h14M5 18h9" />,
  videos: (
    <>
      <rect x="6.5" y="3" width="11" height="18" rx="2.5" />
      <path d="m10.5 9.5 4 2.5-4 2.5z" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5.5" width="16" height="15" rx="2.5" />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
    </>
  ),
  series: (
    <>
      <rect x="3.5" y="6" width="17" height="12" rx="2.5" />
      <path d="M8 21h8M12 18v3M10 10l4 2-4 2z" />
    </>
  ),
  more: (
    <>
      <circle cx="6" cy="12" r="1.4" />
      <circle cx="12" cy="12" r="1.4" />
      <circle cx="18" cy="12" r="1.4" />
    </>
  ),
};
const TABS = [
  { href: "/", label: "Özet", icon: "home", match: (p: string) => p === "/" },
  {
    href: "/konular",
    label: "Konular",
    icon: "topics",
    match: (p: string) => p.startsWith("/konular"),
  },
  {
    href: "/videolar",
    label: "Videolar",
    icon: "videos",
    match: (p: string) => p.startsWith("/videolar"),
  },
  {
    href: "/dizi",
    label: "Dizi",
    icon: "series",
    match: (p: string) => p.startsWith("/dizi"),
  },
  {
    href: "/takvim",
    label: "Takvim",
    icon: "calendar",
    match: (p: string) => p.startsWith("/takvim"),
  },
  {
    href: "/diger",
    label: "Diğer",
    icon: "more",
    match: (p: string) =>
      /^\/(diger|gorseller|marka|ses|otomasyon|kota|kalite)/.test(p),
  },
];

export const TabBar = () => {
  const pathname = usePathname();
  return (
    <div className="tabbar">
      <nav aria-label="Ana gezinme">
        {TABS.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={tab.match(pathname) ? "page" : undefined}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              {ICONS[tab.icon]}
            </svg>
            {tab.label}
          </Link>
        ))}
      </nav>
    </div>
  );
};

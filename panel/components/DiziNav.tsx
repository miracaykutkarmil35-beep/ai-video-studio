"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/dizi", label: "Kontrol paneli" },
  { href: "/dizi/diziler", label: "Diziler" },
  { href: "/dizi/konular", label: "Konu havuzu" },
  { href: "/dizi/hikaye", label: "Hikâye oluştur" },
  { href: "/dizi/takvim", label: "Yayın takvimi" },
  { href: "/dizi/kuyruk", label: "Üretim kuyruğu" },
  { href: "/dizi/hazir", label: "Hazır videolar" },
  { href: "/dizi/ses", label: "Seslendirme" },
  { href: "/dizi/karakterler", label: "Karakterler" },
  { href: "/dizi/mekanlar", label: "Mekânlar" },
  { href: "/dizi/ayarlar", label: "Ayarlar" },
  { href: "/dizi/kayitlar", label: "Kayıtlar" },
];

/** The drama studio's own sections, as a row that scrolls sideways. */
export const DiziNav = () => {
  const pathname = usePathname();
  const active = (href: string) =>
    href === "/dizi"
      ? pathname === "/dizi"
      : pathname.startsWith(href) ||
        (href === "/dizi/diziler" && pathname.startsWith("/dizi/bolum"));
  return (
    <nav className="chips" aria-label="Dizi stüdyosu bölümleri">
      {ITEMS.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={`chip ${active(item.href) ? "on" : ""}`}
          aria-current={active(item.href) ? "page" : undefined}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
};

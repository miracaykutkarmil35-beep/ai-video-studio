import Link from "next/link";
import { STATUS_LABEL } from "@/lib/data";

const TONE: Record<string, string> = {
  review: "warn",
  producing: "blue",
  reserved: "blue",
  approved: "good",
  shared: "good",
  used: "good",
  failed: "bad",
  skipped: "",
  available: "",
  pass: "good",
  warn: "warn",
  fail: "bad",
  ok: "good",
  warning: "warn",
  blocked: "bad",
  unknown: "",
};
const EXTRA: Record<string, string> = {
  pass: "Geçti",
  warn: "Uyarı",
  fail: "Başarısız",
  ok: "Uygun",
  warning: "Dikkat",
  blocked: "Engelli",
  unknown: "Bilinmiyor",
};
export const Status = ({ value }: { value: string }) => (
  <span className={`pill ${TONE[value] ?? ""}`}>
    {STATUS_LABEL[value] ?? EXTRA[value] ?? value}
  </span>
);

export const Header = ({
  eyebrow,
  title,
  lede,
  back,
}: {
  eyebrow?: string;
  title: string;
  lede?: string;
  back?: { href: string; label: string };
}) => (
  <header>
    {back ? (
      <Link href={back.href} className="back">
        ‹ {back.label}
      </Link>
    ) : null}
    {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
    <h1 className="title">{title}</h1>
    {lede ? <p className="lede">{lede}</p> : <div style={{ height: 14 }} />}
  </header>
);

export const Section = ({
  title,
  children,
  note,
}: {
  title?: string;
  children: React.ReactNode;
  note?: string;
}) => (
  <section className="section">
    {title ? <h2>{title}</h2> : null}
    {children}
    {note ? <p className="note">{note}</p> : null}
  </section>
);

export const LinkRow = ({
  href,
  title,
  sub,
  value,
}: {
  href: string;
  title: string;
  sub?: string;
  value?: React.ReactNode;
}) => (
  <Link href={href} className="row chev">
    <span className="grow">
      {title}
      {sub ? <span className="sub">{sub}</span> : null}
    </span>
    {value ? <span className="value">{value}</span> : null}
  </Link>
);

export const Row = ({
  title,
  sub,
  value,
}: {
  title: React.ReactNode;
  sub?: React.ReactNode;
  value?: React.ReactNode;
}) => (
  <div className="row">
    <span className="grow">
      {title}
      {sub ? <span className="sub">{sub}</span> : null}
    </span>
    {value !== undefined ? <span className="value">{value}</span> : null}
  </div>
);

import Link from "next/link";
import { Header, Status } from "@/components/ui";
import { getRecords, mediaUrl } from "@/lib/data";

const Library = async () => {
  const records = await getRecords();
  return (
    <>
      <Header title="Video kütüphanesi" lede={`${records.length} film`} />
      {records.length === 0 ? (
        <div className="banner">Henüz üretilmiş film yok.</div>
      ) : null}
      <div className="videos">
        {records.map((r) => {
          const cover = mediaUrl(r.cover?.file, r.cover?.url);
          return (
            <Link key={r.id} href={`/videolar/${r.id}`}>
              {cover ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  className="poster"
                  src={cover}
                  alt={`${r.title} kapağı`}
                  loading="lazy"
                />
              ) : (
                <div className="poster" />
              )}
              <div className="meta">
                {r.title}
                <div style={{ marginTop: 6 }}>
                  <Status value={r.status} />
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </>
  );
};
export default Library;

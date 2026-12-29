import { Submit } from "@/components/Submit";
import { Header, Row, Section } from "@/components/ui";
import { saveBrand } from "@/lib/actions";
import { getBrand } from "@/lib/data";

const NAMES: Record<string, string> = {
  night: "Gece",
  ice: "Buz",
  muted: "Soluk",
  accent: "Vurgu",
  accentDeep: "Koyu vurgu",
  cool: "Soğuk",
};

const Brand = async () => {
  const brand = await getBrand();
  return (
    <>
      <Header
        back={{ href: "/diger", label: "Diğer" }}
        title="Marka kimliği"
        lede="Yeni film planları bu kimlikle başlar. Üretilmiş filmler değişmez."
      />
      <form action={saveBrand}>
        <div className="card">
          <div className="field">
            <label htmlFor="series">Seri adı</label>
            <input
              id="series"
              name="series"
              className="input"
              defaultValue={brand.series}
              required
              maxLength={60}
            />
          </div>
          <div className="field">
            <label htmlFor="tagline">Slogan</label>
            <input
              id="tagline"
              name="tagline"
              className="input"
              defaultValue={brand.tagline}
              maxLength={120}
            />
          </div>
        </div>
        <Section title="Renk paleti">
          <div className="card swatches">
            {Object.entries(brand.palette).map(([key, value]) => (
              <label key={key} className="swatch">
                <input
                  type="color"
                  name={`color:${key}`}
                  defaultValue={value}
                  aria-label={NAMES[key] ?? key}
                />
                {NAMES[key] ?? key} · {value}
              </label>
            ))}
          </div>
        </Section>
        <div className="section">
          <Submit className="btn primary">Kaydet</Submit>
        </div>
      </form>
      <Section title="Logo ve yazı">
        <div className="card">
          <Row title="Logo" sub={brand.logoNote} />
          <Row
            title="Yazı tipi"
            sub={brand.typography.licence}
            value={brand.typography.family}
          />
        </div>
      </Section>
      <Section title="Anlatım dili">
        <div className="card">
          {brand.tone.map((t) => (
            <Row key={t} title={t} />
          ))}
        </div>
      </Section>
    </>
  );
};
export default Brand;

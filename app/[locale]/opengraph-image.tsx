/* eslint-disable @next/next/no-img-element */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Planoka — Vis ta ville autrement.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const CREAM = "#f5f0e8";
const INK = "#171717";
const ORANGE = "#e8610a";

const COPY = {
  fr: {
    line1: "Vis ta ville",
    line2: "Autrement",
    accent: "est ici.",
    subtitle: "Explore les bons plans autour de toi.",
    description:
      "Les meilleures adresses, sorties et découvertes locales réunies sur Planoka.",
  },
  en: {
    line1: "Experience you city",
    line2: "in a new way",
    accent: "right here.",
    subtitle: "Explore great finds around you.",
    description:
      "The best local places, outings and discoveries, all on Planoka.",
  },
};

const dataUrl = async (name: string, mime: string) => {
  const data = await readFile(join(process.cwd(), "public", name));
  return `data:${mime};base64,${data.toString("base64")}`;
};

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const copy = locale === "en" ? COPY.en : COPY.fr;

  const [logo, phone, photo] = await Promise.all([
    dataUrl("icons/logo.png", "image/png"),
    dataUrl("images/phone-graph.jpeg", "image/jpeg"),
    dataUrl("images/capture-graph.jpeg", "image/jpeg"),
  ]);

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        overflow: "hidden",
        backgroundColor: CREAM,
        color: INK,
      }}
    >
      <img
        src={photo}
        alt=""
        width={520}
        height={630}
        style={{ position: "absolute", top: 0, right: 0, objectFit: "cover" }}
      />
      {/* Fondu entre le fond crème et la photo */}
      <div
        style={{
          display: "flex",
          position: "absolute",
          top: 0,
          left: 678,
          width: 240,
          height: 630,
          backgroundImage: `linear-gradient(to right, ${CREAM}, rgba(245,240,232,0))`,
        }}
      />

      {/* Forme decorative derriere le telephone */}
      <div
        style={{
          display: "flex",
          position: "absolute",
          top: -90,
          left: 560,
          width: 240,
          height: 240,
          borderRadius: 120,
          backgroundColor: "#fbd9c2",
        }}
      />

      {/* Téléphone */}
      <div
        style={{
          display: "flex",
          position: "absolute",
          top: 40,
          left: 650,
          transform: "rotate(5deg)",
        }}
      >
        <img
          src={phone}
          alt=""
          height={750}
          style={{
            borderRadius: 48,
            boxShadow: "0 24px 60px rgba(99, 99, 99, 0.35)",
          }}
        />
      </div>

      {/* Texte */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          position: "absolute",
          top: 48,
          left: 64,
          width: 580,
        }}
      >
        <img
          src={logo}
          alt=""
          width={192}
          height={60}
          style={{ objectFit: "contain", objectPosition: "left" }}
        />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginTop: 36,
            fontSize: 66,
            lineHeight: 1.12,
          }}
        >
          <div style={{ display: "flex", WebkitTextStroke: `2px ${INK}` }}>
            {copy.line1}
          </div>
          <div style={{ display: "flex", WebkitTextStroke: `2px ${INK}` }}>
            {copy.line2}
          </div>
          <div
            style={{
              display: "flex",
              color: ORANGE,
              WebkitTextStroke: `2px ${ORANGE}`,
            }}
          >
            {copy.accent}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            width: 150,
            height: 7,
            borderRadius: 4,
            marginTop: 18,
            backgroundColor: ORANGE,
          }}
        />
        <div
          style={{
            display: "flex",
            marginTop: 30,
            fontSize: 27,
            WebkitTextStroke: `1px ${INK}`,
          }}
        >
          {copy.subtitle}
        </div>
      </div>
    </div>,
    size,
  );
}

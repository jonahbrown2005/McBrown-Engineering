import React from "react";
import {
  ArrowDownRight,

  Layers3,
  MapPin,
  SlidersHorizontal,
  ChartNoAxesColumnIncreasing,
  ShieldCheck,
  Clock3,
  Database,
  BrainCircuit,
  ListOrdered,
} from "lucide-react";
const features = [
  [ShieldCheck, "Property screening"],
  [Layers3, "Steel, aluminum & concrete"],
  [ChartNoAxesColumnIncreasing, "Regional price estimates"],
  [MapPin, "ZIP-based procurement"],
  [SlidersHorizontal, "Custom priorities"],
  [ListOrdered, "Ranked recommendations"],
  [Clock3, "Interactive comparisons"],
  [BrainCircuit, "AI material analysis"],
  [Database, "Sources & assumptions"],
] as const;
export const logo = (
  <img
    className="logo"
    src="/mcbrown-engineering-logo.svg"
    alt="McBrown Engineering · Design Intelligence"
  />
);
function Beam() {
  return (
    <svg
      className="beam"
      viewBox="0 0 430 280"
      aria-label="Isometric structural steel section"
      role="img"
    >
      <defs>
        <pattern id="grid" width="22" height="22" patternUnits="userSpaceOnUse">
          <path d="M22 0H0V22" fill="none" stroke="#86b2c3" opacity=".22" />
        </pattern>
      </defs>
      <rect width="430" height="280" fill="url(#grid)" />
      <g stroke="#8cccec" strokeWidth="1.7" strokeLinejoin="round">
        <path fill="#416b84" d="m52 121 213-86 96 25-212 88z" />
        <path
          fill="#25445b"
          d="m149 148 212-88v12l-212 88zM110 154l212-87v63l-212 87z"
        />
        <path fill="#416b84" d="m110 209 212-86 39 10-212 88z" />
        <path fill="#284d65" d="m149 221 212-88v13l-212 87z" />
        <path
          fill="#75a3b8"
          d="m52 121 97 27v12l-39-11v60l39 12v12l-97-27v-12l44 12v-61l-44-12z"
        />
      </g>
      <text
        x="22"
        y="268"
        fill="#a7cad9"
        fontSize="10"
        letterSpacing="2"
        fontFamily="monospace"
      >
        STRUCTURAL SECTION / ISOMETRIC
      </text>
    </svg>
  );
}
export function Intro() {
  const env = (import.meta as any).env;
  return (
    <>
      <header>
        <div className="wrap nav">
          {logo}
          <nav>
            {[
              ["Overview", "overview"],
              ["Key Features", "features"],
              ["Product Demo", "demo"],
              ["Product Developments", "developments"],
              ["Optimization Tool", "tool"],
            ].map(([t, id]) => (
              <a key={id} href={"#" + id}>
                {t}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <section className="hero">
        <div className="wrap herogrid">
          <div>
            <p className="eyebrow">McBrown Engineering</p>
            <h1>
              AI Engineering Design
              <br />
              Optimization Tool
            </h1>
            <h3>Smarter material selection. Informed engineering decisions.</h3>
            <p>
              Compare material properties, regional cost estimates and
              procurement timelines using your project priorities.
            </p>
            <a className="cta" href="#tool">
              Launch Optimization Tool <ArrowDownRight size={18} />
            </a>
          </div>
          <Beam />
        </div>
      </section>
      <main className="wrap intro">
        <section id="overview">
          <h2>Product overview</h2>
          <p>
            McBrown Engineering is an AI-enabled material optimization platform
            designed to help engineers evaluate material alternatives based on
            project-specific requirements. The tool combines engineering
            material properties, estimated material pricing, procurement
            considerations, and customizable optimization priorities to support
            efficient and informed material selection.
          </p>
        </section>
        <section id="features">
          <h2>Key features</h2>
          <div className="features">
            {features.map(([Icon, t]) => (
              <div key={t}>
                <Icon size={20} />
                {t}
              </div>
            ))}
          </div>
        </section>
        <div className="two">
          <section>
            <h2>How AI contributes</h2>
            <p>
              Clemson’s model uses project location, material grade and quantity
              to estimate prices and delivery windows. It explains tradeoffs and
              flags assumptions for verification. Deterministic calculations
              screen engineering properties and rank eligible materials.
              Structural safety requires professional review.
            </p>
          </section>
          <section id="demo">
            <h2>Product Demonstration</h2>
            {env.VITE_DEMO_EMBED && !env.VITE_DEMO_MP4 ? (
              <iframe title="Product demonstration" src={env.VITE_DEMO_EMBED} allowFullScreen />
            ) : (
              <video controls playsInline preload="metadata" aria-label="McBrown Engineering product demonstration" poster={env.VITE_DEMO_MP4 ? undefined : "/product-demo-poster.jpg"} src={env.VITE_DEMO_MP4 || "/product-demo.mp4"} />
            )}
          </section>
        </div>
        <section id="developments">
          <h2>Recent product developments</h2>
          <div className="three">
            {[
              [
                "AI-Powered Material Estimates",
                "Regional planning estimates expand on the original fixed sample prices and procurement times.",
              ],
              [
                "Location-Based Optimization",
                "Project ZIP codes inform local pricing, distribution and scheduling assumptions.",
              ],
              [
                "Expanded Material Selection",
                "Concrete adds five compressive strength classes alongside steel and aluminum.",
              ],
            ].map(([t, b]) => (
              <article key={t}>
                <h3>{t}</h3>
                <p>{b}</p>
              </article>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}


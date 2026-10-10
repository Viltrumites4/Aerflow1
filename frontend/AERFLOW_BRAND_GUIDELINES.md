# AerFlow — Brand Identity & Creative Study
> **Design Brief for Brand Identity & Logo Designers**  
> *Prepared for the AerFlow Digital Twin Platform*

---

## 1. Executive Summary & Brand Purpose

**Brand Name:** `AerFlow`  
*(Casing: Capital 'A', lowercase 'er', Capital 'F', lowercase 'low' — written as **AerFlow**)*

### Mission
> *"We believe a street's air shouldn't be a mystery. AerFlow turns live traffic and wind vectors into a street-level atmospheric twin that citizens, schools, and city planners can test before altering the physical city."*

### Brand Personality & Core Archetype
- **Scientific & Rigorous:** Grounded in Gaussian dispersion physics, real TomTom speed metrics, and Copernicus atmospheric data.
- **Architectural & Modern:** Crisp geometry, structured cards, generous whitespace, zero visual clutter.
- **Humanitarian & Civic:** Dedicated to protecting children's school gates, pedestrian corridors, and residential neighborhoods.
- **Calm & Optimistic:** Avoids apocalyptic dark smog or alarmist hazard imagery; presents clean, empowering, breathable solutions.

---

## 2. Logo Design Objectives & Creative Mandate

### The Current Placeholder
The web application currently utilizes a **geometric rounded squircle** (`rounded-xl` / `24%` corner radius) bearing an internal luminous soft gradient from electric violet to periwinkle (`#7c5cfc` $\rightarrow$ `#9d7bfd`).

### What the Logo Needs to Communicate
A successful emblem for **AerFlow** should harmonize three interlocking visual ideas:
1. **Atmosphere / Air / Plume:** Subtle laminar flow, breathability, wind vectors, pressure differentials.
2. **Fluid Flow & Kinetic Motion:** Traffic redirection, smooth diversion, continuous circulation without bottlenecks.
3. **Urban Topology & Digital Twin:** Spatial precision, street grid intersections, structural coordinates.

### Visual Pitfalls to Avoid
- ❌ **Do NOT use cliché green leaves or cartoon ecology trees:** AerFlow is an urban physics engine, not a generic recycling charity.
- ❌ **Do NOT use dark brown/yellow industrial smoke smog:** The aesthetic is clean, high-precision, and modern.
- ❌ **Do NOT use literal tailpipes or cars:** The focus is on the air fluid dynamics and civic safety, not motor vehicles.

### Deliverables Required from the Logo Designer
1. **Primary Horizontal Lockup:** `[Icon / Emblem] + AerFlow [Wordmark]` (for navigation header).
2. **Standalone App Icon / Mark:** Symmetrical or balanced emblem enclosed in a squircle or self-contained silhouette (for mobile icon, favicons 16×16 / 32×32, and browser tab avatars).
3. **Monochrome Form:** High-contrast 1-bit vector version (pure `#ffffff` on dark and pure `#0f172a` on light surfaces).
4. **Vector Source Files:** Clean SVG, AI/Figma components with pixel-snapped nodes.

---

## 3. Typography System

The application is built on a clean, geometric, humanistic typographic scale pairing an editorial grotesque for UI prose with an engineering monospace face for tabular numbers.

| Role | Font Family | Weights Used | Primary Usage |
| :--- | :--- | :--- | :--- |
| **Brand & Display Typography** | **Plus Jakarta Sans** | ExtraBold (800), Bold (700) | Hero headlines, section titles, card headers, brand wordmark |
| **Interface & Body Prose** | **Plus Jakarta Sans** | SemiBold (600), Medium (500), Regular (400) | Navigation links, body copy, descriptions, form labels |
| **Telemetry & Sensor Data** | **JetBrains Mono** | SemiBold (600), Regular (400) | PM2.5 concentrations, AQI scores, wind velocity, geographic coordinates |

### Typographic Formatting Rules
- **Headline Tracking:** Tight (`-0.02em` to `-0.03em`) for high impact and modern presence.
- **Wordmark Tracking:** Neutral to slightly tight (`-0.015em`).
- **Tabular Numerals:** Always rendered with `tabular-nums` / monospace alignment so numeric updates never cause layout jitter.

---

## 4. Color Palette Specifications

The AerFlow interface employs a bright, warm **porcelain studio** foundation with electric violet and periwinkle accents, paired with scientifically grounded spectral tiers for pollution deltas.

### A. Signature Brand Accents (Both Modes)

| Color Token | Hex Code | RGB | HSL | Visual Meaning |
| :--- | :--- | :--- | :--- | :--- |
| **Brand Primary (Violet)** | `#7c5cfc` | `rgb(124, 92, 252)` | `hsl(252°, 97%, 67%)` | Digital twin core, electric focus, signature emblem |
| **Brand Secondary (Periwinkle)** | `#9d7bfd` | `rgb(157, 123, 253)` | `hsl(256°, 97%, 74%)` | Gradient transition, subtle glow, interactive hover |
| **Deep Indigo** | `#4338ca` | `rgb(67, 56, 202)` | `hsl(245°, 58%, 51%)` | Primary button gradient start, structural emphasis |
| **Fuchsia Accent** | `#c026d3` | `rgb(192, 38, 211)` | `hsl(293°, 69%, 49%)` | Primary button gradient trailing edge, kinetic energy |

```css
/* Signature Brand Gradient */
background: linear-gradient(135deg, #7c5cfc 0%, #9d7bfd 100%);

/* Primary Action CTA Gradient */
background: linear-gradient(90deg, #11131f 0%, #4338ca 50%, #c026d3 100%);
```

---

### B. Light Mode Palette (Default Web Experience)

The light mode is designed around a calm, architectural **porcelain / pearl** environment that prevents eye fatigue while keeping map layers vivid.

| Token Name | Hex Code | Usage in Interface |
| :--- | :--- | :--- |
| **Canvas Background** | `#f4f6fa` | Full-page background, navigation backdrop |
| **Card & Panel Surface** | `#ffffff` | Elevated cards, popup windows, control panels |
| **Subtle Surface / Inputs** | `#f8fafc` | Input boxes, metric tile backgrounds, table headers |
| **Active Chip / Pill Fill** | `#f1f5f9` | Inactive tabs, quick-location chips, secondary controls |
| **Border & Hairline Stroke** | `#e8ecf4` | Card perimeters, horizontal dividers (`1px solid`) |
| **Input Focus Stroke** | `#e2e8f0` | Form field borders before focus |
| **Primary Text (Heading)** | `#0f172a` | Main headlines, card titles, key metric numbers |
| **Secondary Text (Body)** | `#475569` | Explanatory prose, bullet points, table text |
| **Muted Metadata** | `#64748b` | Sub-labels, wind directions, inactive nav links |
| **Subtle Captions** | `#94a3b8` | Micro-kickers, attribution notes, search placeholder |

---

### C. Dark Mode Palette (Night & Workstation Twin Mode)

For low-light operational consoles, command centers, and night monitoring.

| Token Name | Hex Code | Usage in Interface |
| :--- | :--- | :--- |
| **Obsidian Canvas** | `#0b0c10` | Full-page dark backdrop |
| **Panel Surface** | `#13141a` | Elevated dark workstation cards |
| **Card Hover State** | `#181a22` | Card hover elevations |
| **Structural Border** | `#232630` | Hairline panel boundaries |
| **Primary Light Text** | `#f8fafc` | High-contrast display headlines |
| **Secondary Cool Zinc** | `#cbd5e1` | Legible body prose |
| **Muted Telemetry Text** | `#64748b` | Timestamps, coordinates, inactive controls |

---

### D. Scientific Air Quality & Plume Delta Colors

These colors are standardized across the map dispersion plume, receptors, and analytics tables:

| Spectrum Role | Hex Code | Purpose |
| :--- | :--- | :--- |
| **Clean Air Improvement (Delta < 0)** | `#2563eb` / `#38bdf8` | Shows pollution drop, school gate protection, cleaner route |
| **Neutral Baseline (Delta = 0)** | `#ffffff00` (transparent) | Unaffected background terrain |
| **Pollution Surge / Spike (Delta > 0)** | `#ef4444` / `#f43f5e` | Severe vehicular exhaust pooling, bottleneck hotspot |
| **Cautionary Spillover** | `#f97316` / `#fb923c` | Moderate diversion absorption by secondary corridors |
| **Good AQI (0–50)** | `#10b981` | Green standard for safe ambient breathing air |
| **Moderate AQI (51–100)** | `#facc15` | Yellow standard for mild sensitivity warning |
| **Unhealthy AQI (101–200)** | `#f97316` $\rightarrow$ `#ef4444` | Red warning for sensitive & general population |
| **Hazardous AQI (301+)** | `#78350f` | Maroon health emergency indicator |

---

## 5. Shape Language, Radii & Depth System

AerFlow's visual world avoids sharp industrial corners and overly rounded jelly shapes in favor of **tailored modern radii**:

- **Viewport Canvas Containers:** `28px` (`rounded-[28px]`) with soft shadow `rgba(0, 0, 0, 0.06)`.
- **Primary Information Cards:** `20px` to `24px` (`rounded-[20px]`, `rounded-[24px]`).
- **Interactive Tiles & Form Inputs:** `12px` to `16px` (`rounded-xl`, `rounded-2xl`).
- **Navigation Controls & Filter Chips:** `9999px` (`rounded-full` pills).
- **Emblem / Logo Icon Radius:** Smooth squircle with curvature math `r ≈ 0.24 × width` (e.g., `40px` width has `10px` to `12px` radius).

---

## 6. Wordmark & Logo Construction Guidelines

```
   ┌─────────┐
   │  ╭───╮  │   AerFlow
   │  │   │  │   ═══════
   │  ╰───╯  │   Clean Airflow · Fluid Traffic · Urban Twin
   └─────────┘
      Emblem                     Wordmark
```

### Wordmark Anatomy
- **"Aer"**: Derived from Ancient Greek *ἀήρ (aēr)*, meaning atmosphere or the air we breathe. Rendered in medium-to-bold weight.
- **"Flow"**: Represents vehicular circulation, laminar wind current, and real-time computation.
- **Capitalization:** **AerFlow** with camel-case capitalization gives technical authority and product distinction.

### Recommended Symbol Concepts to Explore
1. **The Laminar Voxel / Plume Ribbon:** A geometric square or prism where interior isometric lines morph smoothly into aerodynamic curved streamlines.
2. **The Dynamic Twin Vector:** Interlocking geometric arrows forming an abstract loop or dual-current path (traffic diverted outward, clean air flowing inward).
3. **The Urban Isobar / Contour:** Topographic air quality isobars meeting clean structural street coordinates.

---

## 7. Designer Checklist for Brand Assets

- [ ] **Vector Scalability:** Performs legibly at 16×16px (browser favicon), 40×40px (header logo), and 512×512px (app store icon).
- [ ] **Contrast Verification:** Meets WCAG AAA contrast against both `#f4f6fa` (light canvas) and `#0b0c10` (dark obsidian).
- [ ] **Clear Space:** Minimum exclusion zone equal to the height of the letter **'A'** on all sides.
- [ ] **Color Mode Profiles:** Tested in sRGB for digital web application and CMYK for print collateral.

---

*Document generated for the AerFlow Digital Twin Engineering & Design Team.*

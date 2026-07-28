# Kanjie

An intelligent journal lookup website for quickly searching CAS Quartiles, JCR Quartiles, Emerging Journal Rankings, Impact Factors, and journal information. (I built this site with ChatGPT because I found journal selection and evaluation during research to be frustrating. I plan to keep expanding it with additional journal-related tools and resources that I encounter throughout my research.)

## Online Access

- GitHub Pages: <https://gaoruohan2006-beep.github.io/kanjie-journal-lookup/>

## Data Coverage

- CAS Journal Ranking 2025: 21,772 records
- JCR 2025 / JIF 2025: 22,643 records (released in 2026)
- Emerging Journal Ranking 2026: 22,299 records
- Merged Journal Database: 23,051 records

The dataset is primarily based on the annual community mirror provided by [hitfyd/ShowJCR](https://github.com/hitfyd/ShowJCR), with journals merged using ISSN as the primary identifier whenever possible.

The data is intended for academic learning, preliminary journal selection, and research reference only. For official manuscript submission, graduation requirements, academic evaluation, or research administration, please refer to the corresponding official platforms.

## Run Locally

```bash
npm ci
npm run dev
```

Build the static version for GitHub Pages:

```bash
npm run build:pages
```

The generated files will be located in `pages-dist/`. After pushing to the `main` branch, GitHub Actions will automatically deploy the website to GitHub Pages.

## Tech Stack

- React / TypeScript
- Next.js + vinext: Sites version
- Vite static build: GitHub Pages version
- GitHub Actions：自动发布

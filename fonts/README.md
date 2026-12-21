# Bundled fonts

Self-hosted so your site makes **no requests to Google** (privacy / GDPR friendly, and faster).
Files come from the [Fontsource](https://fontsource.org) project (latin + latin-ext subsets).
All families are licensed under the SIL Open Font License 1.1 (see `OFL-1.1.txt`):
Cormorant Garamond, Playfair Display, Bodoni Moda, DM Serif Display, Lora, Libre Baskerville,
Inter, Jost, Montserrat, DM Sans, Work Sans, Manrope.

To add a family: copy its `*-latin-*.woff2` / `*-latin-ext-*.woff2` files into `fonts/<name>/`
and add one line to `src/fonts.js`.

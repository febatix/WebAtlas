# Questions for Mukund

These are the open questions I could not answer from the project files. Everything else in the redesign is built and working. Answer these in place, or just tell me in chat and I will wire them in.

## 1. Public contact

The Terms, Privacy, and About pages all say corrections are welcome, but there is no real contact yet.

- Preferred contact: email, GitHub issues, or a contact form?
- If email: which address should be published?

## 2. Repository and live URL

`data/site.json` still has placeholders:

- `siteUrl`: `https://yourusername.github.io/webatlas`
- `githubRepo`: `https://github.com/yourusername/webatlas`

What are the real values? They feed canonical URLs, Open Graph tags, the sitemap, and the footer link.

## 3. Your name on the site

I used **Mukund** as the public maintainer name on the Terms page, the About page, and in the footer.

- Is `Mukund` the full name you want shown, or should it be `Mukund Sharma` or another form?
- Should there be a short bio line or a portfolio link (for example your personal site)?

## 4. Support / donations

The Terms page currently says the site is funded by the maintainer and has no commercial model. If you later add a tip jar or support link, that needs a sentence in the Terms so the "no sponsorship" claim stays accurate.

- Keep it fully non-commercial for now, or plan a support link?

## 5. Language menu

The language menu uses Google Translate for: English, Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Spanish, French, German, Japanese, Arabic.

- Add or remove any languages?

## 6. PWA icons

The manifest currently points at the SVG favicon. For a proper installable app it should have PNG icons at 192, 512, and a maskable 512.

- Do you want me to generate them from the atlas mark, or will you supply artwork?

## 7. Domain wording

The Terms page says hosting is paid by the maintainer. Correct that sentence if the site will be hosted free (GitHub Pages) and you want it stated that way.

## Notes

- Content is untouched: 12 site entries and 6 categories are exactly as they were.
- The collection feature stores everything in the browser only. No server, no account.
- `Terms` is linked in the footer, mobile navigation, sitemap, `llms.txt`, and `data/atlas-facts.json`.

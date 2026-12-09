# AI Agent Operations Guide

This directory (`agent/`) is **private to your automation agent**. The static site builder (`scripts/build.js`) never copies `agent/` into `dist/`, and `robots.txt` explicitly blocks `/agent/`.

## Purpose

Use these instructions whenever an automated or scheduled AI agent searches for new useful websites and publishes them to this repository.

## Files Managed by the Agent

1. `data/websites.json` - Public directory database (array of website objects).
2. `data/categories.json` - Public category definitions.
3. `agent/queue.json` - Private agent state: `searchTopics`, `candidateQueue`, `rejectedDomains`, and `lastRun`.

## Strict Addition Workflow

1. **Read current state first:**
   - Load `data/websites.json`, `data/categories.json`, and `agent/queue.json`.
   - Check existing `url` and `domain` values plus `agent/queue.json -> rejectedDomains` so you never add duplicates or previously rejected sites.
2. **Verify every candidate website:**
   - Confirm the URL resolves cleanly with HTTPS and provides genuine value without deceptive paywalls or malware.
   - Check the hostname against public phishing and malware blocklists before publishing.
   - For a GitHub repository, confirm the repository through the public GitHub API and reject archived, disabled, or unlicensed repositories unless the licence is clearly stated.
   - Prefer clean, canonical root URLs (for example `https://excalidraw.com` without tracking parameters).
3. **Fetch its icon, or accept the monogram fallback:**
   - Run `node scripts/fetch-logos.js` after editing the data. It reads `robots.txt`, downloads only the site's own icon, and records the source in `data/logos.json`.
   - Never bypass a 403, login wall, or `robots.txt` disallow to obtain an icon.
4. **Add a new category only when needed:**
   - If a site clearly belongs in a new category, append an entry to `data/categories.json`:
     ```json
     {
       "slug": "developer-tools",
       "name": "Developer Tools",
       "description": "Concise one-sentence description of what visitors find in this category.",
       "order": 7
     }
     ```
5. **Append the website object to `data/websites.json`:**
   Follow this exact schema:
   ```json
   {
     "slug": "unique-kebab-case-slug",
     "name": "Official Website Name",
     "url": "https://example.com",
     "domain": "example.com",
     "category": "existing-category-slug",
     "tagline": "One crisp benefit-led sentence under 110 characters.",
     "summary": "2-3 clear sentences explaining what the website does and why it stands out.",
     "detailedGuide": [
       "Paragraph 1: How to get started right away on the site.",
       "Paragraph 2: Core workflow or standout capability.",
       "Paragraph 3: Exporting, sharing, or advanced usage tip."
     ],
     "bestFor": "Short phrase listing the ideal user or task.",
     "keyFeatures": [
       "Concrete feature 1",
       "Concrete feature 2",
       "Concrete feature 3"
     ],
     "proTip": "One practical shortcut or power-user tip.",
     "pricing": "Free | Freemium | Paid | Open Source",
     "alternatives": ["existing-slug-1", "existing-slug-2"],
     "featured": false,
     "addedAt": "YYYY-MM-DD",
     "updatedAt": "YYYY-MM-DD"
   }
   ```
6. **Copywriting rules:**
   - Write in clear, direct English (the built-in live translator handles Hindi and other languages on the frontend).
   - Lead with user benefits rather than marketing fluff (avoid words like "seamless", "revolutionary", or "game-changing").
   - Avoid em-dashes in copy: use colons, commas, or periods instead.
7. **Update `agent/queue.json`:**
   - Remove published items from `candidateQueue`.
   - Log rejected domains under `rejectedDomains` with a short reason.
   - Update `lastRun` with the current ISO timestamp.
8. **Validate, verify, and build before committing:**
   ```bash
   node agent/validate.js
   node scripts/verify-sites.js
   node scripts/fetch-logos.js
   node scripts/build.js
   ```
   The build must exit with code `0`, and no entry may remain on a blocklist. Review `data/verification.json` and `data/logos.json` in the same commit.

## Daily Quota

- Target: **3 new entries every day** (`targetAdditionsPerRun` in `agent/queue.json`).
- Quality beats quota. Add only sites or repositories you have verified and would recommend to a friend.
- If a day does not give 3 good candidates, add the good ones you found and skip the rest of the quota. Never fill the quota with weak, broken, duplicate, or low-value entries.
- If no candidate passes the checks at all, make no commit that day. Only update `lastRun` in `agent/queue.json` so the next run knows the day was reviewed.

## GitHub Repositories

GitHub repositories count as normal entries in `data/websites.json`. They are welcome and encouraged.

- Use the repository page as `url` (for example `https://github.com/owner/repo`) and `github.com` as `domain`.
- Put the repository in the category that matches what it does, not in a separate category unless the category list clearly needs one.
- Set `pricing` to `Open Source` and list the licence in `keyFeatures` or `proTip`.
- Confirm the repository through the public GitHub API: it must exist, be public, not archived, and carry a visible licence file.
- Prefer well-known and actively maintained repositories: high star counts, recent commits, real docs. Famous projects that many people already search for are good picks.
- In the copy, explain what the project does and who it helps. Do not assume the reader already knows GitHub.

## Recommended Commit Format

```text
content(sites): add <Site Name> to <category-slug>
```

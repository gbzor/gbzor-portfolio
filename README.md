# Gabriel Azor: portfolio

My personal site: who I am, what I'm building, and how active I am on GitHub.
Live at **[gbzor.vercel.app](https://gbzor.vercel.app/)**.

![The home page: my name on either side of a portrait drawn in black squares](assets/share.png)

## Features

- **Black and white design.** The portrait and the GitHub calendar are drawn with the same squares, where size carries the information.
- **GitHub section.** A year of contributions, one square per day, plus the repositories I committed to most recently, including team projects.
- **Always available.** If GitHub can't be reached, the page shows a saved snapshot with its date.
- **Work and CV.** What I do at BitBit, my part in each project, and a CV to download.
- **Responsive and accessible.** Works from 320px phones to large monitors, with keyboard support, readable contrast and reduced-motion support.
- **Light.** No framework, no trackers and no third-party requests from the browser.

## Tech stack

| Part | Choice |
| --- | --- |
| Page | HTML, CSS, JavaScript |
| GitHub data | One Vercel Function (Node.js) calling the GitHub GraphQL API |
| Font | Instrument Sans, self-hosted ([Open Font License](assets/fonts/OFL.txt)) |
| Hosting | Vercel |

## Folder structure

```
├── index.html          The page
├── styles.css          All styles, with color tokens at the top
├── script.js           Navigation and the GitHub section
├── api/github.js       GET /api/github: live data, or the snapshot
├── lib/github-data.js  The GitHub query, project descriptions and filters
├── data/github.json    Saved snapshot
├── assets/             Font, portrait, screenshots, icon, CV
├── design/             Source photo and the script that draws the portrait
├── tests/              Tests for the GitHub data
└── vercel.json         Security headers and caching
```

## Run it locally

There is nothing to install. You need [Node.js](https://nodejs.org/) 22 or newer.

```bash
git clone https://github.com/gbzor/gbzor-portfolio.git
cd gbzor-portfolio
npx serve .
```

Open the address it prints. The GitHub section uses the snapshot when run this way.
To run the function too, use `npx vercel dev`.

Run the tests:

```bash
node --test
```

## Environment variables

| Name | Required | Purpose |
| --- | --- | --- |
| `GITHUB_TOKEN` | No | Keeps the GitHub section up to date. Without it, the page shows the snapshot. |

See [.env.example](.env.example) for a placeholder.

### Turn on live GitHub data

1. On GitHub, open **Settings > Developer settings > Personal access tokens > Fine-grained tokens** and choose **Generate new token**.
2. Under **Repository access**, choose **Public repositories**. Add no other permissions, and set an expiry date.
3. Copy the token.
4. On Vercel, open the project, then **Settings > Environment Variables**.
5. Add `GITHUB_TOKEN`, paste the token as the value, mark it as sensitive, and save it for Production.
6. Open **Deployments**, choose the latest one, and select **Redeploy**.

Check that it worked: the "Updated" date under the calendar shows today's date.

## Common edits

| To change | Edit |
| --- | --- |
| Experience, projects, tools, education or contact details | `index.html` |
| The CV | Replace `assets/Jason-Gabriel-M-Azor-CV.pdf`. Leave out private details such as a phone number, because the file is public |
| A repository's description, or which ones are hidden | `lib/github-data.js` |
| Colors | The tokens at the top of `styles.css` |
| The portrait | Replace `design/me.jpg`, then run `python design/portrait.py` |

## Deployment

Vercel deploys every push to `main`. Pull requests get their own preview link.
To undo a release, open **Deployments** on Vercel, choose an earlier one, and select **Instant Rollback**.

## Security

- The GitHub token is read on the server only. It is never sent to the browser, logged or committed.
- `/api/github` accepts no input, only answers `GET` and `HEAD`, and is cached so visits can't use up the GitHub limit.
- Private repositories are filtered out, even if a token could see them.
- GitHub data is added to the page as text, never as HTML, and repository links can only point to `github.com`.
- A strict Content Security Policy allows only this site's own files, and the site can't be framed.
- `.env` files are ignored by Git. If a token is ever exposed, revoke it on GitHub first, then replace it on Vercel.

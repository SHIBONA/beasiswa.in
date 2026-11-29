[![Verification](https://github.com/SHIBONA/beasiswa.in/actions/workflows/verification.yml/badge.svg)](https://github.com/SHIBONA/beasiswa.in/actions/workflows/verification.yml)

# beasiswa.in

beasiswa.in is a local scholarship finder that ranks programs by how well they match your academic background and study plans. You can fill in your profile by hand or upload a PDF of your CV to get started.

Each result explains its score so you can see how your GPA, language skills, and preferred destination affect the match. You can check which requirements you still need to meet, bookmark promising scholarships, and revisit past searches on your computer.

## Installation

Install [Git](https://git-scm.com/), [Bun](https://bun.sh/) 1.4 or later, and [Node.js](https://nodejs.org/) 22.13 or later.

Open a terminal in the folder where you want to keep the project. Clone the repository and enter the new project folder.

```sh
git clone https://github.com/SHIBONA/beasiswa.in.git
cd beasiswa.in
```

Install the dependencies, build the app, and start it locally.

```sh
bun install --frozen-lockfile
bun run build
bun start
```

Open [http://localhost:3000](http://localhost:3000). By default, the app uses sample scholarships. To search the web, copy `.env.example` to `.env`, set either `FIRECRAWL_API_KEY` or `ANTHROPIC_API_KEY`, and restart the app.

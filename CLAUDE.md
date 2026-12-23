# WebCV: how to work here

Facundo's CV: his room in 3D (three.js) and a classic CV, both rendered from `src/content.js`.
Read `DESIGN.md` before touching anything visual or adding a project.

## Branches

- `main` is production: every push to it deploys to facundosorasio.com.
- `staging` is where finished work waits to be checked. It never deploys.
- Task branches start from an up to date `staging`, one per task.

These rules replace any general instruction to merge to `main` when the tests pass.

1. Do the task in its branch, run it for real, and write and run its tests (`npm test`).
2. If everything passes, open a PR against `staging` and merge it.
3. Check `staging` as a whole: `npm test`, `npm run build` and `npm run preview`. For anything
   visual, send Facundo screenshots (desktop and phone size; the PDF too if the classic CV changed).
4. Stop there. `staging` goes to `main`, by PR, only when Facundo says so.

**The exception.** If Facundo says for a given task that it may go to production once its tests
pass, take it from `staging` to `main` without asking again. That covers only that task.

**Design always waits.** Anything that changes how the site looks or reads (layout, style, the
room, texts, which projects are shown) needs Facundo's own check first. The exception covers it
only if he says so explicitly for the design.

**New public repos go out alone.** Facundo approved that the daily run of `deploy.yml` publishes them
without his check, with the text of their GitHub description (see `tools/repos.js`).

Before merging `staging` to `main`, look at `git log origin/main..origin/staging`: everything
listed goes out. If it holds something not approved yet, say so and wait.

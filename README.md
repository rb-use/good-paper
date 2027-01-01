# Good Paper

A resume and cover letter builder that runs entirely in the browser. No account, no server, no database.

**Host it:** these are plain static files. Put them in a public GitHub repository, then Settings > Pages > Deploy from a branch > main > / (root). Any static host works.

**Run it locally:** `python3 -m http.server` in this folder, then open http://localhost:8000.

- `templates.js` and `pages.css`: the templates and page layout
- `data.js`: section types, example resume, suggested phrases
- `paste.js`: turns pasted text into resume sections or a cover letter, and holds the requests people can copy into an AI
- `pdf.js`: makes the PDF from the laid-out pages, with real text
- `app.js` and `app.css`: home screen, editor, saving
- `sw.js`: offline support. For every update, raise the number in `C` and the matching `?v=` numbers in `index.html`, so browsers pick up the new files at once.

Resumes are saved in each visitor's own browser and are never uploaded.
Fonts are under the SIL Open Font License (see `fonts/OFL-*.txt`). `vendor/` holds pdf-lib and fontkit, both MIT.

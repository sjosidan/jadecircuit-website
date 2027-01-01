# QuizReady Pack Studio

Read the [workflow guide](GUIDE.md) for study libraries, releases, and quiz nights. The [product review](STUDIO_DESIGN.md) covers design choices, evidence and proposed usability tests. Import examples from the examples folder in Quiz nights.

Run npm ci, npm test and npm run build in this directory with Node 24 on Windows or macOS. The build includes the editor and its dependencies from ../public/quizready/studio. No local server is needed.

Use File → Show drafts folder to locate the data. Back up the entire folder, including pictures. A previous version is retained per draft. Open it through Drafts to create a recovered copy. Edits save after 350 ms of inactivity and on normal close. Ctrl+S or Cmd+S saves immediately. Export a .quizpack for sharing. Drafts are local to the current computer.

For full regression coverage set STUDIO_FIXTURE to a local General v70 .quizpack before npm test. The test works on a temporary copy and skips when the file is absent. Keep this file outside the repository. After building, run npm run test:desktop to exercise a hidden Electron window against an isolated profile and verify exported files. To generate the illustrated tour, render slides 3 and 12 of the layouts.pptx fixture as layout3.png and layout12.png in the printed test directory. Run `node tour.cjs <test-directory> Tour.html`.

The manual Pack Studio for Mac workflow packages both architectures and applies an ad hoc signature. Distribution to other users requires appropriate signing and notarization.

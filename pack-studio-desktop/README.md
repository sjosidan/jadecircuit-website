# QuizReady Pack Studio

### Work side by side

Open or create the destination pack, choose **Side by side**, and select a saved source on the left. The top pack switcher changes the editable destination. **Swap** reverses the panes. Drag a set name to the grid to create a separate set, or drag selected rows onto the grid or a particular set. Shift selects a range and Ctrl or Command toggles individual rows. **Copy whole set** includes cards hidden by the search. Audio cards stay in their original pack.

In **Quiz nights**, choose **Side by side** to copy from a study pack or another saved night. Drop individual questions on the round you want, or drag a set or round name to add a round. Close the source to see the slide preview.

### Connect a public download library

Select a personal pack and choose **GitHub**. Run `gh auth login` in a terminal and use **Check account** to check the signed-in user. Create a dedicated public repository under your personal account with a README. Enter just its name and choose **Check & save**. Studio remembers the destination for this pack. **Release pack** saves a local file. Choose **Review release** and confirm public publishing separately. Anyone can download the included questions, answers and media. Subscribe on a phone under **Study packs → Add library** using the displayed link. For a temporary local transfer, use Wi-Fi after saving instead.


Read the [workflow guide](GUIDE.md) for study libraries, releases, and quiz nights. The [product review](STUDIO_DESIGN.md) covers design choices, evidence and proposed usability tests. Import examples from the examples folder in Quiz nights.

Run npm ci, npm test and npm run build in this directory with Node 24 on Windows or macOS. The build includes the editor and its dependencies from ../public/quizready/studio. No local server is needed.

Use File → Show drafts folder to locate the data. Back up the entire folder, including pictures. A previous version is retained per draft. Open it through Drafts to create a recovered copy. Edits save after 350 ms of inactivity and on normal close. Ctrl+S or Cmd+S saves immediately. Export a .quizpack for sharing. Drafts are local to the current computer.

For full regression coverage set STUDIO_FIXTURE to a local General v70 .quizpack before npm test. The General test uses isolated temporary storage and skips when the variable is absent. Keep this file outside the repository. After building, run npm run test:desktop to exercise a hidden Electron window against an isolated profile and verify exported files. With STUDIO_FIXTURE set this also runs the 50-question General regression. Keep the temporary general.pptx and general.quiz private and remove them after verification. On Windows with PowerPoint installed, run `./check-powerpoint.ps1 -Directory <test-directory>` to check slide counts and text bounds and to render the two example layouts for the illustrated tour. Run `node tour.cjs <test-directory> Tour.html`.

The manual Pack Studio for Mac workflow packages both architectures and applies an ad hoc signature. Distribution to other users requires appropriate signing and notarization.

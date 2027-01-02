# QuizReady Pack Studio 1.4

## Run a weekly paper quiz

For a saved venue, choose **Quiz nights → Weekly quiz… → Saved venue → Generate next week**. Studio uses that venue’s latest setup even if another project is open. The host kit checkbox opens a single ZIP save dialog for the PowerPoint, team PDF and editable project. Turn it off to review the new draft before exporting.

Studio reserves saved weekly drafts immediately. It checks card identity, normalized wording, answers and picture keys across all reserved and hosted nights at that venue. A different wording with a different answer and different pictures can still cover a similar fact. To discard a draft from the rotation, use **Set up or change the open quiz → Venue history → Release**. The project stays on disk.

### First setup

1. Start in **Quiz nights**. You can use a previous night, create a new one or import a **Weekly template** PowerPoint. Use a cover followed by one divider per round. Importing a deck of actual questions would treat each slide after the cover as a round.
2. Open **Weekly quiz…**. Choose a venue or enter its name. Open **Set up or change the open quiz**. For each round choose the question count, source pack, text or pictures, optional search words and study sets. Select **Save setup** to remember the format. Leave the pack filter on **All active packs** to combine libraries. Keep different venues under distinct names.
3. Set **New date** to the date you will play. It defaults to a week after **This night**. Choose **Create fresh night**. Studio saves a separate project. Round order, theme, instructions, scoring, breaks, backgrounds and question filters carry over. The original stays intact. If a round runs short, reduce the count or broaden its filter. Studio will never automatically fall back to played cards.
4. Review the draws. Keywords search titles, prompts, answers, explanations and tags. For a more tightly themed round use a dedicated source pack. The draw uses individual text and picture cards. Add lists or hand-written questions yourself. Check connections, tie-breakers and other linked questions manually.
5. Choose **Questions only** for a separate projector deck. Use **Team sheets…** for a PDF on A4 or US Letter with the team name on every page, score boxes and numbered writing lines. Use two columns to fit five ten-question rounds on one double-sided sheet (flip on the long edge) or start each on a new page for collection after each round. Long rounds continue with their original numbering. Print one set per team. The host kit includes the PDF as well as the HTML sheet and private key.
6. After the event, open **Weekly quiz… → Mark as hosted**. Only record the questions actually used. Remove skipped ones from the night first. Under **Venue history**, Undo removes a mistaken entry. Generating, printing and exporting never mark a night as played.
7. Next week, select the saved venue and choose **Generate next week**. A template file is optional.

**Venue history lives on this computer** in the drafts folder, in hosted.json. Back it up with the rest of the folder. A template does not transfer venue history. New installs have no record of older events until you open those nights and mark them hosted. Studio compares card identifiers, normalized question and answer wording, longer text prompts and picture references. A paraphrase with a new card ID or a re-encoded image can evade these checks. Manual additions can repeat a previous question. Review the warning before export.

### Reuse a PowerPoint design

Use **Export → Weekly template** to save a separate .pptx file with a cover and round headings. This is a reusable outline. The ordinary PowerPoint export is the show for the projector. You can edit the template's title, instructions and slide background pictures in PowerPoint. Retain the notes with each slide if you want the draw settings to survive. Import it back through **Quiz nights → Import…**. Studio reads divider order, text and supported embedded slide background images. It regenerates the question layouts in its own style. Master slides, animations, fonts and arbitrary objects from external decks are not replicated.

The sample **Weekly-Pub-Quiz.pptx** has five rounds of ten. The music and history rounds use keyword filters and the picture round uses one picture per slide. Change any source or count in Weekly quiz before drawing. The accompanying PDF sheets match this unmodified structure. Generate fresh sheets from the app after changing names, counts or points.


## Try a night in five minutes

1. Open **Quiz nights → Import…** and choose [first-night.csv](examples/first-night.csv). This creates a separate night with seven questions. Switch the first round to **Four choices**. The second is a connection round. Keep it on **One question**.
2. Give the night a title. Enter the rules for the current round in **Opening slide instructions**. Try a theme and add a landscape background under **Entire night**. Use **This round** to override it. Studio crops and darkens backgrounds for readability. Keep logos away from the edges.
3. Select **At the end** for answers and try **Preview all slides**. Each reveal repeats the question and its picture first, then shows the answer with the reveal image or the original clue if there is only one picture. Check the answer lettering, order and line breaks. Export a **Host kit** for the person running the event.
4. For the screen, select **Questions only** and export a separate **PowerPoint**. The file has editable text and embedded pictures. The host kit still contains answers. Open the team sheet HTML in a browser and print or save it as PDF.
5. Next week use **Reuse format** to start with empty rounds. **Duplicate night** keeps the questions too.

For a longer night, import [weekly-pub.json](examples/weekly-pub.json) from **Quiz nights**. This is a blank five-round template. The opening slides, halfway break, picture grid, four-choice section, connection round and double-points finale are ready to fill. Try 8 warm-up questions, 8 pictures, 6 multiple-choice questions, 5 linked questions and 4 double-pointers for 35 points. The layout handles a final group of fewer than four pictures.

## Build your study library

- **New pack** starts a study pack. Choose study cards or a list. For example, choose Geography as the category, European capitals as the topic, Cities as the subcategory and Northern Europe as a set. A pack can contain multiple topics and sets together with lists.
- **Lists** edits the list title, prompt, subject, tags, columns and answer column. Paste rows from Excel. For a country and capital list, select Capital as the answer column. Put alternative spellings on the same row, separated by `|`. Set the goal to all entries or a smaller number.
- **Explorer** groups the current pack by category, topic and subcategory. Find a set on the left, then search inside it with Ctrl+F or Command+F. Drag the pane dividers to resize. Double-click a divider to reset it. Use **Wrap** for longer questions or toggle **Editor** to expand the grid.
- Double-click a question or answer to edit it, or navigate with the arrow keys and press F2. Enter moves down, Tab moves across and Escape cancels a cell edit. Select a column heading to sort the view. Select **#** to restore set order.
- The right panel edits both sides. Select **Add picture** or **Replace**, drop an image on a side, or paste an image in that side’s text field. Click a thumbnail to enlarge it. Without a separate back picture, the answer uses the front image.
- **Select rows** with Shift-click or Shift+Arrow for a range and Ctrl-click (Command-click on Mac) for individual cards. Select all applies to matching rows in this set, including those off screen. Changing the search or filter resets the selection.
- **Copy to…** creates a new pack from the selected rows or adds them to another pack. Pick an existing set or choose **New set…** at the bottom of the destination list. Drag onto a set, **New pack** or **Library** for the same options. These actions copy the cards and keep the originals intact. Use the arrow above the set tree to switch back.
- **Copy** and **Paste** (Ctrl+C and Ctrl+V, or Command on Mac) use a clipboard inside Studio until you close it. Click a row before using the shortcuts. Text fields keep their normal clipboard. A copy includes front and back pictures and keeps the displayed order. Audio cards are excluded from this workflow. Pasting in an existing pack saves a History snapshot first.
- **Bulk edit** lets you fix wording, find possible duplicates and change tags in bulk. Check the selection count before applying a tag.
- **Search** starts with the current pack. Choose **All active packs** for a wider search. Enter words in any order, then filter by content type, category, topic, subcategory or set. Use ↓ to enter the results, ↑ and ↓ to move, and Enter to open or select. Accents and apostrophes are optional.
- **Select for a new pack** collects cards and lists across searches. Review the selection and name it. Studio creates an independent draft with new IDs. Open the original draft when you want an update to the original pack.

## Release a study pack

Save a named snapshot in **History** before major edits. In **Release pack**, check the title, next version, counts and changes since the previous release when available. Add a short change note. Save the file, then use **Show in folder** and **Copy message**. Saving is local. You can attach the file yourself or use the sharing options in the receipt.

- **Wi-Fi** works without an account. Connect both devices to a trusted local network, select the network and phone edition, then start the transfer. Scan the QR with the phone camera, download the file and import it under Study packs. Anyone with the link on the network can download over unencrypted HTTP until you stop sharing, close the receipt or reach 15 minutes.
- **GitHub** makes the pack public. Install GitHub CLI, run gh auth login on your computer and create a dedicated public repository with a README in your own account. Enter just its name. Check the account and destination in the confirmation. Studio publishes a versioned release and updates the catalogue. Keep older releases because other packs may still use their files. Publish a higher version to update a pack.
- **Subscribe** from Study packs → Add library with the publisher’s owner/repository or HTTPS catalogue URL. Switch libraries to check available versions. Removing a subscription leaves downloaded packs installed. The phone needs no GitHub credentials.
- **Huawei** gets a separate drill edition when the archive fits the importer. It combines sets under one topic and omits lists. Keep the full file for Android and iOS.

The same pack ID and higher version identify an update. A duplicate or selection creates a new pack. Restoring a snapshot keeps the latest version number so the next release moves forward. A release includes the answers and embedded pictures, including reveal images. Review the contents of a personal library before sharing any part of it.

## Build rounds from packs

In **Quiz nights**, choose **New** for a blank, quick or classic format. Add from the library, write a question directly, or import a file as a separate project. A round contains copies. Changing its wording leaves your study packs intact.

- Filter the library before choosing **Pick from results**. Review the sampled cards and click any unwanted ones to remove them. Choose **Back to results** to continue selecting. **Hide used cards** checks the current night by prompt and answer. When a venue is set, it also excludes cards from its hosted nights.
- A one-column list turns into one question with a multi-part answer. Check the required count and any alternate spellings before hosting. Row-specific aliases in single-column lists do not carry over. A multi-column list generates one question per row with the other columns as clues.
- Four-choice slides need three distinct wrong answers. The answer key includes the letter. A picture grid uses numbers as the prompts. Put shared instructions on the round opener. Use individual slides when every picture needs its own clue.
- Enter the complete accepted answer rule in a night. For example, `New York City | NYC` allows either spelling. Include the displayed answer if it should count. Always check the answers after editing a question.
- Audio cards cannot be added to a night in this version. Use a text clue for the song and play the track separately.

## Choose what to send

| Recipient | File | What survives |
| --- | --- | --- |
| Study partner | .quizpack | Study structure, lists, answers and media |
| QuizReady player or host | .quiz | Playable questions, round names, answers and pictures. Up to 200 questions and 50 MB. Slide design and host scoring stay in Studio |
| Co-host | Editable night .json | Questions, answers, embedded pictures, settings and round order as a new project |
| Another venue | Reusable template .json | Round names, instructions, breaks, backgrounds and design. Check branded pictures and text before sharing |
| Host | Host kit .zip | Current PowerPoint, editable night, template, key, PDF and HTML sheets and CSV. Unzip before importing the JSON |
| Players | Team sheet .html | Numbered blanks and scoring space |
| Projector | Questions-only .pptx | Welcome, round intros, questions, breaks and closing. Check your own wording and pictures for spoilers |
| Spreadsheet editor | .csv | Text only. Use the original .quizpack or editable night to preserve media and identity |

**Export data…** exports study cards or a list. Keep all 13 column headers when importing a grouped study CSV back into Studio. It creates a new text-only pack, grouping by category, topic, subcategory and set name. Shared cards may be repeated in different sets. Use the list editor to paste list rows. For quiz nights, start with Round, Question and Answer columns. A CSV, TSV or XLSX import creates a new night and groups rows by round name. A four-choice round can use Wrong1, Wrong2 and Wrong3. A spreadsheet import does not reconstruct the slide theme.

## Local storage and shortcuts

Use **File → Show drafts folder**. With Studio closed, back up the whole folder including libraries, pictures, versions and nights. The working copy is separate from files you opened or exported. Studio autosaves locally and keeps a previous copy. Keep exported copies of important nights too.

Use Ctrl on Windows or Command on Mac. **K** opens search, **L** opens the library, **S** saves, **Shift+H** shows history and **Shift+S** starts release. Use **Ctrl+Alt+N** or **Command+Option+N** for quiz nights.

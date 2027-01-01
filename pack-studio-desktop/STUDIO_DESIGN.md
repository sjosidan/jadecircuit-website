# Pack Studio product review

This review describes 1.3.1. Version 1.4 added local venue history, weekly draws from per-round sources, importable PowerPoint dividers and direct team-sheet PDFs. See [the latest guide](GUIDE.md) for the current workflow.

## The two things worth keeping separate

A **study pack** is a living collection. A **quiz night** is a running order for a particular audience. This distinction matters when, for instance, a host wants to remove the name of the country from a clue, crop the reveal, double the points in a finale, or avoid last week's questions. A student should still have the full explanation and the original card on Monday.

Keep the study library as the home screen. Let the phone handle fast quiz creation and play. Give the desktop the jobs that need room, particularly fixing 100 answers together, composing rounds, proofing a whole show and sending several different files to different people.

## What the first version taught us

| Observation | Decision | What still needs testing |
| --- | --- | --- |
| General v70 has 24,232 cards, 151 sets and 386 lists. A single search can easily have hundreds of hits. | Keep pictures out of the text index. Show compact results and keep selections when the query changes. | Can a first-time editor tell which pack will change before pressing Enter? |
| The first local search took about 302 ms in one Windows run. Warm median was 6.1 ms, with 95th percentile 9.7 ms over 100 lookups. | Keep exact matches at the top and prioritize keyboard selection and filtering. | Measure time from first keypress to painted results with three large packs. These numbers exclude the interface, debounce and thumbnail decoding. |
| A complete library and a two-item selection imported as separate packs. | Distinguish updating a pack from making a new one. Keep release history and compare counts. | Does a friend recognize an incoming file as an update? What happens when both friends edit the same version? |
| The quiz importer takes the question content. Slide layout and brand settings belong to the host. | Use separate playable, editable and template files. | Ask two hosts to exchange a draft and independently identify which file should reach teams. |
| The export action was easy to lose on a small window. | Keep Export at the top. Put format choices and the audience warning together. | Test 900 × 640 with keyboard only, high text scaling and long localized labels. |
| Native PowerPoint opened the sample 15-slide host, 9-slide player and 15-slide layout test decks. A second check exported 50 real General cards in five rounds and all 106 slides passed the same text bounds check. | Share one layout model between preview and PPTX. Omit answer slides from player exports. | Try a projector, Mac fonts, a venue with poor contrast and unusually long proper names. |

These are engineering checks. The proposed user tests below have yet to be run with hosts.

## Recommended next design

### 1. Keep the selection in view

Put a persistent, collapsible selection panel beside results. Let someone search for European capitals, pick three cities, switch to another pack, and still see those three. Show the destination at the top, such as **Adding to Round 2 · Pictures**. Count selected lists and generated questions separately. A single list with 50 rows should advertise that size before it enters a ten-question round.

Use a topic tree with counts and removable filter chips. A chip for **This pack** would make empty searches easier to diagnose. Show **Search all packs instead** when the wider search has matches. Add saved filters such as *Missing pictures* and *Music without hints*. Keep near matches in a separate section with the reason shown. Silent fuzzy matching is particularly risky for similar song titles and years.

Test with someone who knows the answer but cannot remember the set. Ask them to find it, edit the accepted spelling and return to the same scroll position. Target under 20 seconds without scrolling through unrelated cards.

### 2. Design weekly reuse around what was actually played

Add **Mark as hosted** with date and optional venue. Index used source card IDs plus normalized wording so a duplicate pack still matches. Allow **Exclude last 4 nights**, **Never used here** and **Show anyway**. Keep draft nights out of this history. Surface the date of the last appearance on a match. This should stay local by default.

Make a round recipe remember the filter, target count, number of pictures and scoring. A host might save *8 music pictures, no repeated artist, exclude the last four Thursdays*. The host should see any shortfall and choose whether to expand the search. Preserve locked questions during a redraw. The current version only hides matching cards already in the open night.

Use a single action to prepare a new week from a previous running order. Target a first draft of four fresh rounds in five minutes, then allow as much editorial review as needed.

### 3. Put quality checks where the user can fix them

Show a review list with links back to each exact row. Distinguish missing answers, incomplete choices and unreadable media from warnings about possible duplicates, an answer appearing in a clue, or an unusually small projected font. Never auto-merge duplicates. A picture prompt and its text equivalent can be intentionally different study exercises.

Give list authors a student preview with the answer column hidden. For each row show what the app will accept, including multiple valid spellings. Keep a visible distinction between *one answer per row* and *name any five*. Offer a way to choose ten rows from a long list without creating 100 questions first.

### 4. Make sharing reversible where possible

Keep **Save**, **Release pack** and any future **Publish** separate. A desktop release should remain usable offline. Add a recipient preview with media size, changes to individual cards, removed items, stable identifiers and the minimum compatible app version. Validate the final file by reopening it before reporting success. If a friend sends a divergent copy of the same version, compare it against the common snapshot and show conflicts side by side.

For an official download, use a separate explicit publishing step that previews the exact release, destination and audience. Only an approved catalog source should be eligible. Upload to staging, verify the download and checksum, and promote the catalog entry last. Retain the previous file and manifest for rollback. Keep publishing credentials outside exported files. Personal libraries must never become public just because they were opened, selected or exported.

For regular co-hosts, prioritize a small change file with suggested edits and a review queue before multi-user live editing. This works in a pub without reliable Wi-Fi and gives the owner the final say.

### 5. Expand the show format without turning Studio into a slide editor

Start with venue presets for logo, colors, two fonts, photo treatment and title placement. Separate reusable visual themes from round recipes. The same five rounds should work in two venues. Add a thumbnail strip, drag and keyboard reordering, a break timer and a tie-breaker with a numeric answer. A marking slide for picture rounds could show the original four pictures alongside their numbers and answers.

For existing PowerPoints, first support a small authored template contract with named placeholders for round number, title, clue, picture, answer and instruction. Validate each placeholder and show missing fields. Preserve master layouts and speaker notes only after a sample deck survives a real round trip. Arbitrary PowerPoint import is outside 1.3.1.

Export priorities after PowerPoint are a native print-ready PDF with page break controls, a real XLSX workbook with one sheet per round and a separate key, then an offline browser presentation controlled by keyboard. Add audio once offline playback and embedded media have been tested on both platforms. Preserve an export that can run without Studio on the venue laptop.

## Suggested acceptance session

Invite a study author and a pub host to complete these tasks without coaching. Write down the first wrong click and any point where they ask whether their original is safe.

1. Import a two-column spreadsheet, create a list, fix three aliases and find one duplicate. Close and reopen. All edits must survive.
2. Collect four pictures and a list from two packs. Release it, correct an answer and send the next version to a second device. The smaller pack should update in place. The two sources should remain unchanged.
3. Build a night with one four-choice round, a grid with a partial last slide, a break and double points. Make the last change five minutes before play. Compare the printed letter key against the deck.
4. Give the venue operator only the player file and blank sheet. Disconnect the network and run the show. Inspect the exported media and slide list for accidental reveals.
5. Prepare the following week. Time the repeated actions and count how many previous questions must be checked by hand. Use those results to prioritize selection tools versus hosting history.

**Recommendation** — build the selection panel and hosted-night history first. The current exporter already produces usable files. A weekly host will feel the cost of rebuilding a varied, repeat-free running order every week.

(async () => {
  const check = window.checkApp,
    click = (id) => $(id).click();
  const input = (id, value) => {
    const e = $(id);
    e.value = value;
    e.dispatchEvent(new Event("input"));
    e.dispatchEvent(new Event("change"));
  };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  window.alert = (m) => check("fail", m);
  window.confirm = () => true;
  try {
    await check("welcome");
    click("libraryNew");
    input("packName", "European capitals");
    input("newTopicName", "Northern Europe");
    input("newSection", "Cities & capitals");
    click("make");
    await parse(
      "Question,Answer\nWhat is the capital of Sweden?,Stockholm\nWhat is the capital of Finland?,Helsinki\nWhat is the capital of Norway?,Oslo",
    );
    click("saveDraft");
    const imageBlob = await (await fetch("../icon.png")).blob();
    $("fileSide").click = () => {};
    for (const key of ["replace", "backPick"]) {
      click(key);
      const dt = new DataTransfer();
      dt.items.add(new File([imageBlob], "picture.png", { type: "image/png" }));
      $("fileSide").files = dt.files;
      await $("fileSide").onchange();
    }
    click("remove");
    if (!current().original || current().src)
      throw Error("Editing the front changed the back");
    click("backImage");
    if (!$("pictureZoom").open) throw Error("Back picture did not open");
    click("closeZoom");
    click("backClear");
    await check("library");
    await check("small", 960, 680);
    click("tableView");
    click("sheetResults");
    input("sheetTag", "Nordic");
    click("sheetApply");
    await check("table");
    click("sheetDone");
    click("studyLists");
    click("lsNew");
    input("lsTitle", "Nordic capitals");
    input("lsPrompt", "Which city is the capital?");
    click("lsImport");
    input(
      "lsData",
      "Country\tCapital\nSweden\tStockholm\nFinland\tHelsinki\nNorway\tOslo",
    );
    $("lsHeader").checked = true;
    click("lsAppend");
    await check("lists");
    click("lsDone");
    click("nightLaunch");
    input("nhTitle", "Thursday at the pub");
    input("nhRound", "Geography");
    input("nhInfo", "One point for each correct answer.");
    click("nhBrowse");
    input("findKind", "card");
    await check("finder");
    click("sample");
    if ($("matches").children.length !== 3 || !$("query").disabled)
      throw Error("Review failed");
    click("reviewPicks");
    click("addSelection");
    click("nhAdd");
    input("nhRound", "Picture round");
    click("nhWrite");
    input("nh-0-q", "What letter is shown in this logo?");
    input("nh-0-a", "Q");
    const blob = await (await fetch("../icon.png")).blob();
    $("nhImage").click = () => {};
    const attach = async (id) => {
      click(id);
      const dt = new DataTransfer();
      dt.items.add(new File([blob], "logo.png", { type: "image/png" }));
      $("nhImage").files = dt.files;
      await $("nhImage").onchange({ target: $("nhImage") });
    };
    await attach("nhPic");
    $("nhQuestions").querySelector("details").open = true;
    const photo = $("nhQuestions").querySelectorAll("button")[2];
    photo.onclick();
    const dt = new DataTransfer();
    dt.items.add(new File([blob], "logo.png", { type: "image/png" }));
    $("nhImage").files = dt.files;
    await $("nhImage").onchange({ target: $("nhImage") });
    $("nhPause").checked = true;
    $("nhPause").onchange();
    await check("night-small");
    await check("night", 1320, 870);
    click("nhShow");
    await wait(120);
    await check("slides");
    click("nhExit");
    for (const format of [
      "quiz",
      "formatPPT",
      "key",
      "pdf",
      "sheet",
      "csv",
      "pptx",
      "json",
      "zip",
    ]) {
      click("nhShare");
      input("nhFormat", format);
      await $("nhExport").onclick();
      click("dismissReceipt");
    }
    input("nhAnswers", "none");
    click("nhShare");
    input("nhFormat", "pptx");
    await $("nhExport").onclick();
    click("dismissReceipt");
    click("weekly");
    input("weekVenue", "Sample Pub");
    click("weekHosted");
    await check("weekly", 1000, 790);
    input("weekVenue", "Different venue");
    const filters = $("weekRules").querySelectorAll("input[type=number]");
    filters[0].value = "2";
    filters[1].value = "1";
    click("weekGenerate");
    if ($("weekPanel").open || $("nhProjects").options.length < 2)
      throw Error("Weekly generation failed");
    const paperNight = Night.create("Weekly Pub Quiz");
    paperNight.answers = "none";
    paperNight.rounds = [
      "Warm-up",
      "Music",
      "Pictures",
      "History",
      "Finale",
    ].map((name) => ({
      name,
      questions: Array.from({ length: 10 }, () => ({
        q: "SECRET QUESTION",
        a: "PRIVATE KEY",
      })),
    }));
    for (const [i, r] of paperNight.rounds.entries()) {
      r.recipe = {
        count: 10,
        term: ["", "music", "", "history", ""][i],
        kind: i === 2 ? "picture" : "text",
      };
      r.layout = i === 2 ? "grid" : "single";
      r.info =
        i === 2
          ? "Identify each picture. Use the numbers on screen."
          : "Write one answer per line.";
      if (i === 2) r.pause = true;
    }
    const starter = await PowerTemplate.write(paperNight);
    const blank = PowerTemplate.read(
      Uint8Array.from(atob(starter), (s) => s.charCodeAt(0)),
    );
    if (
      Night.total(blank) ||
      blank.rounds[2].layout !== "grid" ||
      blank.rounds[3].recipe.term !== "history"
    )
      throw Error("Invalid weekly starter");
    window.packDesktop.deliver("Weekly starter", "pptx", starter);
    for (const stock of ["A4", "Letter"]) {
      paperNight.stock = stock;
      window.packDesktop.deliver(
        stock,
        "pdf",
        await window.packDesktop.printSheet(TeamPaper.model(paperNight)),
      );
    }
    const fromOffice = await check("office");
    if (fromOffice) {
      const reopened = PowerTemplate.read(fromOffice);
      if (
        reopened.rounds[0].name !== "Geography edited" ||
        reopened.rounds[0].recipe.count !== 3 ||
        !reopened.rounds[1].background
      )
        throw Error(
          "PowerPoint changes missing " +
            JSON.stringify([
              reopened.rounds[0].name,
              reopened.rounds[0].recipe,
              !!reopened.rounds[1].background,
            ]),
        );
    }
    const baseN = Night.create("Weekly brand");
    baseN.rounds[0].recipe = { count: 7, term: "geography" };
    baseN.rounds[0].info = "One point per city";
    baseN.rounds[0].background = await new Promise((resolve) => {
      const f = new FileReader();
      f.onload = () => resolve(f.result);
      f.readAsDataURL(blob);
    });
    const encoded = await PowerTemplate.write(baseN);
    const loaded = PowerTemplate.read(
      Uint8Array.from(atob(encoded), (s) => s.charCodeAt(0)),
    );
    if (
      loaded.rounds[0].recipe.count !== 7 ||
      loaded.rounds[0].background !== baseN.rounds[0].background ||
      loaded.rounds[0].info !== "One point per city"
    )
      throw Error(
        "Template reopening failed " +
          JSON.stringify([
            loaded.rounds[0].recipe,
            loaded.rounds[0].info,
            !!loaded.rounds[0].background,
          ]),
      );
    const layouts = Night.create("Layouts");
    layouts.rounds[0].layout = "grid";
    const src = await new Promise((resolve) => {
      const f = new FileReader();
      f.onload = () => resolve(f.result);
      f.readAsDataURL(blob);
    });
    layouts.rounds[0].questions = Array.from({ length: 5 }, (_, i) => ({
      q: "Identify this logo",
      a: "Letter " + i,
      src,
    }));
    layouts.rounds.push({
      ...Night.round("Four choices"),
      layout: "choices",
      questions: [
        {
          q: "Which country has the longest coastline?",
          a: "Canada",
          trapAnswers: ["Australia", "Russia", "Norway"],
        },
      ],
    });
    window.packDesktop.deliver("Layouts", "pptx", await Projector.ppt(layouts));
    click("nhDone");
    click("export");
    await check("release");
    click("save");
    await wait(350);
    if (!$("receipt").open || $("distribution").hidden)
      throw Error("Missing release options");
    if ($("shareNetwork").value) {
      await $("shareWifi").onclick();
      if (!$("shareUrl").value) throw Error($("shareStatus").textContent);
      await wait(300);
      await check("wifi");
      await check("transfer");
      await $("shareStop").onclick();
    }
    click("dismissReceipt");
    const n = await check("fixture");
    if (n) {
      await window.openStudyFile(new File(["PK"], "general.quizpack"));
      if ($("tree").querySelectorAll("button").length !== 151)
        throw Error("Set tree incomplete");
      await check("general-editor", 1440, 900);
      const sets = [...$("tree").querySelectorAll("button")];
      const biggest = sets.sort(
        (a, b) =>
          Number(b.lastChild.textContent) - Number(a.lastChild.textContent),
      )[0];
      biggest.click();
      if ($("rows").children.length > 45) throw Error("Too many mounted rows");
      $("viewport").dispatchEvent(new KeyboardEvent("keydown", { key: "End" }));
      if (i !== cards.length - 1) throw Error("Last card navigation failed");
      const shortcut = (key) =>
        $("viewport").dispatchEvent(
          new KeyboardEvent("keydown", {
            key,
            ctrlKey: true,
            bubbles: true,
            cancelable: true,
          }),
        );
      shortcut("a");
      if ($("selectedRows").textContent !== "4989 selected")
        throw Error("Off-screen selection failed");
      $("viewport").dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape" }),
      );
      click("wrapRows");
      await wait(350);
      await check("general-end");
      click("showDetails");
      await check("general-wide", 960, 680);
      for (let j = 0; j < 3; j++)
        $("viewport").dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "ArrowUp",
            shiftKey: true,
            bubbles: true,
          }),
        );
      if ($("selectedRows").textContent !== "4 selected")
        throw Error("Range selection failed");
      await check("selected", 1340, 860);
      const transport = new DataTransfer();
      const drag = (node, type) =>
        node.dispatchEvent(
          new DragEvent(type, {
            dataTransfer: transport,
            bubbles: true,
            cancelable: true,
          }),
        );
      drag($("rows").querySelector("[aria-selected=true]"), "dragstart");
      drag($("fresh"), "dragover");
      drag($("fresh"), "drop");
      if (!$("copyCards").open) throw Error("Drop failed");
      input("copyTitle", "Iceland and the islands");
      await check("copy-to");
      click("copyConfirm");
      if (cards.length !== 4 || !cards.every((c) => c.src && c.original))
        throw Error("Copied pack lost pictures");
      click("returnPack");
      if (cards.length !== 4989) throw Error("Source pack changed");
      const pick = (el, label) => {
        const option = [...el.options].find((o) =>
          o.textContent.includes(label),
        );
        if (!option) throw Error("Missing " + label + " in " + el.innerText);
        el.value = option.value;
        el.dispatchEvent(new Event("change"));
      };
      pick($("packSwitch"), "Iceland and the islands");
      click("splitView");
      const browse = (id) => {
        const root = $(id);
        pick(root.querySelector(".sourcePack"), "Full Library");
        const set = [...root.querySelectorAll("[data-group]")].find((b) =>
          b.textContent.includes("States, provinces"),
        );
        if (!set) throw Error("Missing source set");
        set.click();
        set.scrollIntoView({ block: "nearest" });
        const select = (j) => root.querySelector('[data-index="' + j + '"]');
        select(0).click();
        select(1).dispatchEvent(new MouseEvent("click", { shiftKey: true }));
        return select(0);
      };
      browse("packSource");
      await check("split", 1440, 900);
      if (
        $("folders").clientWidth < 145 ||
        getComputedStyle($("packSource").querySelector(".sourceRow"))
          .display !== "grid"
      )
        throw Error("Split view columns collapsed");
      drag($("packSource").querySelector(".sourceRow"), "dragstart");
      drag($("records"), "dragover");
      drag($("records"), "drop");
      if (cards.length !== 6 || !cards[5].src)
        throw Error("Picture drop failed " + cards.length);
      const personal = $("packSwitch").value;
      click("swapPacks");
      if (cards.length !== 4989) throw Error("Source set changed");
      click("swapPacks");
      if (
        $("packSwitch").value !== personal ||
        cards.length !== 6 ||
        !cards[5].original ||
        !cards[5].a
      )
        throw Error("Reopened pack lost copied data");
      click("githubButton");
      await check("github");
      click("closeGithub");
      click("nightLaunch");
      click("nhSplit");
      browse("nightSource");
      await check("quiz-split", 1440, 900);
      const count = $("nhQuestions").children.length;
      drag($("nightSource").querySelector(".sourceRow"), "dragstart");
      drag($("nhMain"), "dragover");
      drag($("nhMain"), "drop");
      if ($("nhQuestions").children.length !== count + 2)
        throw Error("Quiz drop failed");
      await check("quiz-small", 960, 680);
      click("nhDone");
      window.packDesktop.deliver(
        "General regression",
        "pptx",
        await Projector.ppt(n),
      );
      const quiz = await Night.playable(
        n,
        async (src) => (await Projector.photo(src)).data,
      );
      window.packDesktop.deliver(
        "General regression",
        "quiz",
        JSON.stringify(quiz),
      );
    }
    await check("finish");
  } catch (e) {
    await check("fail", e.stack);
  }
})();

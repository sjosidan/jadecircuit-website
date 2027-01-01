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
      "key",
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
    const n = await check("fixture");
    if (n) {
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

(() => {
  const deck = $("deck"),
    status = $("conversion"),
    download = $("downloadDeck");
  let worker;
  function stop() {
    worker?.terminate();
    worker = undefined;
    download.onclick = null;
    download.hidden = true;
    status.textContent = "";
  }
  $("importer").addEventListener("close", stop);
  $("anki").onclick = () => deck.click();
  deck.onchange = () => {
    const file = deck.files[0];
    deck.value = "";
    if (!file) return;
    stop();
    status.textContent = "Converting locally… Close this window to cancel.";
    try {
      worker = new Worker("anki-worker.js");
      worker.onerror = () => {
        stop();
        status.textContent =
          "The Anki converter could not start. Open the online Studio and try again.";
      };
      worker.onmessage = ({ data }) => {
        stop();
        if (data.error) {
          status.textContent = "Conversion failed. " + data.error;
          return;
        }
        status.textContent =
          data.title +
          " · " +
          data.count +
          " cards in " +
          data.rounds +
          " sets · " +
          data.assets +
          " media files. Skipped " +
          data.skipped +
          " cards and " +
          data.missing +
          " media references. Check the result before studying.";
        download.hidden = false;
        if (window.packDesktop)
          download.textContent = "Edit converted study pack";
        download.onclick = () => {
          if (window.packDesktop) {
            window
              .openStudyFile(data.blob)
              .then(() => $("importer").close())
              .catch((e) => (status.textContent = e.message));
            return;
          }
          const link = document.createElement("a");
          link.download =
            data.title.replace(/[<>:"/\\|?*]/g, "_") + ".quizpack";
          link.href = URL.createObjectURL(data.blob);
          link.click();
          setTimeout(() => URL.revokeObjectURL(link.href), 30000);
        };
      };
      worker.postMessage(file);
    } catch {
      stop();
      status.textContent = "Use the online Studio for Anki conversion.";
    }
  };
})();

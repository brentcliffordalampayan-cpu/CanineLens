(() => {
  "use strict";

  const MAX_FILE_BYTES = 10 * 1024 * 1024;
  const HISTORY_KEY = "caninelens_session_history";
  const fileInput = document.getElementById("fileInput");
  const mobileCameraInput = document.getElementById("mobileCameraInput");
  const dropzone = document.getElementById("dropzone");
  const emptyUpload = document.getElementById("emptyUpload");
  const previewWrap = document.getElementById("previewWrap");
  const imagePreview = document.getElementById("imagePreview");
  const gradcamPreview = document.getElementById("gradcamPreview");
  const attentionControls = document.getElementById("attentionControls");
  const originalViewButton = document.getElementById("originalViewButton");
  const attentionViewButton = document.getElementById("attentionViewButton");
  const filePill = document.getElementById("filePill");
  const classifyButton = document.getElementById("classifyButton");
  const resetButton = document.getElementById("resetButton");
  const uploadError = document.getElementById("uploadError");
  const emptyResult = document.getElementById("emptyResult");
  const resultDetails = document.getElementById("resultDetails");
  const historyList = document.getElementById("historyList");
  const toast = document.getElementById("toast");
  const cameraDialog = document.getElementById("cameraDialog");
  const cameraVideo = document.getElementById("cameraVideo");
  const cameraError = document.getElementById("cameraError");
  const cameraButton = document.getElementById("cameraButton");
  const scanOverlay = document.getElementById("scanOverlay");
  const landingView = document.getElementById("landingView");
  const workbenchView = document.getElementById("workbenchView");
  const overviewNavButton = document.getElementById("overviewNavButton");
  const classifierNavButton = document.getElementById("classifierNavButton");
  const introOverlay = document.getElementById("introOverlay");
  const introProgressBar = document.getElementById("introProgressBar");
  const introStatusText = document.getElementById("introStatusText");
  const skipIntroButton = document.getElementById("skipIntroBtn");
  const replayIntroTrigger = document.getElementById("replayIntroTrigger");
  const modelSpecsDialog = document.getElementById("modelSpecsDialog");
  const demoSamplesDialog = document.getElementById("demoSamplesDialog");
  const demoSampleGrid = document.getElementById("demoSampleGrid");
  const breedDirectoryModal = document.getElementById("breedDirectoryModal");
  const breedSearchInput = document.getElementById("breedSearchInput");
  const breedGroupFilters = document.getElementById("breedGroupFilters");
  const breedDirectoryGrid = document.getElementById("breedDirectoryGrid");
  const breedDirectoryStatus = document.getElementById("breedDirectoryStatus");

  let selectedFile = null;
  let selectedPreviewUrl = null;
  let cameraStream = null;
  let cameraRequestId = 0;
  let activeController = null;
  let toastTimer = null;
  let isAnalyzing = false;
  let isClassifying = false;
  let introTimers = [];
  let currentResult = null;
  let currentFile = null;
  let currentGradcamUrl = null;
  let activeView = null;
  let breedDirectory = [];
  let breedDirectoryRequest = null;
  let selectedBreedGroup = "All";

  function clearIntroTimers() {
    introTimers.forEach((timer) => window.clearTimeout(timer));
    introTimers = [];
  }

  function switchView(viewName) {
    const showLanding = viewName === "landing";
    const targetView = showLanding ? landingView : workbenchView;
    const previousView = activeView;

    overviewNavButton.classList.toggle("is-active", showLanding);
    classifierNavButton.classList.toggle("is-active", !showLanding);
    overviewNavButton.setAttribute("aria-pressed", String(showLanding));
    classifierNavButton.setAttribute("aria-pressed", String(!showLanding));

    if (previousView === targetView && !targetView.hidden) {
      window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      return;
    }

    if (previousView && previousView !== targetView) {
      previousView.classList.remove("is-visible");
      previousView.setAttribute("aria-hidden", "true");
    }
    targetView.hidden = false;
    targetView.setAttribute("aria-hidden", "false");
    activeView = targetView;
    window.requestAnimationFrame(() => {
      if (activeView === targetView) targetView.classList.add("is-visible");
    });

    if (previousView && previousView !== targetView) {
      window.setTimeout(() => {
        if (activeView !== previousView) previousView.hidden = true;
      }, 380);
    }
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  function dismissIntro() {
    clearIntroTimers();
    introStatusText.textContent = "System Ready";
    introProgressBar.style.width = "100%";
    introOverlay.classList.add("is-hidden");
    document.body.classList.remove("intro-active");
    switchView("landing");
  }

  function playIntroTransition() {
    clearIntroTimers();
    document.body.classList.add("intro-active");
    introOverlay.classList.remove("is-hidden");
    introOverlay.classList.remove("is-playing");
    introProgressBar.style.transition = "none";
    introProgressBar.style.width = "0%";
    introStatusText.textContent = "Initializing MobileNetV2 Engine...";
    void introOverlay.offsetWidth;
    introOverlay.classList.add("is-playing");
    void introProgressBar.offsetWidth;
    introProgressBar.style.removeProperty("transition");
    window.requestAnimationFrame(() => { introProgressBar.style.width = "100%"; });

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      dismissIntro();
      return;
    }

    introTimers.push(window.setTimeout(() => {
      introStatusText.textContent = "Indexing 70 Dog Breeds...";
    }, 650));
    introTimers.push(window.setTimeout(() => {
      introStatusText.textContent = "System Ready";
    }, 1300));
    introTimers.push(window.setTimeout(dismissIntro, 1950));
  }

  function showError(message) {
    uploadError.textContent = message;
    uploadError.hidden = !message;
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 2500);
  }

  function isSupportedImage(file) {
    const extension = file.name.split(".").pop().toLowerCase();
    return ["jpg", "jpeg", "png", "webp"].includes(extension)
      && ["image/jpeg", "image/png", "image/webp"].includes(file.type);
  }

  function chooseFile(file) {
    if (isAnalyzing) {
      showToast("Please wait for the current analysis to finish");
      return;
    }
    showError("");
    if (!file) return;
    if (!isSupportedImage(file)) {
      showError("Choose a JPG, PNG, or WEBP image.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      showError("That image is larger than 10 MB. Choose a smaller file.");
      return;
    }
    if (selectedPreviewUrl) URL.revokeObjectURL(selectedPreviewUrl);
    selectedFile = file;
    currentFile = file;
    gradcamPreview.removeAttribute("src");
    currentGradcamUrl = null;
    attentionControls.hidden = true;
    previewWrap.classList.remove("show-attention");
    selectedPreviewUrl = URL.createObjectURL(file);
    imagePreview.src = selectedPreviewUrl;
    imagePreview.alt = `Preview of ${file.name}`;
    filePill.textContent = `${file.name} · ${(file.size / (1024 * 1024)).toFixed(2)} MB`;
    emptyUpload.hidden = true;
    previewWrap.hidden = false;
    dropzone.setAttribute("aria-label", `Selected image: ${file.name}`);
    classifyButton.disabled = false;
    resetButton.disabled = false;
  }

  function resetWorkbench(keepResult = false) {
    if (activeController) {
      activeController.abort();
      activeController = null;
    }
    isAnalyzing = false;
    isClassifying = false;
    currentFile = null;
    currentGradcamUrl = null;
    cameraRequestId += 1;
    stopCamera();
    if (cameraDialog.open) cameraDialog.close();
    if (selectedPreviewUrl) URL.revokeObjectURL(selectedPreviewUrl);
    selectedPreviewUrl = null;
    selectedFile = null;
    currentResult = null;
    imagePreview.removeAttribute("src");
    gradcamPreview.removeAttribute("src");
    attentionControls.hidden = true;
    previewWrap.classList.remove("show-attention");
    fileInput.value = "";
    mobileCameraInput.value = "";
    previewWrap.hidden = true;
    emptyUpload.hidden = false;
    dropzone.setAttribute("aria-label", "Choose or drop a dog photo");
    classifyButton.disabled = true;
    resetButton.disabled = true;
    classifyButton.innerHTML = 'Classify Breed <span aria-hidden="true">→</span>';
    for (const element of [previewWrap, dropzone, classifyButton, resetButton, cameraButton]) {
      element.classList.remove("is-loading", "is-scanning", "scanning", "drag-over");
    }
    scanOverlay.style.display = "none";
    showError("");
    if (!keepResult) {
      emptyResult.hidden = false;
      resultDetails.hidden = true;
      resultDetails.replaceChildren();
    }
  }

  function formatTimestamp(isoString) {
    return new Date(isoString).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  function readHistory() {
    try {
      const history = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
      return Array.isArray(history)
        ? history.filter((entry) => (
          entry
          && typeof entry.thumbnail === "string"
          && typeof entry.breed === "string"
          && typeof entry.confidence === "string"
          && typeof entry.timestamp === "string"
        )).slice(0, 8)
        : [];
    } catch (error) {
      console.warn("Could not read inspection history.", error);
      return [];
    }
  }

  function saveHistory(history) {
    const recentHistory = history.slice(0, 8);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(recentHistory));
    } catch (error) {
      console.warn("Could not save inspection history.", error);
    }
    renderHistory(recentHistory);
  }

  function renderHistory(history = readHistory()) {
    historyList.replaceChildren();
    if (!history.length) {
      const empty = document.createElement("p");
      empty.className = "history-empty";
      empty.textContent = "Your recent scans will be collected here.";
      historyList.append(empty);
      return;
    }
    for (const entry of history) {
      const item = document.createElement("article");
      item.className = "history-item";
      const thumbnail = document.createElement("img");
      thumbnail.className = "history-thumb";
      thumbnail.src = entry.thumbnail;
      thumbnail.alt = "";
      const meta = document.createElement("span");
      meta.className = "history-meta";
      const breed = document.createElement("span");
      breed.className = "history-breed";
      breed.textContent = entry.breed;
      const subline = document.createElement("span");
      subline.className = "history-subline";
      const confidence = document.createElement("strong");
      confidence.textContent = entry.confidence;
      subline.append(confidence, document.createTextNode(` · ${formatTimestamp(entry.timestamp)}`));
      meta.append(breed, subline);
      item.append(thumbnail, meta);
      historyList.append(item);
    }
  }

  function downloadFile(filename, contents, type) {
    const url = URL.createObjectURL(new Blob([contents], { type }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function loadDemoSamples() {
    demoSampleGrid.replaceChildren();
    const loading = document.createElement("p");
    loading.className = "samples-note";
    loading.textContent = "Loading sample presets...";
    demoSampleGrid.append(loading);
    try {
      const response = await fetch("/demo-samples");
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not load demo samples.");
      if (!Array.isArray(payload.samples)) {
        throw new Error("The demo sample set is unavailable.");
      }
      demoSampleGrid.replaceChildren();
      if (payload.samples.length === 0) {
        const message = document.createElement("p");
        message.className = "samples-empty";
        message.textContent = "No sample photos found. Add .jpg photos to static/samples/ to enable demo presets.";
        demoSampleGrid.append(message);
        return;
      }

      for (const sample of payload.samples) {
        if (!sample.filename || !sample.label || !sample.url) {
          throw new Error("A demo sample entry is incomplete.");
        }
        const button = document.createElement("button");
        button.type = "button";
        button.className = "sample-tile";
        const image = document.createElement("img");
        image.src = sample.url;
        image.alt = `${sample.label} sample photograph`;
        const label = document.createElement("span");
        label.textContent = sample.label;
        button.append(image, label);
        button.addEventListener("click", async () => {
          try {
            const imageResponse = await fetch(sample.url);
            if (!imageResponse.ok) throw new Error("Could not load that sample image.");
            const blob = await imageResponse.blob();
            chooseFile(new File([blob], sample.filename, { type: blob.type }));
            demoSamplesDialog.close();
          } catch (error) {
            showToast(error.message || "Could not load that sample image.");
          }
        });
        demoSampleGrid.append(button);
      }
    } catch (error) {
      demoSampleGrid.replaceChildren();
      const message = document.createElement("p");
      message.className = "samples-note";
      message.textContent = error.message || "Could not load demo samples.";
      demoSampleGrid.append(message);
    }
  }

  function getBreedFilterGroup(group) {
    const filterButton = [...breedGroupFilters.querySelectorAll("[data-breed-group]")]
      .find((button) => button.dataset.breedGroup === group);
    return filterButton ? group : "Other";
  }

  function renderBreedDirectory() {
    const query = breedSearchInput.value.trim().toLocaleLowerCase();
    const filteredBreeds = breedDirectory.filter((breed) => {
      const matchesGroup = selectedBreedGroup === "All"
        || getBreedFilterGroup(breed.group) === selectedBreedGroup;
      const searchableText = [
        breed.name,
        breed.group,
        breed.size,
        breed.energy,
        ...breed.temperament,
      ].join(" ").toLocaleLowerCase();
      return matchesGroup && searchableText.includes(query);
    });

    breedDirectoryGrid.replaceChildren();
    breedDirectoryStatus.textContent = `${filteredBreeds.length} of ${breedDirectory.length} breeds`;
    if (!filteredBreeds.length) {
      const empty = document.createElement("p");
      empty.className = "samples-empty";
      empty.textContent = "No breeds match your search and group filters.";
      breedDirectoryGrid.append(empty);
      return;
    }

    for (const breed of filteredBreeds) {
      const card = document.createElement("article");
      card.className = "breed-directory-card";
      const top = document.createElement("div");
      top.className = "breed-directory-card-top";
      const name = document.createElement("h3");
      name.textContent = breed.name;
      const group = document.createElement("span");
      group.className = "breed-group-badge";
      group.textContent = breed.group;
      top.append(name, group);

      const attributes = document.createElement("div");
      attributes.className = "breed-attributes";
      for (const value of [`${breed.size} size`, `${breed.energy} energy`]) {
        const tag = document.createElement("span");
        tag.textContent = value;
        attributes.append(tag);
      }

      const temperament = document.createElement("p");
      temperament.className = "breed-temperament";
      temperament.textContent = breed.temperament.slice(0, 3).join(" · ");
      card.append(top, attributes, temperament);
      breedDirectoryGrid.append(card);
    }
  }

  async function loadBreedDirectory() {
    if (breedDirectory.length) {
      renderBreedDirectory();
      return;
    }
    if (breedDirectoryRequest) return breedDirectoryRequest;

    breedDirectoryStatus.textContent = "Loading supported breeds...";
    breedDirectoryGrid.replaceChildren();
    breedDirectoryRequest = (async () => {
      try {
        const response = await fetch("/api/breeds");
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Could not load the breed directory.");
        if (!Array.isArray(payload.breeds) || payload.breeds.length !== 70) {
          throw new Error("The supported breed directory is incomplete.");
        }
        breedDirectory = payload.breeds.map((breed) => {
          if (
            typeof breed.name !== "string"
            || typeof breed.group !== "string"
            || typeof breed.size !== "string"
            || typeof breed.energy !== "string"
            || !Array.isArray(breed.temperament)
          ) {
            throw new Error("The supported breed directory contains an invalid entry.");
          }
          return {
            name: breed.name,
            group: breed.group,
            size: breed.size,
            energy: breed.energy,
            temperament: breed.temperament.filter((trait) => typeof trait === "string"),
          };
        });
        renderBreedDirectory();
      } catch (error) {
        breedDirectoryStatus.textContent = error.message || "Could not load the breed directory.";
        breedDirectoryGrid.replaceChildren();
        console.error("Could not load the breed directory.", error);
      } finally {
        breedDirectoryRequest = null;
      }
    })();
    return breedDirectoryRequest;
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[character]);
  }

  function downloadScreeningReport() {
    if (!currentResult || !currentResult.file) {
      showToast("Classify a dog photo before downloading a report");
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => showToast("Could not read the selected photo for the report");
    reader.onload = () => {
      const { data, latency, timestamp } = currentResult;
      const profile = data.breed_profile || {};
      const probabilityRows = Object.entries(data.probabilities || {}).map(([breed, score]) => (
        `<tr><td>${escapeHtml(breed)}</td><td>${escapeHtml(score)}%</td></tr>`
      )).join("");
      const profileRows = ["group", "size", "energy", "grooming"].map((key) => (
        `<li><strong>${escapeHtml(key)}</strong>: ${escapeHtml(profile[key] || "Not available")}</li>`
      )).join("");
      const traits = Array.isArray(profile.temperament)
        ? profile.temperament.map((trait) => `<span>${escapeHtml(trait)}</span>`).join("")
        : "";
      const originalImage = escapeHtml(reader.result);
      const attentionImage = typeof data.gradcam_image === "string"
        && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(data.gradcam_image)
        ? `<figure><img src="${data.gradcam_image}" alt="Grad-CAM attention heatmap"><figcaption>AI attention</figcaption></figure>`
        : "";
      const report = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>CanineLens Breed Screening Certificate</title><style>
        *{box-sizing:border-box}body{margin:0;padding:36px;color:#1b2b21;background:#f4f7f4;font:15px Arial,sans-serif}.sheet{max-width:900px;margin:auto;padding:38px;background:white;border:1px solid #d5e2d8;border-radius:14px}.kicker{color:#18804b;font-size:11px;font-weight:bold;letter-spacing:.16em}.header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #1c9a5c;padding-bottom:18px}.header h1{margin:6px 0;font-size:28px}.date{color:#597264;font-size:12px}.images{display:flex;gap:14px;margin:22px 0}.images figure{flex:1;margin:0}.images img{width:100%;max-height:300px;object-fit:contain;background:#0b1710;border-radius:8px}.images figcaption{margin-top:5px;color:#597264;font-size:12px}h2{font-size:17px;margin:22px 0 8px}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:8px;border-bottom:1px solid #e1e9e3}th{color:#356548}.profile{display:flex;gap:18px}.profile ul{margin:0;padding-left:17px}.traits{display:flex;flex-wrap:wrap;gap:6px}.traits span{padding:5px 9px;border-radius:99px;background:#e8f4ec;color:#28613e}.care{padding:12px;background:#eff7f1;border-left:3px solid #20a45e}.disclaimer{margin-top:26px;padding-top:12px;border-top:1px solid #d5e2d8;color:#63766a;font-size:11px;line-height:1.55}.print{padding:8px 12px;border:0;border-radius:6px;color:white;background:#16844b;cursor:pointer}@media print{body{padding:0;background:white}.sheet{border:0}.print{display:none}}@media(max-width:600px){body{padding:10px}.sheet{padding:18px}.images,.profile{flex-direction:column}}
        </style></head><body><main class="sheet"><header class="header"><div><div class="kicker">CANINELENS • AUTOMATED SCREENING</div><h1>Breed Screening Certificate</h1><div>Primary visual match: <strong>${escapeHtml(data.predicted_class)}</strong> · ${escapeHtml(data.confidence)}% confidence</div></div><div class="date">${escapeHtml(new Date(timestamp).toLocaleString())}<br>Inference: ${escapeHtml(latency)} ms</div></header>
        <section class="images"><figure><img src="${originalImage}" alt="Uploaded dog photo"><figcaption>Original photo</figcaption></figure>${attentionImage}</section>
        <h2>Top breed matches</h2><table><thead><tr><th>Breed</th><th>Score</th></tr></thead><tbody>${probabilityRows}</tbody></table>
        <h2>Care profile</h2><div class="profile"><ul>${profileRows}</ul><div><div class="traits">${traits}</div><p class="care">${escapeHtml(profile.care_note || "No care notes are available for this prediction.")}</p></div></div>
        <p class="disclaimer">This automated machine-learning screening is informational only and is not veterinary advice or a definitive breed identification. Visual results may be inaccurate or may not reflect a dog's full breed mix.</p><button class="print" onclick="window.print()">Print certificate</button></main></body></html>`;
      const filename = data.predicted_class.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      downloadFile(`caninelens-${filename || "breed"}-screening-report.html`, report, "text/html;charset=utf-8");
    };
    reader.readAsDataURL(currentResult.file);
  }

  function makeThumbnail(file) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      const objectUrl = URL.createObjectURL(file);
      const releaseObjectUrl = () => URL.revokeObjectURL(objectUrl);
      image.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          const context = canvas.getContext("2d");
          if (!context) throw new Error("Could not create a thumbnail for this photo.");
          const side = Math.min(image.naturalWidth, image.naturalHeight);
          const sourceX = (image.naturalWidth - side) / 2;
          const sourceY = (image.naturalHeight - side) / 2;
          canvas.width = 96;
          canvas.height = 96;
          context.drawImage(image, sourceX, sourceY, side, side, 0, 0, 96, 96);

          const maxThumbnailDataUrlLength = 15 * 1024;
          const maxThumbnailBlobSize = Math.floor((maxThumbnailDataUrlLength - 32) * 0.75);
          const qualities = [0.68, 0.56, 0.44, 0.32, 0.2, 0.1];
          let qualityIndex = 0;
          const encodeThumbnail = () => {
            canvas.toBlob((blob) => {
              if (!blob) {
                releaseObjectUrl();
                reject(new Error("Could not encode the inspection thumbnail."));
                return;
              }
              if (blob.size > maxThumbnailBlobSize && qualityIndex < qualities.length) {
                encodeThumbnail();
                return;
              }
              if (blob.size > maxThumbnailBlobSize) {
                releaseObjectUrl();
                reject(new Error("The inspection thumbnail exceeds the storage limit."));
                return;
              }
              const reader = new FileReader();
              reader.onload = () => {
                releaseObjectUrl();
                if (
                  typeof reader.result !== "string"
                  || reader.result.length > maxThumbnailDataUrlLength
                ) {
                  reject(new Error("The inspection thumbnail exceeds the storage limit."));
                  return;
                }
                resolve(reader.result);
              };
              reader.onerror = () => {
                releaseObjectUrl();
                reject(new Error("Could not read the inspection thumbnail."));
              };
              reader.readAsDataURL(blob);
            }, "image/jpeg", qualities[qualityIndex]);
            qualityIndex += 1;
          };
          encodeThumbnail();
        } catch (error) {
          releaseObjectUrl();
          reject(error);
        }
      };
      image.onerror = () => {
        releaseObjectUrl();
        reject(new Error("Could not create a thumbnail for this photo."));
      };
      image.src = objectUrl;
    });
  }

  function animateConfidence(element, target) {
    const start = performance.now();
    const duration = 900;
    function tick(now) {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - progress) ** 3;
      element.textContent = `${(target * eased).toFixed(2)}%`;
      if (progress < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function showNotDogResult(data, latency) {
    emptyResult.hidden = true;
    resultDetails.hidden = false;
    resultDetails.replaceChildren();
    const warning = document.createElement("div");
    warning.className = "warning-card";
    const icon = document.createElement("span");
    icon.className = "warning-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "!";
    const heading = document.createElement("h3");
    heading.textContent = "No Dog Detected";
    const message = document.createElement("p");
    message.textContent = data.message;
    const latencyLabel = document.createElement("p");
    latencyLabel.textContent = `Analysis completed in ${latency} ms.`;
    const tryAgain = document.createElement("button");
    tryAgain.type = "button";
    tryAgain.className = "button";
    tryAgain.textContent = "Try another photo";
    tryAgain.addEventListener("click", () => fileInput.click());
    warning.append(icon, heading, message, latencyLabel, tryAgain);
    resultDetails.append(warning);
  }

  function showDogResult(data, latency) {
    emptyResult.hidden = true;
    resultDetails.hidden = false;
    resultDetails.replaceChildren();

    const tabs = document.createElement("div");
    tabs.className = "result-tabs";
    tabs.setAttribute("role", "tablist");
    const matchTab = document.createElement("button");
    matchTab.type = "button";
    matchTab.className = "result-tab";
    matchTab.setAttribute("role", "tab");
    matchTab.setAttribute("aria-selected", "true");
    matchTab.textContent = "Breed Match";
    const profileTab = document.createElement("button");
    profileTab.type = "button";
    profileTab.className = "result-tab";
    profileTab.setAttribute("role", "tab");
    profileTab.setAttribute("aria-selected", "false");
    profileTab.textContent = "Care & Profile";
    tabs.append(matchTab, profileTab);

    const matchPanel = document.createElement("section");
    matchPanel.className = "result-panel match-panel";
    matchPanel.setAttribute("role", "tabpanel");
    const profilePanel = document.createElement("section");
    profilePanel.className = "result-panel profile-panel";
    profilePanel.setAttribute("role", "tabpanel");
    profilePanel.hidden = true;
    const selectTab = (showProfile) => {
      matchTab.setAttribute("aria-selected", String(!showProfile));
      profileTab.setAttribute("aria-selected", String(showProfile));
      matchPanel.hidden = showProfile;
      profilePanel.hidden = !showProfile;
    };
    matchTab.addEventListener("click", () => selectTab(false));
    profileTab.addEventListener("click", () => selectTab(true));
    resultDetails.append(tabs, matchPanel, profilePanel);

    const top = document.createElement("div");
    top.className = "result-top";
    const breedHeading = document.createElement("div");
    breedHeading.className = "breed-heading";
    const caption = document.createElement("p");
    caption.className = "match-caption";
    caption.textContent = "Closest breed match";
    const breed = document.createElement("h3");
    breed.className = "breed-name";
    breed.textContent = data.predicted_class;
    breedHeading.append(caption, breed);
    const confidenceBlock = document.createElement("div");
    confidenceBlock.className = "confidence-block";
    const confidence = document.createElement("div");
    confidence.className = "confidence-value";
    confidence.textContent = "0.00%";
    const confidenceLabel = document.createElement("div");
    confidenceLabel.className = "confidence-label";
    confidenceLabel.textContent = "TOP CONFIDENCE";
    confidenceBlock.append(confidence, confidenceLabel);
    top.append(breedHeading, confidenceBlock);
    matchPanel.append(top);
    animateConfidence(confidence, Number(data.confidence));

    const metrics = document.createElement("div");
    metrics.className = "metrics-row";
    const metricName = document.createElement("span");
    metricName.textContent = "TOP 5 BREED PROBABILITIES";
    const duration = document.createElement("strong");
    duration.textContent = `${latency} ms`;
    metrics.append(metricName, duration);
    matchPanel.append(metrics);

    const probabilities = document.createElement("div");
    probabilities.className = "probability-list";
    for (const [name, rawScore] of Object.entries(data.probabilities || {})) {
      const score = Math.max(0, Math.min(100, Number(rawScore) || 0));
      const row = document.createElement("div");
      row.className = "probability-row";
      const label = document.createElement("span");
      label.className = "probability-name";
      label.textContent = name;
      const track = document.createElement("span");
      track.className = "probability-track";
      const fill = document.createElement("span");
      fill.className = "probability-fill";
      track.append(fill);
      const scoreLabel = document.createElement("span");
      scoreLabel.className = "probability-score";
      scoreLabel.textContent = `${score.toFixed(2)}%`;
      row.append(label, track, scoreLabel);
      probabilities.append(row);
      requestAnimationFrame(() => { fill.style.width = `${score}%`; });
    }
    matchPanel.append(probabilities);

    const insight = document.createElement("div");
    insight.className = "insight-card";
    const insightIcon = document.createElement("span");
    insightIcon.className = "insight-icon";
    insightIcon.setAttribute("aria-hidden", "true");
    insightIcon.textContent = "✳";
    const insightCopy = document.createElement("span");
    insightCopy.className = "insight-copy";
    insightCopy.textContent = data.recommendation;
    insight.append(insightIcon, insightCopy);
    matchPanel.append(insight);

    const actions = document.createElement("div");
    actions.className = "result-actions";
    const copyButton = document.createElement("button");
    copyButton.type = "button";
    copyButton.className = "copy-button";
    copyButton.textContent = "Copy Result";
    copyButton.addEventListener("click", async () => {
      const resultText = `${data.predicted_class} — ${Number(data.confidence).toFixed(2)}% confidence\n${data.recommendation}`;
      try {
        await navigator.clipboard.writeText(resultText);
        showToast("Classification copied");
      } catch (error) {
        const temporary = document.createElement("textarea");
        temporary.value = resultText;
        temporary.style.position = "fixed";
        temporary.style.opacity = "0";
        document.body.append(temporary);
        temporary.select();
        const copied = document.execCommand("copy");
        temporary.remove();
        if (copied) showToast("Classification copied");
        else showToast("Could not copy result");
      }
    });
    const downloadButton = document.createElement("button");
    downloadButton.type = "button";
    downloadButton.className = "download-report-button";
    downloadButton.textContent = "Download Report";
    downloadButton.addEventListener("click", downloadScreeningReport);
    actions.append(copyButton, downloadButton);
    matchPanel.append(actions);

    const profile = data.breed_profile || {};
    const metricsList = document.createElement("div");
    metricsList.className = "profile-metrics";
    for (const key of ["group", "size", "energy", "grooming"]) {
      const metric = document.createElement("span");
      metric.className = "profile-metric";
      const label = document.createElement("strong");
      label.textContent = key.toUpperCase();
      metric.append(label, document.createTextNode(profile[key] || "Not available"));
      metricsList.append(metric);
    }
    const temperament = document.createElement("div");
    temperament.className = "temperament-list";
    for (const trait of profile.temperament || []) {
      const tag = document.createElement("span");
      tag.className = "temperament-tag";
      tag.textContent = trait;
      temperament.append(tag);
    }
    const careNote = document.createElement("p");
    careNote.className = "care-note";
    careNote.textContent = profile.care_note || "Care information is not available for this prediction.";
    profilePanel.append(metricsList, temperament, careNote);

    if (typeof data.gradcam_image === "string" && data.gradcam_image.startsWith("data:image/png;base64,")) {
      currentGradcamUrl = data.gradcam_image;
      gradcamPreview.src = data.gradcam_image;
      attentionControls.hidden = false;
      previewWrap.classList.remove("show-attention");
      originalViewButton.classList.add("is-active");
      attentionViewButton.classList.remove("is-active");
      originalViewButton.setAttribute("aria-pressed", "true");
      attentionViewButton.setAttribute("aria-pressed", "false");
    } else {
      currentGradcamUrl = null;
      attentionControls.hidden = true;
    }
  }

  async function compressImageForInference(file, maxDim = 800, quality = 0.90) {
    const bitmap = await createImageBitmap(file);
    try {
      const longestEdge = Math.max(bitmap.width, bitmap.height);
      if (longestEdge <= maxDim) return file;

      const scale = maxDim / longestEdge;
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Could not prepare the image for upload.");
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      return await new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Could not encode the optimized image."));
        }, "image/jpeg", quality);
      });
    } finally {
      bitmap.close();
    }
  }

  async function addHistory(file, data) {
    const thumbnail = await makeThumbnail(file);
    const history = readHistory();
    history.unshift({
      thumbnail,
      breed: data.is_dog ? data.predicted_class : "No Dog Detected",
      confidence: data.is_dog ? `${Number(data.confidence).toFixed(2)}%` : "—",
      timestamp: new Date().toISOString(),
    });
    saveHistory(history);
  }

  async function classify() {
    if (!selectedFile || classifyButton.disabled || isClassifying) return;
    const fileForHistory = currentFile;
    const startedAt = performance.now();
    const controller = new AbortController();
    activeController = controller;
    isAnalyzing = true;
    isClassifying = true;
    showError("");
    currentResult = null;
    attentionControls.hidden = true;
    previewWrap.classList.remove("show-attention");
    scanOverlay.style.removeProperty("display");
    previewWrap.classList.add("is-scanning");
    classifyButton.disabled = true;
    resetButton.disabled = false;
    classifyButton.textContent = "Analyzing…";
    try {
      let uploadImage;
      try {
        uploadImage = await compressImageForInference(fileForHistory);
      } catch (error) {
        if (controller.signal.aborted || activeController !== controller) return;
        console.warn("Could not optimize the image for upload; using the original.", error);
        showToast("Image optimization failed; uploading the original photo.");
        uploadImage = fileForHistory;
      }
      if (controller.signal.aborted || activeController !== controller) return;

      const formData = new FormData();
      const uploadName = uploadImage === fileForHistory
        ? fileForHistory.name
        : `${fileForHistory.name.replace(/\.[^.]+$/, "")}.jpg`;
      formData.append("file", uploadImage, uploadName);
      const response = await fetch("/predict", {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });
      const latency = Math.round(performance.now() - startedAt);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not analyze this image.");
      if (controller.signal.aborted || activeController !== controller) return;
      currentResult = { data, file: fileForHistory, latency, timestamp: new Date().toISOString() };
      if (data.is_dog) showDogResult(data, latency);
      else showNotDogResult(data, latency);
      await addHistory(fileForHistory, data);
    } catch (error) {
      if (!controller.signal.aborted && activeController === controller) {
        showError(error.message || "Could not reach the classification service. Please try again.");
      }
    } finally {
      if (activeController === controller) {
        activeController = null;
        isAnalyzing = false;
        isClassifying = false;
        previewWrap.classList.remove("is-scanning");
        scanOverlay.style.display = "none";
        classifyButton.disabled = !selectedFile;
        classifyButton.innerHTML = 'Classify Breed <span aria-hidden="true">→</span>';
        resetButton.disabled = !selectedFile;
      }
    }
  }

  function stopCamera() {
    cameraRequestId += 1;
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
      cameraStream = null;
    }
    cameraVideo.srcObject = null;
  }

  async function openCamera() {
    const mobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
      || navigator.maxTouchPoints > 1;
    if (mobileDevice || !window.isSecureContext) {
      mobileCameraInput.click();
      return;
    }
    cameraError.hidden = true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      cameraError.textContent = "Live camera is unavailable. Use a secure connection or choose a photo instead.";
      cameraError.hidden = false;
      cameraDialog.showModal();
      return;
    }
    cameraDialog.showModal();
    const requestId = ++cameraRequestId;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: false,
      });
      if (requestId !== cameraRequestId || !cameraDialog.open) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      cameraStream = stream;
      cameraVideo.srcObject = cameraStream;
    } catch (error) {
      if (requestId !== cameraRequestId) return;
      cameraError.textContent = "Camera access was unavailable. Check your browser permissions or choose a photo.";
      cameraError.hidden = false;
    }
  }

  function captureFromWebcam() {
    if (!cameraVideo.videoWidth || !cameraVideo.videoHeight) {
      cameraError.textContent = "The camera is still starting. Please try again in a moment.";
      cameraError.hidden = false;
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = cameraVideo.videoWidth;
    canvas.height = cameraVideo.videoHeight;
    canvas.getContext("2d").drawImage(cameraVideo, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) {
        cameraError.textContent = "Could not capture an image. Please try again.";
        cameraError.hidden = false;
        return;
      }
      chooseFile(new File([blob], `canine-capture-${Date.now()}.jpg`, { type: "image/jpeg" }));
      stopCamera();
      cameraDialog.close();
    }, "image/jpeg", 0.92);
  }

  fileInput.addEventListener("click", function () { this.value = ""; });
  mobileCameraInput.addEventListener("click", function () { this.value = ""; });
  fileInput.addEventListener("change", () => chooseFile(fileInput.files[0]));
  mobileCameraInput.addEventListener("change", () => chooseFile(mobileCameraInput.files[0]));
  dropzone.addEventListener("click", (event) => {
    if (event.target.closest(".preview-wrap")) return;
    fileInput.click();
  });
  dropzone.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      fileInput.click();
    }
  });
  for (const eventName of ["dragenter", "dragover"]) {
    dropzone.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropzone.classList.add("drag-over");
    });
  }
  for (const eventName of ["dragleave", "drop"]) {
    dropzone.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropzone.classList.remove("drag-over");
    });
  }
  dropzone.addEventListener("drop", (event) => chooseFile(event.dataTransfer.files[0]));
  classifyButton.addEventListener("click", classify);
  resetButton.addEventListener("click", () => resetWorkbench());
  cameraButton.addEventListener("click", openCamera);
  document.getElementById("captureButton").addEventListener("click", captureFromWebcam);
  document.getElementById("closeCameraButton").addEventListener("click", () => cameraDialog.close());
  cameraDialog.addEventListener("close", stopCamera);
  document.getElementById("clearHistoryButton").addEventListener("click", () => {
    try {
      localStorage.removeItem(HISTORY_KEY);
    } catch (error) {
      console.warn("Could not clear inspection history from local storage.", error);
      showToast("Could not clear saved inspection history.");
    }
    renderHistory([]);
  });
  document.getElementById("openBreedDirectoryButton").addEventListener("click", () => {
    breedDirectoryModal.showModal();
    loadBreedDirectory();
  });
  document.getElementById("closeBreedDirectoryButton").addEventListener("click", () => breedDirectoryModal.close());
  breedSearchInput.addEventListener("input", renderBreedDirectory);
  breedGroupFilters.addEventListener("click", (event) => {
    const filterButton = event.target.closest("[data-breed-group]");
    if (!filterButton) return;
    selectedBreedGroup = filterButton.dataset.breedGroup;
    for (const button of breedGroupFilters.querySelectorAll("[data-breed-group]")) {
      const isActive = button === filterButton;
      button.classList.toggle("is-active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    }
    renderBreedDirectory();
  });
  document.getElementById("openModelSpecsButton").addEventListener("click", () => modelSpecsDialog.showModal());
  document.getElementById("closeModelSpecsButton").addEventListener("click", () => modelSpecsDialog.close());
  document.getElementById("openDemoSamplesButton").addEventListener("click", () => {
    demoSamplesDialog.showModal();
    loadDemoSamples();
  });
  document.getElementById("closeDemoSamplesButton").addEventListener("click", () => demoSamplesDialog.close());
  originalViewButton.addEventListener("click", () => {
    previewWrap.classList.remove("show-attention");
    originalViewButton.classList.add("is-active");
    attentionViewButton.classList.remove("is-active");
    originalViewButton.setAttribute("aria-pressed", "true");
    attentionViewButton.setAttribute("aria-pressed", "false");
  });
  attentionViewButton.addEventListener("click", () => {
    previewWrap.classList.add("show-attention");
    attentionViewButton.classList.add("is-active");
    originalViewButton.classList.remove("is-active");
    attentionViewButton.setAttribute("aria-pressed", "true");
    originalViewButton.setAttribute("aria-pressed", "false");
  });
  skipIntroButton.addEventListener("click", dismissIntro);
  overviewNavButton.addEventListener("click", () => switchView("landing"));
  classifierNavButton.addEventListener("click", () => switchView("workbench"));
  document.getElementById("enterWorkbenchBtn").addEventListener("click", () => switchView("workbench"));
  document.getElementById("startClassificationBtn").addEventListener("click", () => switchView("workbench"));
  document.getElementById("scrollWorkflowBtn").addEventListener("click", () => {
    document.getElementById("workflowSection").scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start",
    });
  });
  replayIntroTrigger.addEventListener("click", (event) => {
    event.preventDefault();
    playIntroTransition();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      const openDialog = [cameraDialog, modelSpecsDialog, demoSamplesDialog, breedDirectoryModal]
        .find((dialog) => dialog.open);
      if (openDialog) {
        event.preventDefault();
        openDialog.close();
        return;
      }
    }
    if (document.body.classList.contains("intro-active") && (event.key === "Escape" || event.key === "Enter")) {
      event.preventDefault();
      dismissIntro();
    }
  });
  document.addEventListener("DOMContentLoaded", playIntroTransition, { once: true });

  document.querySelectorAll(".spotlight-card").forEach((card) => {
    card.addEventListener("mousemove", (event) => {
      const bounds = card.getBoundingClientRect();
      card.style.setProperty("--mouse-x", `${event.clientX - bounds.left}px`);
      card.style.setProperty("--mouse-y", `${event.clientY - bounds.top}px`);
    });
  });

  renderHistory();
})();

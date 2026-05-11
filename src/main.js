import "./styles.css";

const fileInput = document.querySelector("#fileInput");
const dropZone = document.querySelector("#dropZone");
const fileMeta = document.querySelector("#fileMeta");
const formatSelect = document.querySelector("#formatSelect");
const filenameInput = document.querySelector("#filenameInput");
const keepPercentInput = document.querySelector("#keepPercentInput");
const shSelect = document.querySelector("#shSelect");
const iterationsInput = document.querySelector("#iterationsInput");
const convertButton = document.querySelector("#convertButton");
const cancelButton = document.querySelector("#cancelButton");
const progressBar = document.querySelector("#progressBar");
const statusBox = document.querySelector("#statusBox");

let selectedFile = null;
let worker = null;

const outputExtensions = {
  spz4: ".spz",
  spz3: ".spz",
  ply: ".ply",
  "compressed-ply": ".compressed.ply",
  sog: ".sog",
  glb: ".glb",
  csv: ".csv",
};

function baseName(name) {
  return name
    .replace(/\.compressed\.ply$/i, "")
    .replace(/\.[^.]+$/i, "");
}

function outputName() {
  const custom = filenameInput.value.trim();
  if (custom) return custom;
  const stem = selectedFile ? baseName(selectedFile.name) : "scene";
  return `${stem}${outputExtensions[formatSelect.value]}`;
}

function setStatus(message) {
  statusBox.textContent = message;
}

function setBusy(isBusy) {
  convertButton.disabled = isBusy || !selectedFile;
  cancelButton.hidden = !isBusy;
  progressBar.hidden = !isBusy;
  if (!isBusy) progressBar.value = 0;
}

function setFile(file) {
  selectedFile = file;
  fileMeta.textContent = `${file.name} · ${(file.size / 1024 / 1024).toFixed(2)} MB`;
  filenameInput.placeholder = outputName();
  convertButton.disabled = false;
  setStatus("已選擇檔案，可以開始轉換。");
}

function downloadBytes(filename, bytes) {
  const blob = new Blob([bytes], { type: "application/octet-stream" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function startConvert() {
  if (!selectedFile) return;

  worker?.terminate();
  worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
  setBusy(true);
  setStatus("讀取檔案中...");

  worker.onmessage = (event) => {
    const { type, message, value, filename, bytes } = event.data;
    if (type === "status") setStatus(message);
    if (type === "progress") {
      progressBar.hidden = false;
      progressBar.value = value;
    }
    if (type === "done") {
      downloadBytes(filename, bytes);
      setStatus(`完成：${filename} · ${(bytes.byteLength / 1024 / 1024).toFixed(2)} MB`);
      setBusy(false);
      worker.terminate();
      worker = null;
    }
    if (type === "error") {
      setStatus(`轉換失敗：${message}`);
      setBusy(false);
      worker?.terminate();
      worker = null;
    }
  };

  worker.onerror = (error) => {
    setStatus(`轉換失敗：${error.message}`);
    setBusy(false);
    worker?.terminate();
    worker = null;
  };

  const bytes = new Uint8Array(await selectedFile.arrayBuffer());
  worker.postMessage(
    {
      fileName: selectedFile.name,
      fileBytes: bytes,
      outputMode: formatSelect.value,
      outputName: outputName(),
      keepPercent: Number(keepPercentInput.value || 100),
      shMode: shSelect.value,
      iterations: Number(iterationsInput.value || 10),
    },
    [bytes.buffer],
  );
}

fileInput.addEventListener("change", () => {
  const file = fileInput.files?.[0];
  if (file) setFile(file);
});

formatSelect.addEventListener("change", () => {
  filenameInput.placeholder = outputName();
});

dropZone.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropZone.classList.add("is-dragging");
});

dropZone.addEventListener("dragleave", () => {
  dropZone.classList.remove("is-dragging");
});

dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropZone.classList.remove("is-dragging");
  const file = event.dataTransfer?.files?.[0];
  if (file) setFile(file);
});

convertButton.addEventListener("click", startConvert);

cancelButton.addEventListener("click", () => {
  worker?.terminate();
  worker = null;
  setBusy(false);
  setStatus("已取消。");
});

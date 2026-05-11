import {
  MemoryFileSystem,
  MemoryReadFileSystem,
  combine,
  getInputFormat,
  getOutputFormat,
  logger,
  processDataTable,
  readFile,
  writeFile,
} from "@playcanvas/splat-transform";

const defaultOptions = (overrides = {}) => ({
  iterations: 10,
  lodSelect: [],
  unbundled: false,
  lodChunkCount: 512,
  lodChunkExtent: 16,
  ...overrides,
});

function postStatus(message) {
  self.postMessage({ type: "status", message });
}

function postProgress(value) {
  self.postMessage({ type: "progress", value: Math.max(0, Math.min(100, value)) });
}

function normalizeOutputName(name, outputMode) {
  const ext = {
    spz4: ".spz",
    spz3: ".spz",
    ply: ".ply",
    "compressed-ply": ".compressed.ply",
    sog: ".sog",
    glb: ".glb",
    csv: ".csv",
  }[outputMode];
  if (!ext) throw new Error(`不支援的輸出格式：${outputMode}`);
  return name.toLowerCase().endsWith(ext.toLowerCase()) ? name : `${name}${ext}`;
}

function buildActions({ keepPercent, shMode }) {
  const actions = [{ kind: "filterNaN" }];
  const percent = Number(keepPercent);
  if (Number.isFinite(percent) && percent > 0 && percent < 100) {
    actions.push({ kind: "decimate", count: null, percent });
  }
  if (shMode !== "keep") {
    const value = Number(shMode);
    if (![0, 1, 2, 3].includes(value)) throw new Error("光照細節設定不正確。");
    actions.push({ kind: "filterBands", value });
  }
  return actions;
}

logger.setRenderer({
  handle(event) {
    if (event.kind === "message" && event.message) {
      postStatus(event.message);
    }
    if (event.kind === "barTick" && event.total) {
      postProgress((event.current / event.total) * 100);
    }
  },
});

self.onmessage = async (event) => {
  const started = performance.now();
  try {
    const {
      fileName,
      fileBytes,
      outputMode,
      outputName,
      keepPercent,
      shMode,
      iterations,
    } = event.data;

    const inputFormat = getInputFormat(fileName);
    const filename = fileName || "input";
    const finalName = normalizeOutputName(outputName || "output", outputMode);
    const options = defaultOptions({
      iterations: Number.isFinite(iterations) ? iterations : 10,
      spzVersion: outputMode === "spz3" ? 3 : outputMode === "spz4" ? 4 : undefined,
    });

    postProgress(3);
    postStatus("解析檔案中...");

    const readFs = new MemoryReadFileSystem();
    readFs.set(filename, fileBytes);
    const tables = await readFile({
      filename,
      inputFormat,
      options,
      params: [],
      fileSystem: readFs,
    });

    postProgress(35);
    postStatus("整理資料中...");
    const sourceTable = tables.length === 1 ? tables[0] : combine(tables);
    const actions = buildActions({ keepPercent, shMode });
    const dataTable = await processDataTable(sourceTable, actions);

    postProgress(65);
    postStatus("輸出檔案中...");

    const writeFs = new MemoryFileSystem();
    const outputFormat = getOutputFormat(finalName, options);
    await writeFile(
      {
        filename: finalName,
        outputFormat,
        dataTable,
        options,
      },
      writeFs,
    );

    const result = writeFs.results.get(finalName);
    if (!result) {
      const names = Array.from(writeFs.results.keys()).join(", ");
      throw new Error(`找不到輸出檔案。已產生：${names || "無"}`);
    }

    postProgress(100);
    const seconds = ((performance.now() - started) / 1000).toFixed(1);
    postStatus(`完成，耗時 ${seconds} 秒。`);
    self.postMessage({ type: "done", filename: finalName, bytes: result }, [result.buffer]);
  } catch (error) {
    self.postMessage({
      type: "error",
      message: error instanceof Error ? error.message : String(error),
    });
  }
};

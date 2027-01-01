const $ = (id) => document.getElementById(id);
const preview = $("preview"),
  statusBox = $("status"),
  download = $("download"),
  extra = $("extra");
const defaultInfo = statusBox.textContent;
let timer,
  id = 0,
  worker,
  loading = false,
  sourceID = 0;
const controls = app.controls.map(([label, min, max, value, step = 1], i) => {
  const wrap = document.createElement("div");
  wrap.innerHTML =
    '<label class="control" for="control' +
    i +
    '">' +
    label +
    '<output></output></label><input type="range" id="control' +
    i +
    '">';
  $("controls").append(wrap);
  const input = wrap.querySelector("input");
  Object.assign(input, { min, max, step, value });
  function sync() {
    wrap.querySelector("output").textContent =
      max === 1 ? (input.valueAsNumber ? "On" : "Off") : input.value;
  }
  input.oninput = () => {
    sync();
    schedule();
  };
  sync();
  return {
    input,
    reset: () => {
      input.value = value;
      sync();
    },
  };
});
function mode(solo) {
  preview.classList.toggle("solo", solo);
  $("compare").setAttribute("aria-pressed", !solo);
  $("result").setAttribute("aria-pressed", solo);
}
$("split").oninput = (e) =>
  preview.style.setProperty("--cut", e.target.value + "%");
$("compare").onclick = () => mode(false);
$("result").onclick = () => mode(true);
function clearLinks() {
  for (const a of [download, extra]) {
    if (a.href.startsWith("blob:")) URL.revokeObjectURL(a.href);
    a.removeAttribute("href");
  }
}
if (app.ext) {
  extra.hidden = false;
  extra.textContent = app.ext.toUpperCase() + " ↓";
  extra.download = app.title + "." + app.ext;
  extra.href = "preview." + app.ext;
}
function fail() {
  clearLinks();
  statusBox.textContent =
    "Processing failed. Check your connection and reset to retry.";
  loading = false;
}
function schedule() {
  const request = ++id;
  clearTimeout(timer);
  clearLinks();
  statusBox.textContent = loading
    ? "Loading Python and OpenCV…"
    : "Updating preview…";
  timer = setTimeout(async () => {
    try {
      const img = $("before");
      await img.decode();
      if (id !== request) return;
      const scale = Math.min(
        1,
        app.limit / Math.max(img.naturalWidth, img.naturalHeight),
      );
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      if (!worker) {
        loading = true;
        statusBox.textContent = "Loading Python and OpenCV for the first run…";
        worker = new Worker("worker.js");
        worker.onerror = () => {
          worker.terminate();
          worker = null;
          fail();
        };
        worker.onmessage = ({ data }) => {
          loading = false;
          if (data.id !== id) return;
          if (data.error) {
            fail();
            return;
          }
          const url = URL.createObjectURL(
            new Blob([data.png], { type: "image/png" }),
          );
          $("after").src = url;
          download.href = url;
          if (data.extra)
            extra.href = URL.createObjectURL(
              new Blob([data.extra], {
                type:
                  app.ext === "pdf"
                    ? "application/pdf"
                    : "application/octet-stream",
              }),
            );
          statusBox.textContent = data.info;
        };
      }
      worker.postMessage(
        {
          id: request,
          width: canvas.width,
          pixels,
          settings: controls.map((c) => c.input.valueAsNumber),
        },
        [pixels.buffer],
      );
    } catch (e) {
      if (id === request) fail();
    }
  }, 220);
}
$("reset").onclick = () => {
  controls.forEach((c) => c.reset());
  schedule();
};
$("sample").onclick = () => {
  sourceID++;
  id++;
  clearTimeout(timer);
  clearLinks();
  if ($("before").src.startsWith("blob:")) URL.revokeObjectURL($("before").src);
  $("before").src = "sample.jpg";
  $("after").src = download.href = "preview.png";
  if (app.ext) extra.href = "preview." + app.ext;
  controls.forEach((c) => c.reset());
  $("split").value = 42;
  preview.style.setProperty("--cut", "42%");
  mode(false);
  statusBox.textContent = defaultInfo;
};
async function openImage(file) {
  if (!file) return;
  const request = ++sourceID;
  const url = URL.createObjectURL(file),
    img = new Image();
  img.src = url;
  try {
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type))
      throw Error();
    await img.decode();
    if (request !== sourceID) {
      URL.revokeObjectURL(url);
      return;
    }
    if ($("before").src.startsWith("blob:"))
      URL.revokeObjectURL($("before").src);
    $("before").src = $("after").src = url;
    schedule();
  } catch {
    URL.revokeObjectURL(url);
    statusBox.textContent = "Please choose a readable JPG, PNG or WebP.";
  }
}
$("upload").onclick = () => $("file").click();
$("file").onchange = (e) => {
  openImage(e.target.files[0]);
  e.target.value = "";
};
window.ondragover = (e) => e.preventDefault();
window.ondrop = (e) => {
  e.preventDefault();
  openImage(e.dataTransfer.files[0]);
};

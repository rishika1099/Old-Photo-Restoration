const root = "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/";
async function initialize() {
  importScripts(root + "pyodide.js");
  const py = await loadPyodide({ indexURL: root });
  await py.loadPackage("opencv-python");
  const response = await fetch("engine.py");
  if (!response.ok) throw Error("Could not load engine");
  py.FS.writeFile("engine.py", await response.text());
  py.runPython("from engine import process, cv2, np");
  return py;
}
let ready;
onmessage = async ({ data }) => {
  try {
    const py = await (ready ??= initialize());
    py.globals.set("pixels", data.pixels);
    py.globals.set("width", data.width);
    py.globals.set("settings", data.settings);
    const obj = py.runPython(`
rgba=np.frombuffer(pixels.to_py(),np.uint8).reshape((-1,width,4))
image=cv2.cvtColor(rgba,cv2.COLOR_RGBA2BGR)
out,info,extra=process(image,*settings.to_py())
encoded=cv2.imencode(".png",out)[1].tobytes()
(encoded,info,extra)
`);
    const [png, info, extra] = obj.toJs();
    obj.destroy();
    postMessage({ png, info, extra, id: data.id });
  } catch (e) {
    console.error(e);
    ready = null;
    postMessage({ error: true, id: data.id });
  }
};

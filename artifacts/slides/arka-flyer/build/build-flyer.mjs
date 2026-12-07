import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { FileBlob, Presentation, PresentationFile } from "@oai/artifact-tool";

const workspaceDir = "/Users/sumitjaju/app-code/front";
const skillDir = "/Users/sumitjaju/.codex/plugins/cache/openai-primary-runtime/presentations/26.1111.10930/skills/presentations";
const pythonExecutable = "/Users/sumitjaju/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3";
const buildDir = path.join(workspaceDir, "artifacts/slides/arka-flyer/build");
const previewDir = path.join(workspaceDir, "artifacts/slides/arka-flyer/preview");
const finalPath = path.join(workspaceDir, "artifacts/slides/arka-flyer/output/arka-products-services-flyer-v2.pptx");

const palette = {
  canvas: "#F6F3ED",
  ink: "#14231F",
  accent: "#C85C3C",
  sage: "#C8D2CC",
  night: "#10201C",
  border: "#D8D4CC",
  light: "#F8F5EF",
  muted: "#42504B",
  amber: "#E2A84A",
};

const headingFont = "Newsreader";
const bodyFont = "Nunito Sans";

async function writeBlob(filePath, blob) {
  await fs.writeFile(filePath, new Uint8Array(await blob.arrayBuffer()));
}

function addRect(slide, position, fill, lineFill = "none", lineWidth = 0) {
  return slide.shapes.add({
    geometry: "rect",
    position,
    fill,
    line: { style: "solid", fill: lineFill, width: lineWidth },
  });
}

function addText(slide, text, position, style) {
  const shape = slide.shapes.add({
    geometry: "textbox",
    position,
    fill: "none",
    line: { style: "solid", fill: "none", width: 0 },
  });
  shape.text = text;
  shape.text.style = style;
  return shape;
}

async function main() {
  await fs.mkdir(buildDir, { recursive: true });
  await fs.mkdir(previewDir, { recursive: true });
  await fs.mkdir(path.dirname(finalPath), { recursive: true });

  const presentation = Presentation.create({
    slideSize: { width: 1080, height: 1350 },
  });

  const slide = presentation.slides.add();
  slide.background.fill = palette.canvas;

  const logoBytes = new Uint8Array(await fs.readFile(path.join(workspaceDir, "public/assets/arka-sunrise.png")));
  const heroBytes = new Uint8Array(await fs.readFile(path.join(workspaceDir, "public/assets/arka-data-workflow-systems-hero.png")));

  slide.images.add({
    blob: logoBytes,
    contentType: "image/png",
    alt: "Arka logo",
    fit: "contain",
    position: { left: 60, top: 48, width: 190, height: 72 },
  });

  addText(slide, "PRODUCTS + SERVICES", { left: 744, top: 60, width: 276, height: 38 }, {
    typeface: bodyFont,
    fontSize: 18,
    bold: true,
    color: palette.ink,
  });

  addRect(slide, { left: 60, top: 142, width: 960, height: 2 }, palette.border);

  addText(slide, "Enterprise systems\nwith measurable returns", { left: 60, top: 182, width: 920, height: 186 }, {
    typeface: headingFont,
    fontSize: 72,
    bold: false,
    color: palette.ink,
  });

  addText(
    slide,
    "Arka designs software, automation, and practical AI around a clear operational baseline and a business outcome.",
    { left: 60, top: 372, width: 900, height: 78 },
    { typeface: bodyFont, fontSize: 26, bold: false, color: palette.muted },
  );

  slide.images.add({
    blob: heroBytes,
    contentType: "image/png",
    alt: "A connected operational system moving from structured data to automated workflows and intelligent decisions",
    fit: "cover",
    position: { left: 60, top: 478, width: 960, height: 332 },
  });

  addRect(slide, { left: 60, top: 748, width: 404, height: 62 }, palette.accent);
  addText(slide, "VALUE BEFORE TECHNOLOGY", { left: 86, top: 756, width: 348, height: 44 }, {
    typeface: bodyFont,
    fontSize: 18,
    bold: true,
    color: palette.light,
  });

  addText(slide, "What we build", { left: 60, top: 858, width: 420, height: 44 }, {
    typeface: headingFont,
    fontSize: 34,
    bold: false,
    color: palette.ink,
  });
  addText(
    slide,
    "Operational software\nCustom portals, intake, approvals, reporting, and system integrations.\n\nWorkflow automation + AI\nConnected processes with AI for unstructured information and decision support.",
    { left: 60, top: 916, width: 444, height: 230 },
    { typeface: bodyFont, fontSize: 21, bold: false, color: palette.muted },
  );

  addRect(slide, { left: 534, top: 852, width: 2, height: 292 }, palette.border);

  addText(slide, "How ROI stays visible", { left: 578, top: 858, width: 442, height: 44 }, {
    typeface: headingFont,
    fontSize: 34,
    bold: false,
    color: palette.ink,
  });

  addText(slide, "01", { left: 578, top: 920, width: 48, height: 32 }, {
    typeface: bodyFont,
    fontSize: 17,
    bold: true,
    color: palette.accent,
  });
  addText(slide, "Baseline the cost of delay, rework, and manual effort.", { left: 630, top: 916, width: 380, height: 54 }, {
    typeface: bodyFont,
    fontSize: 20,
    bold: false,
    color: palette.muted,
  });

  addText(slide, "02", { left: 578, top: 994, width: 48, height: 32 }, {
    typeface: bodyFont,
    fontSize: 17,
    bold: true,
    color: palette.accent,
  });
  addText(slide, "Build the smallest system that changes one important metric.", { left: 630, top: 990, width: 380, height: 54 }, {
    typeface: bodyFont,
    fontSize: 20,
    bold: false,
    color: palette.muted,
  });

  addText(slide, "03", { left: 578, top: 1068, width: 48, height: 32 }, {
    typeface: bodyFont,
    fontSize: 17,
    bold: true,
    color: palette.accent,
  });
  addText(slide, "Compare the result before expanding scope or investment.", { left: 630, top: 1064, width: 380, height: 54 }, {
    typeface: bodyFont,
    fontSize: 20,
    bold: false,
    color: palette.muted,
  });

  addRect(slide, { left: 0, top: 1184, width: 1080, height: 166 }, palette.night);
  addText(slide, "Bring us one costly workflow", { left: 60, top: 1212, width: 620, height: 52 }, {
    typeface: headingFont,
    fontSize: 36,
    bold: false,
    color: palette.light,
  });
  addText(slide, "Book a 40-minute scoping call", { left: 60, top: 1274, width: 360, height: 34 }, {
    typeface: bodyFont,
    fontSize: 19,
    bold: true,
    color: palette.sage,
  });
  addText(slide, "build@arkaflow.co\narkaflow.co", { left: 744, top: 1218, width: 276, height: 74 }, {
    typeface: bodyFont,
    fontSize: 19,
    bold: false,
    color: palette.light,
  });

  await writeBlob(
    path.join(previewDir, "arka-products-services-flyer-v2.png"),
    await presentation.export({ slide, format: "png", scale: 1 }),
  );

  const draftPath = path.join(buildDir, "arka-products-services-flyer-draft.pptx");
  await (await PresentationFile.exportPptx(presentation)).save(draftPath);

  const { finalizePresentation } = await import(pathToFileURL(
    path.join(skillDir, "container_tools/artifact_tool_utils.mjs"),
  ).href);
  const stagingDir = path.join(buildDir, ".codex-finalizer");
  await fs.mkdir(stagingDir, { recursive: true });
  const candidatePath = path.join(stagingDir, "candidate.pptx");
  await fs.copyFile(draftPath, candidatePath);

  await finalizePresentation({
    explicitTotalSlideCount: 1,
    requiredNativeTableOwnerSlides: [],
    requiredNativeChartOwnerSlides: [],
    workspaceDir,
    candidatePath,
    finalPath,
    pythonExecutable,
    integrityValidatorPath: path.join(skillDir, "container_tools/inspect_presentation_package_integrity.py"),
    layoutValidatorPath: path.join(skillDir, "container_tools/inspect_presentation_layout_geometry.py"),
    layoutArgs: [
      "--expected-slide-size-emu", "10287000,12858750",
      "--validate-bullet-geometry",
      "--validate-heading-fit",
    ],
    fontPolicy: { basis: "design", families: [headingFont, bodyFont] },
    verifyArtifactToolImport: true,
    receiptPath: path.join(stagingDir, "arka-products-services-flyer-v2.validation.json"),
  });

  const checked = await PresentationFile.importPptx(await FileBlob.load(finalPath));
  await writeBlob(
    path.join(previewDir, "arka-products-services-flyer-final-v2.png"),
    await checked.export({ slide: checked.slides.items[0], format: "png", scale: 1 }),
  );

  console.log(JSON.stringify({ finalPath, preview: path.join(previewDir, "arka-products-services-flyer-final-v2.png") }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

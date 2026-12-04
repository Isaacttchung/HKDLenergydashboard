import type JSZip from "jszip";

/**
 * Removing `xl/calcChain.xml` without cleaning package metadata leaves a dangling
 * relationship — Excel shows a repair dialog even when tables/charts are fine.
 */
export async function stripCalcChainFromPackage(zip: JSZip): Promise<void> {
  zip.remove("xl/calcChain.xml");

  const relsPath = "xl/_rels/workbook.xml.rels";
  const relsXml = await zip.file(relsPath)?.async("string");
  if (relsXml) {
    const stripped = relsXml.replace(
      /<Relationship\b[^>]*Type="[^"]*\/calcChain"[^/]*\/>/g,
      "",
    );
    if (stripped !== relsXml) {
      zip.file(relsPath, stripped);
    }
  }

  const ctPath = "[Content_Types].xml";
  const ctXml = await zip.file(ctPath)?.async("string");
  if (ctXml) {
    const stripped = ctXml.replace(
      /<Override\b[^>]*PartName="\/xl\/calcChain\.xml"[^>]*\/>/g,
      "",
    );
    if (stripped !== ctXml) {
      zip.file(ctPath, stripped);
    }
  }
}
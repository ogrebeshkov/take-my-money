import { quickStartViewerPlugins, RicosViewer } from "@wix/ricos";
import "@wix/ricos/css/all-plugins-viewer.css";
import type { RichContent } from "@wix/ricos";

// Module-level, once — not per render.
const plugins = quickStartViewerPlugins();

export default function RicosContent({ content }: { content: unknown }) {
  if (!content) return null;
  return (
    <div className="ricos-content">
      <RicosViewer content={content as RichContent} plugins={plugins} />
    </div>
  );
}

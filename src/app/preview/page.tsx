import type { Metadata } from "next";
import { PreviewStudio } from "./preview-studio";

export const metadata: Metadata = {
  title: "Venxr People · UI Preview Studio",
  description: "Parallel Android & Desktop live UI preview for Venxr People",
};

export default function PreviewPage() {
  return <PreviewStudio />;
}

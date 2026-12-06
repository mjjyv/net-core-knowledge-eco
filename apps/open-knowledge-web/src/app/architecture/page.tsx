import type { Metadata } from "next";
import { ArchitectureExplorer } from "@/components/architecture/ArchitectureExplorer";

export const metadata: Metadata = {
  title: "Kiến Trúc Hệ Thống",
  description:
    "Sơ đồ tương tác Ma trận Lai ánh xạ 4 tầng Clean Architecture và 7 khía cạnh chức năng MECE cùng 16 luồng Use Cases & Sequence Flows của The Ecosystem."
};

export default function ArchitecturePage() {
  return <ArchitectureExplorer />;
}

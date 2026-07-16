import type { Metadata } from "next";
import JournalFinder from "./JournalFinder";

export const metadata: Metadata = {
  title: "刊界｜期刊分区与指标查询",
  description: "按期刊名、ISSN、出版社或研究方向快速查找期刊资料与权威分区入口。",
};

export default function Home() {
  return <JournalFinder />;
}

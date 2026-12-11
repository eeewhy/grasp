import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

// Tailwind: className은 전부 Tailwind 유틸리티 클래스 (별도 .css 파일 없음).
export default function Layout({ crumbs, children }) {
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar crumbs={crumbs} />
        <div className="print-body mx-auto w-full max-w-[1680px] px-7 pt-6 pb-10 max-[700px]:px-4">{children}</div>
      </div>
    </div>
  );
}

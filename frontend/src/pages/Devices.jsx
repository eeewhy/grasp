import { Cable, Info } from "lucide-react";
import Layout from "../components/Layout";
import { devices } from "../data/mockData";

// Tailwind: className은 전부 Tailwind 유틸리티. "card", "tag-ext", "empty-note" 같은 단어형 클래스는
// 순수 CSS가 아니라 src/index.css의 @layer components에서 @apply로 정의한 Tailwind 조합임.
export default function Devices() {
  return (
    <Layout crumbs={["개요", "장치 제어"]}>
      <h1 className="page-title flex items-center gap-2.5">
        장치 제어 <span className="tag-ext">확장</span>
      </h1>
      <p className="page-subtitle">운영자 전용 — 사전 검증된 홈 이동·집게 개폐·정지 요청과 응답을 확인합니다. (MVP 범위 밖, 확장 기능)</p>

      <div className="empty-note mb-4">
        <Info size={14} />이 화면은 PC 브리지 연동 전까지 장치 상태 조회만 제공하는 데모 스캐폴드입니다.
      </div>

      <div className="card">
        <div className="card-title-group mb-3.5">
          <Cable size={15} />
          <span className="card-title">연결된 장치</span>
        </div>
        <ul className="flex flex-col gap-2.5 list-none p-0 m-0">
          {devices.map((d) => (
            <li key={d.name} className="flex items-center justify-between rounded-lg border border-border bg-elevated-2 px-3.5 py-3">
              <span className="text-[13.5px] font-semibold">{d.name}</span>
              <span className="flex items-center gap-1.5 text-[12.5px] text-muted">
                <span className={`inline-block h-[7px] w-[7px] rounded-full ${d.status === "online" ? "bg-success" : "bg-danger"}`} />
                {d.status === "online" ? "온라인" : "오프라인"}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Layout>
  );
}

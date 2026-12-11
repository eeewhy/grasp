import { Component } from "react";
import { getLang, translate } from "../i18n";

// 렌더링 중에 터진 예외를 잡아 빈 화면(백화면) 대신 안내를 보여준다.
// 클래스 컴포넌트만 가능한 기능이라 훅(useI18n) 대신 translate()를 직접 쓴다.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // 콘솔에 남겨서 개발 중/발표 중에 원인을 바로 볼 수 있게 한다.
    console.error("render error:", error, info?.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    const t = (key) => translate(getLang(), key);
    return (
      <div className="flex min-h-screen items-center justify-center px-6 py-10">
        <div className="card w-full max-w-[560px]">
          <h1 className="text-lg font-bold text-danger">{t("errorBoundary.title")}</h1>
          <p className="card-sub mt-2">{t("errorBoundary.desc")}</p>
          <details className="mt-3.5 rounded-lg border border-border bg-elevated-2 px-3 py-2.5 text-[12.5px] text-muted">
            <summary className="cursor-pointer">{t("errorBoundary.detail")}</summary>
            <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-words font-mono text-[11.5px]">
              {String(error?.message || error)}
            </pre>
          </details>
          <button className="btn-primary mt-4" onClick={() => window.location.reload()}>
            {t("errorBoundary.reload")}
          </button>
        </div>
      </div>
    );
  }
}

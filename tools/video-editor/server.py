"""Serve the local GraspLab A/B video editor and render comparisons with FFmpeg."""

import argparse
import math
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
from threading import BoundedSemaphore


ROOT = Path(__file__).resolve().parent
MAX_VIDEO = 64 * 1024 * 1024
FPS = 25
ONE_JOB = BoundedSemaphore(1)
ASSETS = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/editor.js": ("editor.js", "text/javascript; charset=utf-8"),
    "/editor.css": ("editor.css", "text/css; charset=utf-8"),
}


def render(ffmpeg, source_a, source_b, start_a, start_b, duration, target):
    frames = round(duration * FPS)
    layout = ("fps=25,scale=480:270:force_original_aspect_ratio=decrease,"
              "pad=480:270:(ow-iw)/2:(oh-ih)/2,setsar=1")
    command = [ffmpeg, "-nostdin", "-hide_banner", "-loglevel", "error", "-nostats",
               "-progress", "pipe:1", "-filter_complex_threads", "1"]
    for start, source in ((start_a, source_a), (start_b, source_b)):
        command.extend(["-threads", "2", "-ss", f"{start:.3f}", "-protocol_whitelist", "file",
                        "-f", "mov", "-enable_drefs", "0", "-i", str(source)])
    command.extend([
        "-filter_complex", f"[0:v]{layout}[a];[1:v]{layout}[b];[a][b]hstack=shortest=1[out]",
        "-map", "[out]", "-an", "-map_metadata", "-1", "-frames:v", str(frames),
        "-c:v", "libx264", "-threads", "2", "-preset", "fast", "-pix_fmt", "yuv420p",
        "-movflags", "+faststart", str(target),
    ])
    result = subprocess.run(command, capture_output=True, text=True, errors="replace", timeout=90)
    if result.returncode != 0:
        raise ValueError("MP4 영상을 읽거나 합성할 수 없습니다.")
    rendered = [line.removeprefix("frame=").strip() for line in result.stdout.splitlines()
                if line.startswith("frame=")]
    if not rendered or int(rendered[-1]) != frames:
        raise ValueError("선택한 구간이 한쪽 영상보다 깁니다. 시작 시점이나 길이를 조정하세요.")


class EditorHandler(BaseHTTPRequestHandler):
    def setup(self):
        super().setup()
        self.connection.settimeout(15)

    def allowed_host(self):
        return self.headers.get("Host") == f"127.0.0.1:{self.server.server_port}"

    def respond(self, status, body, content_type="text/plain; charset=utf-8"):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Content-Security-Policy",
                         "default-src 'none'; script-src 'self'; style-src 'self'; "
                         "media-src blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'")
        self.end_headers()
        self.wfile.write(body)

    def message(self, status, text):
        self.respond(status, text.encode("utf-8"))

    def reject_upload(self, status, text):
        # While Chrome is still sending a valid-size body, closing on Windows can reset the response.
        length = self.headers.get("Content-Length", "")
        if length.isdecimal() and len(length) <= 9:
            remaining = int(length)
            if remaining <= 2 * MAX_VIDEO:
                try:
                    while remaining:
                        chunk = self.rfile.read(min(remaining, 1024 * 1024))
                        if not chunk:
                            break
                        remaining -= len(chunk)
                except (ConnectionError, TimeoutError):
                    return
        self.message(status, text)

    def do_GET(self):
        if not self.allowed_host():
            self.message(403, "로컬 편집기 주소를 사용하세요.")
        elif self.path in ASSETS:
            filename, content_type = ASSETS[self.path]
            self.respond(200, (ROOT / filename).read_bytes(), content_type)
        else:
            self.message(404, "요청한 페이지를 찾을 수 없습니다.")

    def do_POST(self):
        if not self.allowed_host() or self.headers.get("Origin") != f"http://127.0.0.1:{self.server.server_port}":
            self.reject_upload(403, "편집기 화면에서 요청해 주세요.")
            return
        if self.path != "/api/render":
            self.reject_upload(404, "요청한 기능을 찾을 수 없습니다.")
            return
        if self.headers.get_content_type() != "application/octet-stream":
            self.reject_upload(415, "영상 두 개가 필요합니다.")
            return

        try:
            length = int(self.headers["Content-Length"])
            first = int(self.headers["X-Video-A-Length"])
            start_a = float(self.headers["X-Start-A"])
            start_b = float(self.headers["X-Start-B"])
            duration = float(self.headers["X-Duration"])
        except (TypeError, ValueError):
            self.reject_upload(400, "영상 크기와 시간 값을 확인하세요.")
            return
        if not 0 < first <= MAX_VIDEO or not 0 < length - first <= MAX_VIDEO:
            self.reject_upload(413, "각 영상은 64 MiB 이하의 비어 있지 않은 파일이어야 합니다.")
            return
        if (not all(math.isfinite(value) and 0 <= value <= 3600 for value in (start_a, start_b))
                or not math.isfinite(duration) or not 1 <= duration <= 60):
            self.reject_upload(400, "시작 시점은 0~3600초, 비교 길이는 1~60초로 지정하세요.")
            return
        if not ONE_JOB.acquire(blocking=False):
            self.reject_upload(503, "다른 영상을 처리 중입니다. 잠시 후 다시 시도하세요.")
            return

        try:
            with TemporaryDirectory(prefix="grasplab-video-") as folder:
                directory = Path(folder)
                source_a, source_b, target = (directory / name for name in ("a.mp4", "b.mp4", "comparison.mp4"))
                for source, size in ((source_a, first), (source_b, length - first)):
                    with source.open("wb") as output:
                        while size:
                            chunk = self.rfile.read(min(size, 1024 * 1024))
                            if not chunk:
                                raise ValueError("영상 전송이 완료되지 않았습니다.")
                            output.write(chunk)
                            size -= len(chunk)
                render(self.server.ffmpeg, source_a, source_b, start_a, start_b, duration, target)
                self.respond(200, target.read_bytes(), "video/mp4")
        except ValueError as error:
            self.message(422, str(error))
        except (TimeoutError, subprocess.TimeoutExpired):
            self.message(504, "영상 전송 또는 합성이 너무 오래 걸렸습니다.")
        except (BrokenPipeError, ConnectionResetError):
            pass
        except OSError as error:
            self.log_error("%s", error)
            self.message(500, "영상 처리기를 실행하지 못했습니다.")
        finally:
            ONE_JOB.release()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=18124)
    parser.add_argument("--ffmpeg", help="FFmpeg 실행 파일 경로")
    args = parser.parse_args()
    ffmpeg = args.ffmpeg or shutil.which("ffmpeg")
    if not ffmpeg:
        try:
            from imageio_ffmpeg import get_ffmpeg_exe
            ffmpeg = get_ffmpeg_exe()
        except (ImportError, RuntimeError):
            parser.error("FFmpeg를 설치하거나 --ffmpeg 경로를 지정하세요.")
    with ThreadingHTTPServer(("127.0.0.1", args.port), EditorHandler) as server:
        server.ffmpeg = ffmpeg
        print(f"GraspLab video editor: http://127.0.0.1:{server.server_port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            return


if __name__ == "__main__":
    main()

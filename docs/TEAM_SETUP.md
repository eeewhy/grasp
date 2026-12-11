# GraspLab 팀원 설치·실행 안내

Windows 개발 환경에서 **웹 본체와 영상 편집기를 각자 PC에서 실행**하는 안내입니다. 웹 개발과 로컬 MP4 편집에는 Unity가 필요하지 않습니다.

## 1. 준비할 도구

| 사용 목적 | 따로 준비할 것 | 명령이 자동으로 받는 것 |
| --- | --- | --- |
| 코드 받기 | Git | 아래 `git clone`으로 웹·백엔드·편집기 소스 받기 |
| 프런트엔드 개발 | Node.js 24 계열과 npm. 검증 환경은 Node.js 24.19.0, npm 11.17.0입니다. | `npm ci`로 React, Tailwind CSS, Recharts 등 잠금 파일 의존성 설치 |
| Spring Boot 백엔드 | **JDK 17**과 **PostgreSQL 서버**. PostgreSQL 서비스가 기동돼 있어야 합니다. | `gradlew.bat`가 해당 버전의 Gradle과 Spring Boot·Flyway·PostgreSQL JDBC 등 설치 |
| 영상 편집기 사용 | **Python 3.10 이상**, MP4/H.264 인코딩을 지원하는 **FFmpeg**. 아래 Python 패키지 설치로 FFmpeg를 준비하는 방법도 있습니다. | 선택한 방법에 따라 FFmpeg가 PATH 또는 Python 환경에서 로드됩니다. |

의존성을 처음 받을 때는 인터넷 연결이 필요합니다. PostgreSQL과 JDK, Node.js는 필요한 기능에 맞춰 한 번 설치합니다. 프런트엔드와 영상 편집기를 별도로 실행할 수 있고, 전체 웹을 사용하려면 백엔드와 PostgreSQL도 함께 실행합니다.

## 2. 팀 저장소 받기

작업 폴더를 정하고 PowerShell에서 실행합니다. 아래 명령으로 백엔드·프런트엔드·영상 편집기를 함께 받습니다.

```powershell
git clone --branch kimyeonho https://github.com/eeewhy/grasp.git
Set-Location grasp
```

```text
grasp/
  src/                  Spring Boot 백엔드
  gradlew.bat           백엔드 빌드·실행 명령
  frontend/             React 화면
  tools/video-editor/   독립 영상 편집기
  docs/TEAM_SETUP.md    팀 설치 안내 (요약은 루트 README.md)
```

이미 팀 저장소를 복제했다면 `git status`로 개인 변경을 확인한 뒤 `kimyeonho`로 이동하고 `git pull --ff-only`로 최신 소스를 받습니다.

이 브랜치에는 비교 화면의 **결과가 바뀐 회차만 보기**, 해당 두 영상을 여는 리플레이 링크, **FFmpeg 비교 영상 편집기**, 서버 오류 메시지 표시가 들어 있습니다. `grasp`의 비교 API REST Docs는 백엔드 테스트를 기반으로 생성되며, 실행 JAR에서 `/docs/index.html`로 볼 수 있습니다.

## 3. PostgreSQL과 백엔드 실행

로컬 PostgreSQL에서 로그인 가능한 역할 `grasp_dev`와 그 역할이 소유한 빈 데이터베이스 `grasp_dev`를 만듭니다. 비밀번호는 각자 정합니다. pgAdmin의 역할·DB 생성 화면을 사용하거나, PostgreSQL 명령줄 도구가 PATH에 있으면 아래 명령을 실행합니다. `postgres`는 로컬 PostgreSQL 설치 시 만든 관리자 역할 이름입니다. 다른 이름을 쓴 환경은 바꿔 입력합니다.

```powershell
createuser -h localhost -U postgres --pwprompt grasp_dev
createdb -h localhost -U postgres --owner=grasp_dev grasp_dev
```

첫 번째 PowerShell 터미널에서 `grasp` 저장소 루트를 기준으로 실행합니다.

```powershell
java -version
$env:SPRING_DATASOURCE_URL = 'jdbc:postgresql://localhost:5432/grasp_dev'
$env:SPRING_DATASOURCE_USERNAME = 'grasp_dev'
$dbPassword = Read-Host 'grasp_dev 비밀번호' -AsSecureString
$env:SPRING_DATASOURCE_PASSWORD = [System.Net.NetworkCredential]::new('', $dbPassword).Password
.\gradlew.bat bootRun
```

첫 실행 시 Flyway가 테이블을 만들고 Spring Boot가 기본 포트 `8080`에서 시작합니다. DB가 다른 포트에서 실행 중이면 접속 주소의 `5432`를 바꿉니다. `java -version`에서 JDK 17을 확인하고, 필요하면 JDK 17에 `JAVA_HOME`을 지정합니다. 백엔드 테스트는 같은 DB 환경 변수가 설정된 터미널에서 별도로 `.\gradlew.bat test`를 실행합니다.

## 4. 프런트엔드 실행과 확인

두 번째 PowerShell 터미널에서 `grasp` 저장소 루트를 기준으로 실행합니다.

```powershell
node --version
npm --version
npm --prefix frontend ci
npm --prefix frontend run dev -- --strictPort
```

[로컬 GraspLab](http://localhost:5173/#/login)에서 새 계정을 만든 뒤 로그인합니다. 실험을 하나 등록하고 첨부파일의 업로드·다운로드를 확인할 수 있습니다. Vite는 브라우저의 `/api` 요청을 `localhost:8080`의 Spring Boot에 전달합니다. 필요하면 `npm --prefix frontend run lint`와 `npm --prefix frontend run build`로 검사합니다.

처음 만든 DB에는 시연 실험과 영상이 비어 있습니다. 기존 시연 화면까지 재현하려면 팀이 공유하는 시연용 회차·영상 자료를 별도로 준비하거나, 자기 계정으로 검증에 사용할 파일을 등록합니다.

## 5. 영상 편집기는 필요할 때 실행

Python과 FFmpeg가 PATH에 있으면 세 번째 터미널의 `grasp` 저장소 루트에서 실행합니다.

```powershell
python tools/video-editor/server.py
```

PATH에 FFmpeg가 없다면 아래처럼 편집기 전용 가상 환경을 만들고 패키지로 준비할 수 있습니다.

```powershell
py -3.10 -m venv "$env:LOCALAPPDATA/GraspLab/video-editor-venv"
$editorPython = "$env:LOCALAPPDATA/GraspLab/video-editor-venv/Scripts/python.exe"
& $editorPython -m pip install imageio-ffmpeg==0.6.0
& $editorPython tools/video-editor/server.py
```

`py -3.10`이 없고 PATH의 `python`이 3.10 이상이면 첫 줄의 `py -3.10`을 `python`으로 바꿉니다. 이미 FFmpeg 실행 파일이 있다면 `python tools/video-editor/server.py --ffmpeg '실행 파일의 전체 경로'`도 사용할 수 있습니다.

[로컬 영상 편집기](http://127.0.0.1:18124/)에서 MP4 두 개를 직접 선택할 수 있습니다. GraspLab 비교 리플레이에 두 영상이 있으면 **비교 영상 편집** 버튼으로 가져옵니다. 직접 파일을 선택하는 경로는 웹 본체와 DB를 종료한 상태에서도 작동합니다. [편집기 사용법](../tools/video-editor/README.md)

macOS나 Linux에서는 `gradlew.bat` 대신 `./gradlew`, Python 실행은 보통 `python3`를 사용합니다. Spring 접속 설정 세 개는 셸에서 `export`합니다. 이 문서의 실행 순서와 포트는 그대로 적용되며, 이번 팀 공유 검증은 Windows에서 진행했습니다.

## 6. 실행이 막힐 때

| 증상 | 확인할 곳 |
| --- | --- |
| `gradlew.bat`를 찾을 수 없음 | 터미널의 현재 폴더가 복제한 `grasp` 저장소의 루트인지 확인 |
| DB 연결 오류 | PostgreSQL 서비스, 포트, DB 이름, 역할·암호와 현재 터미널의 환경 변수 확인 |
| 화면은 열리지만 `/api`가 실패 | 백엔드가 `localhost:8080`에서 실행 중인지 확인 |
| 편집기에서 영상을 못 가져옴 | 로컬 GraspLab에서 로그인했는지, 두 회차에 영상이 있는지, 팝업이 허용되는지, 편집기가 `18124` 포트에서 실행 중인지 확인 |
| 팀원의 브랜치에 최신 기능이 없음 | `git branch --show-current`로 `kimyeonho`인지 확인한 뒤 `git pull --ff-only` 실행 |

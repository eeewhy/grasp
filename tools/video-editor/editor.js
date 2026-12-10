const byId = (id) => document.getElementById(id);
const status = byId('status');
const makeVideo = byId('render');
const duration = byId('duration');
const output = byId('output');
const clips = ['a', 'b'].map((side) => ({
  input: byId(`file-${side}`), name: byId(`name-${side}`),
  video: byId(`video-${side}`), start: byId(`start-${side}`), capture: byId(`capture-${side}`),
  file: null,
}));
const maximumSize = 64 * 1024 * 1024;

function showStatus(message, error = false) {
  status.textContent = message;
  status.setAttribute('role', error ? 'alert' : 'status');
}

function loadClip(clip, file) {
  if (!file.size || file.size > maximumSize) throw new Error('각 영상은 64 MiB 이하의 비어 있지 않은 MP4여야 합니다.');
  if (clip.video.src) URL.revokeObjectURL(clip.video.src);
  clip.file = file;
  clip.name.textContent = file.name;
  clip.start.value = '0';
  clip.capture.disabled = true;
  clip.video.src = URL.createObjectURL(file);
  clip.video.hidden = false;
  makeVideo.disabled = !clips.every((entry) => entry.file);
}

for (const clip of clips) {
  clip.input.addEventListener('change', () => {
    const file = clip.input.files[0];
    if (!file) return;
    try {
      loadClip(clip, file);
      showStatus('');
    } catch (error) {
      clip.input.value = '';
      showStatus(error.message, true);
    }
  });
  clip.video.addEventListener('loadedmetadata', () => { clip.capture.disabled = false; });
  clip.video.addEventListener('error', () => showStatus(`${clip.file.name} 미리보기를 열 수 없습니다.`, true));
  clip.capture.addEventListener('click', () => { clip.start.value = clip.video.currentTime.toFixed(3); });
}

byId('editor').addEventListener('submit', async (event) => {
  event.preventDefault();
  const [a, b] = clips;
  const length = duration.valueAsNumber;
  if (!a.file || !b.file) return;
  if (clips.some(({ video, start }) => Number.isFinite(video.duration) && start.valueAsNumber + length > video.duration + 0.02)) {
    showStatus('선택한 구간이 한쪽 영상보다 깁니다. 시작 시점이나 길이를 조정하세요.', true);
    return;
  }

  makeVideo.disabled = true;
  for (const clip of clips) clip.input.disabled = true;
  showStatus('FFmpeg로 비교 영상을 만드는 중입니다.');
  byId('result').hidden = true;
  try {
    const response = await fetch('/api/render', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-Video-A-Length': String(a.file.size),
        'X-Start-A': a.start.value,
        'X-Start-B': b.start.value,
        'X-Duration': duration.value,
      },
      body: new Blob([a.file, b.file]),
    });
    if (!response.ok) throw new Error(await response.text());
    if (output.src) URL.revokeObjectURL(output.src);
    output.src = URL.createObjectURL(await response.blob());
    byId('download').href = output.src;
    byId('result').hidden = false;
    showStatus('비교 영상이 완성됐습니다.');
  } catch (error) {
    showStatus(error.message || '영상을 만들지 못했습니다.', true);
  } finally {
    for (const clip of clips) clip.input.disabled = false;
    makeVideo.disabled = false;
  }
});

const source = new URLSearchParams(location.hash.slice(1)).get('source');
if (window.opener && source && /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(source)) {
  const receiveVideos = ({ origin, source: sender, data }) => {
    if (origin !== source || sender !== window.opener) return;
    if (data?.type === 'grasplab-video-editor:error') {
      showStatus('GraspLab 영상을 가져오지 못했습니다. MP4 파일을 직접 선택할 수 있습니다.', true);
    } else if (data?.type === 'grasplab-video-editor:files' && data.files?.length === 2
      && data.files.every((file) => file instanceof File)) {
      try {
        for (const [index, file] of data.files.entries()) loadClip(clips[index], file);
        showStatus('GraspLab에서 영상 두 개를 가져왔습니다.');
      } catch (error) {
        showStatus(error.message, true);
      }
    } else {
      return;
    }
    window.removeEventListener('message', receiveVideos);
  };
  window.addEventListener('message', receiveVideos);
  showStatus('GraspLab에서 영상을 불러오는 중입니다.');
  window.opener.postMessage({ type: 'grasplab-video-editor:ready' }, source);
}

# ScreenKit V1.6

基于 ScreenKit V1.5 源码升级，保留录屏转长图、截图拼接、视频转 GIF、中文/English、PWA 安装及本地处理。无需上传照片或视频到服务器；运行时无外部依赖。

## 更新到已有 GitHub Pages
解压 ZIP，将 index.html、app.js、matcher.js（新增）、sw.js、manifest.json、icon.png 放到原来网站的发布目录，替换同名文件并提交。不要只替换 app.js。原先的 GitHub Pages 地址及主屏幕图标可以继续使用。部署完成后在 Safari 打开网页刷新，退出并重新打开主屏幕应用，确认标题显示 V1.6。若仍显示 V1.5，先确认 Pages 部署成功；必要时清理该网站的缓存并重新添加。
 
## 使用
1. 选择录屏，滚动方向和自动裁剪默认保持自动，顶部/底部填 0。
2. 非零的手动裁剪值优先；关闭自动检测后，0 表示不裁剪。
3. 生成并预览后保存/分享。不能验证重叠时仍会报错，不强制拼接。
4. 视频应在 60 秒内，尽量保持单一阅读方向、相邻帧有重叠；不得跳页。长图限制保持为 16000 像素高且最多 1600 万像素。

## Changes
- Automatically estimate stationary edge strips from multiple frames, instead of fixed 10%/9% crops.
- Match horizontal and vertical luminance gradients in the central content area, avoiding the common far-right floating controls.
- Validate signed displacements and retain the last verified match before retrying; commit smaller reliable steps.
- Start at 15 fps; retry at 30 fps on alignment failure.
- Ignore stationary frames, tolerate small reversals, and report alignment frame numbers and selected crops.
- Version service-worker cache and include matcher.js for offline use.

## Regression test / 回归测试
The supplied 512 × 1112, 30 FPS, 110-frame MP4 was decoded locally with FFmpeg. The original V1.5 app pipeline failed with both standard and foreground signatures. The V1.6 actual JS processing pipeline (Node Canvas adapter with decoded frames) produced the following:

| Test | Result |
|---|---|
| V1.5 original video, standard matching | Failed, could not reliably align frames |
| V1.5 original video, foreground fallback | Failed, could not reliably align frames |
| V1.6 original direction (15 fps) | Pass: 55 sampled frames, 7 committed matches, 512 × 2083 PNG; auto crop 171/0 px |
| V1.6 reversed frame order | Pass: 512 × 2084 PNG, reverse selected automatically |
| V1.6 five overlapping still frames from same sample | Pass: 512 × 2083 PNG |
| GIF, 1 sec, 5 fps, width 240 | Pass: FFprobe decoded five frames, 240 × 521 |
| Synthetic matching tests | Pass: positive and negative shift, no movement, right-side overlay and unrelated scene |
| JS parse check | Pass |

The original fixed top crop left ~60 px of stationary navigation; the default bottom crop also removed ~100 px of moving content. At video frame 30 the old standard registration rejected the measured 86 px shift (error 0.278 vs threshold 0.25). Successive misses exceeded the fallback's useful overlap. The old foreground fallback rejected similar shifts because its ambiguity threshold was too strict for this scene.

The output was visually checked: main content is continuous, including the dark footer. A floating button remains visible once, and scrollbars may appear on the right; the matcher avoids these but does not remove them from exported pixels. The video sample and generated private imagery are not bundled. A real mobile Safari installation and service-worker refresh could not be tested in this environment; the browser executable was unavailable. The tests validate the actual JavaScript processing pipeline against decoded frames, not Safari's video-seeking behaviour. The heuristic may still require manual crop for dynamic headers, unusual layouts or insufficient overlap.

Run the portable synthetic unit tests with `node tests/matcher.test.cjs`. No runtime npm dependencies are needed by the web app.

/** Zero-dependency i18n for the asset browser (zh / en / ja / ko). */

export const LOCALES = [
    { code: "zh", native: "中文" },
    { code: "en", native: "English" },
    { code: "ja", native: "日本語" },
    { code: "ko", native: "한국어" },
] as const;

export type Locale = (typeof LOCALES)[number]["code"];

type Strings = Partial<Record<Locale, string>>;
const MESSAGES: Record<string, Strings> = {
    "app.title": { zh: "BD2 资源浏览器", en: "BD2 Asset Browser", ja: "BD2 アセットブラウザ", ko: "BD2 리소스 브라우저" },
    "app.config": { zh: "配置", en: "Settings", ja: "設定", ko: "설정" },
    "app.language": { zh: "界面语言", en: "Language", ja: "表示言語", ko: "인터페이스 언어" },
    "app.cdn": { zh: "CDN 地址", en: "CDN URL", ja: "CDN アドレス", ko: "CDN 주소" },
    "app.localPublic": { zh: "本地 public 路径", en: "Local public path", ja: "ローカル public パス", ko: "로컬 public 경로" },
    "app.concurrency": { zh: "并发数", en: "Concurrency", ja: "並列数", ko: "동시 다운로드 수" },
    "app.indexeddbHint": { zh: "资源保存在浏览器本地（IndexedDB），无需 Node、无需启动服务。换浏览器或清理站点数据会丢失已下载资源。", en: "Assets are cached in this browser (IndexedDB) — no Node, no server. Switching browsers or clearing site data removes downloaded assets.", ja: "アセットはブラウザ内（IndexedDB）に保存されます。Node やサーバーは不要です。ブラウザ変更やサイトデータ削除でダウンロード済みアセットは失われます。", ko: "리소스는 이 브라우저(IndexedDB)에 캐시됩니다. Node나 서버가 필요 없습니다. 브라우저 변경이나 사이트 데이터 삭제 시 다운로드한 리소스가 사라집니다." },
    "app.langs": { zh: "语音语种", en: "Voice languages", ja: "音声言語", ko: "음성 언어" },
    "app.saveConfig": { zh: "保存配置", en: "Save settings", ja: "設定を保存", ko: "설정 저장" },
    "app.refreshIndex": { zh: "刷新索引", en: "Refresh index", ja: "インデックスを更新", ko: "인덱스 새로고침" },
    "app.search": { zh: "搜索皮肤名 / 角色…", en: "Search skin / character…", ja: "スキン名 / キャラクターを検索…", ko: "스킨 이름 / 캐릭터 검색…" },
    "app.onlyMissing": { zh: "仅缺失", en: "Missing only", ja: "未ダウンロードのみ", ko: "누락만" },
    "app.onlyMissingTitle": { zh: "只显示含缺失资源的皮肤", en: "Show only skins with missing assets", ja: "未ダウンロードのアセットがあるスキンのみ表示", ko: "누락된 리소스가 있는 스킨만 표시" },
    "app.loading": { zh: "加载中…", en: "Loading…", ja: "読み込み中…", ko: "불러오는 중…" },
    "app.expanding": { zh: "展开中…", en: "Expanding…", ja: "展開中…", ko: "펼치는 중…" },
    "app.expandingGroup": { zh: "正在展开 {group} 的资源列表…", en: "Expanding assets for {group}…", ja: "{group} のリソース一覧を展開中…", ko: "{group} 리소스 목록을 펼치는 중…" },
    "app.selectSkin": { zh: "从左侧选择一个皮肤", en: "Select a skin from the left", ja: "左からスキンを選択してください", ko: "왼쪽에서 스킨을 선택하세요" },
    "app.meta": { zh: "revision {rev} · {total} 条 → {skins} 个皮肤", en: "revision {rev} · {total} items → {skins} skins", ja: "revision {rev} · {total} 件 → {skins} スキン", ko: "revision {rev} · {total}개 항목 → {skins}개 스킨" },
    "app.noMatch": { zh: "无匹配皮肤", en: "No matching skin", ja: "該当するスキンがありません", ko: "일치하는 스킨이 없습니다" },
    "app.noFiles": { zh: "无文件", en: "No files", ja: "ファイルがありません", ko: "파일이 없습니다" },
    "app.cached": { zh: "已缓存 {n}", en: "Cached {n}", ja: "キャッシュ済み {n}", ko: "캐시됨 {n}" },
    "app.totalSize": { zh: "总大小", en: "Total size", ja: "合計サイズ", ko: "총 크기" },
    "app.cachedSize": { zh: "已缓存 {size}", en: "Cached {size}", ja: "キャッシュ済み {size}", ko: "캐시됨 {size}" },
    "app.totalSizeHint": { zh: "该皮肤全部资源体积（含未下载）", en: "Size of all assets in this skin, including not-yet-downloaded ones", ja: "未ダウンロードを含む、このスキンの全リソース容量", ko: "다운로드하지 않은 항목을 포함한 이 스킨의 전체 리소스 크기" },
    "app.normal": { zh: "正常 {n}", en: "OK {n}", ja: "正常 {n}", ko: "정상 {n}" },
    "app.missing": { zh: "未下载 {n}", en: "Missing {n}", ja: "未ダウンロード {n}", ko: "누락 {n}" },
    "app.missingPlain": { zh: "缺失 {n}", en: "Missing {n}", ja: "不足 {n}", ko: "누락 {n}" },
    "app.mismatch": { zh: "校验失败 {n}", en: "Check failed {n}", ja: "検証失敗 {n}", ko: "검증 실패 {n}" },
    "app.downloadAll": { zh: "全部下载 ({n})", en: "Download all ({n})", ja: "すべてダウンロード ({n})", ko: "모두 다운로드 ({n})" },
    "app.downloading": { zh: "下载中…", en: "Downloading…", ja: "ダウンロード中…", ko: "다운로드 중…" },
    "app.downloadProgress": { zh: "下载进度", en: "Download progress", ja: "ダウンロード進捗", ko: "다운로드 진행률" },
    "app.cacheUsage": { zh: "本地缓存 {used} / {limit}", en: "Cache {used} / {limit}", ja: "ローカルキャッシュ {used} / {limit}", ko: "로컬 캐시 {used} / {limit}" },
    "app.cacheHint": { zh: "超过 {limit} 自动清理最久未使用的资源，保留当前皮肤", en: "Auto-prunes least-recently used assets over {limit}; current skin is kept", ja: "{limit} を超えると古いアセットを自動消去します（現在のスキンは保持）", ko: "{limit} 초과 시 오래된 리소스를 자동 정리합니다(현재 스킨은 유지)" },
    "app.cacheToggleTitle": { zh: "本地缓存", en: "Local cache", ja: "ローカルキャッシュ", ko: "로컬 캐시" },
    "app.cacheClear": { zh: "清空", en: "Clear", ja: "クリア", ko: "지우기" },
    "app.cacheClearConfirm": { zh: "确认清空", en: "Confirm clear", ja: "消去を確認", ko: "삭제 확인" },
    "app.cacheCancel": { zh: "取消", en: "Cancel", ja: "キャンセル", ko: "취소" },
    "app.cacheCleared": { zh: "已清空本地缓存（{n} 个文件 / {removed}）", en: "Cleared local cache ({n} files / {removed})", ja: "ローカルキャッシュを消去しました（{n} ファイル / {removed}）", ko: "로컬 캐시를 비웠습니다({n}개 파일 / {removed})" },
    "app.cacheClearHint": { zh: "仅清空当前页面来源的浏览器缓存；其他地址或浏览器不受影响", en: "Clears only this page origin's browser cache; other addresses or browsers are unaffected", ja: "このページのオリジンのキャッシュのみ消去します（他のアドレス/ブラウザは対象外）", ko: "이 페이지 출처의 캐시만 지웁니다(다른 주소/브라우저는 영향 없음)" },
    "app.cachePruned": { zh: "本地缓存 {used} / {limit}，已自动清理 {removed}，保留当前皮肤", en: "Cache {used} / {limit}; auto-pruned {removed}, current skin kept", ja: "キャッシュ {used} / {limit}、{removed} を自動消去（現在のスキンは保持）", ko: "캐시 {used} / {limit}, {removed} 자동 정리, 현재 스킨 유지" },
    "app.singleExport": { zh: "单人导出", en: "Single-character export", ja: "キャラ単体エクスポート", ko: "단일 캐릭터 내보내기" },
    "app.singlePack": { zh: "单人打包", en: "Single-character pack", ja: "キャラ単体パック", ko: "단일 캐릭터 패키징" },
    "app.ready": { zh: "可导出", en: "Ready", ja: "エクスポート可", ko: "내보내기 가능" },
    "app.packReady": { zh: "打包", en: "Pack", ja: "パック", ko: "패키징" },
    "app.checkFail": { zh: "检查失败", en: "Check failed", ja: "チェック失敗", ko: "검사 실패" },
    "app.missingItems": { zh: "缺 {n} 项", en: "{n} missing", ja: "{n} 件不足", ko: "{n}개 누락" },
    "app.exportZip": { zh: "导出 ZIP", en: "Export ZIP", ja: "ZIP 出力", ko: "ZIP 내보내기" },
    "app.exportZipTitle": { zh: "导出解压即用的独立网页 ZIP", en: "Export a ready-to-use standalone web ZIP", ja: "解凍してすぐ使える単体ウェブ ZIP を出力", ko: "압축 해제 후 바로 사용 가능한 독립 웹 ZIP 내보내기" },
    "app.packTitle": { zh: "打包 {id}", en: "Pack {id}", ja: "{id} をパック", ko: "{id} 패키징" },
    "app.liteTitle": { zh: "WE file:// 兼容包", en: "WE file:// compatible pack", ja: "WE file:// 互換パック", ko: "WE file:// 호환 패키지" },
    "app.deployTitle": { zh: "发布到 Wallpaper Engine 工程目录", en: "Deploy to a Wallpaper Engine project folder", ja: "Wallpaper Engine プロジェクトへ配置", ko: "Wallpaper Engine 프로젝트에 배포" },
    "app.deploy": { zh: "发布 WE", en: "Deploy WE", ja: "WE 配置", ko: "WE 배포" },
    "app.colFile": { zh: "文件", en: "File", ja: "ファイル", ko: "파일" },
    "app.colType": { zh: "类型", en: "Type", ja: "種類", ko: "유형" },
    "app.colSize": { zh: "大小", en: "Size", ja: "サイズ", ko: "크기" },
    "app.colStatus": { zh: "状态", en: "Status", ja: "状態", ko: "상태" },
    "app.progress": { zh: "{done}/{total} · 失败 {failed}", en: "{done}/{total} · {failed} failed", ja: "{done}/{total} · 失敗 {failed}", ko: "{done}/{total} · 실패 {failed}" },
    "app.progressDone": { zh: "完成 {done}/{total}", en: "Done {done}/{total}", ja: "完了 {done}/{total}", ko: "완료 {done}/{total}" },
    "app.failed": { zh: "失败：{msg}", en: "Failed: {msg}", ja: "失敗：{msg}", ko: "실패: {msg}" },
    "app.error": { zh: "错误：{msg}", en: "Error: {msg}", ja: "エラー：{msg}", ko: "오류: {msg}" },
    "app.exportStart": { zh: "导出 {id} 独立网页…", en: "Exporting {id} standalone page…", ja: "{id} の単体ページを出力中…", ko: "{id} 독립 웹 페이지 내보내는 중…" },
    "app.exportStartBrowser": { zh: "导出 {id} 独立网页（纯前端，无需构建）…", en: "Exporting {id} standalone page (browser-only, no build)…", ja: "{id} の単体ページを出力中（ブラウザのみ、ビルド不要）…", ko: "{id} 독립 웹 페이지 내보내는 중(브라우저 전용, 빌드 불필요)…" },
    "app.exportCollected": { zh: "已收集 {n} 个文件，生成 ZIP（{mb} MB）…", en: "Collected {n} files, building ZIP ({mb} MB)…", ja: "{n} ファイルを収集し、ZIP を生成中（{mb} MB）…", ko: "{n}개 파일을 수집하고 ZIP 생성 중({mb} MB)…" },
    "app.exportDedup": { zh: "已解析 {n} 个去重后的媒体文件，收集 {entries} 个条目，生成 ZIP…", en: "Resolved {n} deduplicated media files, {entries} entries, building ZIP…", ja: "{n} 件の重複除外済みアセット、{entries} エントリを解析し ZIP を生成中…", ko: "중복 제거된 미디어 {n}개, 항목 {entries}개를 분석하고 ZIP 생성 중…" },
    "app.exportDone": { zh: "完成：{name}（{mb} MB）\n解压后双击 index.html 即可访问。", en: "Done: {name} ({mb} MB)\nUnzip and double-click index.html to open.", ja: "完了：{name}（{mb} MB）\n解凍して index.html をダブルクリックで開けます。", ko: "완료: {name}({mb} MB)\n압축을 풀고 index.html을 더블클릭하면 열립니다." },
    "app.exportDoneBrowser": { zh: "完成：{name}（{mb} MB）\n解压后双击 index.html 即可在 file:// 下访问。", en: "Done: {name} ({mb} MB)\nUnzip and double-click index.html to open via file://.", ja: "完了：{name}（{mb} MB）\n解凍して index.html をダブルクリックすると file:// で開けます。", ko: "완료: {name}({mb} MB)\n압축을 풀고 index.html을 더블클릭하면 file:// 로 열립니다." },
    "app.exportFailLog": { zh: "导出失败，详见上方日志。", en: "Export failed; see the log above.", ja: "エクスポート失敗。上のログを確認してください。", ko: "내보내기 실패. 위 로그를 확인하세요." },
    "app.exportFailMsg": { zh: "导出失败：{msg}", en: "Export failed: {msg}", ja: "エクスポート失敗：{msg}", ko: "내보내기 실패: {msg}" },
    "app.exportFailMissing": { zh: "缺少 {n} 个媒体文件，请先下载完整资源", en: "{n} media files missing; download all assets first", ja: "アセットが {n} 件不足しています。先にすべてダウンロードしてください", ko: "미디어 파일 {n}개가 누락되었습니다. 먼저 모든 리소스를 다운로드하세요" },
    "app.packStart": { zh: "开始打包 {id}{lite}…", en: "Packing {id}{lite}…", ja: "{id}{lite} のパックを開始…", ko: "{id}{lite} 패키징 시작…" },
    "app.packLiteMode": { zh: "模式：Lite（WE file:// 兼容）", en: "Mode: Lite (WE file:// compatible)", ja: "モード：Lite（WE file:// 互換）", ko: "모드: Lite(WE file:// 호환)" },
    "app.packNormalMode": { zh: "模式：普通单角色包", en: "Mode: standard single-character pack", ja: "モード：通常のキャラ単体パック", ko: "모드: 일반 단일 캐릭터 패키지" },
    "app.packDoneLog": { zh: "完成：dist-single/{out}\n预览：点击该角色行的「预览」在新标签打开。", en: "Done: dist-single/{out}\nPreview: click \"Preview\" on that character's row to open in a new tab.", ja: "完了：dist-single/{out}\nプレビュー：そのキャラの行の「プレビュー」をクリックして新しいタブで開きます。", ko: "완료: dist-single/{out}\n미리보기: 해당 캐릭터 행의 '미리보기'를 클릭해 새 탭에서 여세요." },
    "app.packFailLog": { zh: "打包失败，详见上方日志。", en: "Packing failed; see the log above.", ja: "パック失敗。上のログを確認してください。", ko: "패키징 실패. 위 로그를 확인하세요." },
    "app.packMissing": { zh: "缺少 {n} 个媒体文件，请先在资源列表下载完整后再打包。", en: "{n} media files missing; download all assets in the file list before packing.", ja: "アセットが {n} 件不足しています。パック前にファイル一覧ですべてダウンロードしてください。", ko: "미디어 파일 {n}개가 누락되었습니다. 패키징 전에 파일 목록에서 모두 다운로드하세요." },
    "app.deployStart": { zh: "发布 {id} 到 Wallpaper Engine…", en: "Publishing {id} to Wallpaper Engine…", ja: "{id} を Wallpaper Engine に公開中…", ko: "{id}을 Wallpaper Engine에 게시 중…" },
    "app.deployFailLog": { zh: "发布失败，详见上方日志。", en: "Deploy failed; see the log above.", ja: "配置失敗。上のログを確認してください。", ko: "배포 실패. 위 로그를 확인하세요." },
    "app.deployNoPack": { zh: "找不到打包产物 {dir}，请先打包。", en: "Packed output {dir} not found; pack first.", ja: "パック済み成果物 {dir} がありません。先にパックしてください。", ko: "패키징 결과 {dir}을 찾을 수 없습니다. 먼저 패키징하세요." },
    "app.progressDoneFailed": { zh: "完成 {done}/{total} · 失败 {failed}", en: "Done {done}/{total} · {failed} failed", ja: "完了 {done}/{total} · 失敗 {failed}", ko: "완료 {done}/{total} · 실패 {failed}" },
    "app.exportTitle": { zh: "导出 {id} 独立网页 ZIP", en: "Export {id} standalone ZIP", ja: "{id} の単体ウェブ ZIP を出力", ko: "{id} 독립 웹 ZIP 내보내기" },
    "app.imageSearch": { zh: "在 Google 图片中查看「{name}」", en: "View “{name}” in Google Images", ja: "「{name}」を Google 画像で見る", ko: "Google 이미지에서 \"{name}\" 보기" },
    "app.preview": { zh: "预览", en: "Preview", ja: "プレビュー", ko: "미리보기" },
    "app.previewTitle": { zh: "在新标签打开壁纸预览", en: "Open wallpaper preview in a new tab", ja: "新しいタブで壁紙をプレビュー", ko: "새 탭에서 배경화면 미리보기" },
    "app.previewStart": { zh: "准备 {id} 的预览…", en: "Preparing preview for {id}…", ja: "{id} のプレビューを準備中…", ko: "{id} 미리보기 준비 중…" },
    "app.previewBlocked": { zh: "浏览器拦截了新标签，请允许弹出窗口后重试", en: "The browser blocked the new tab; allow pop-ups and try again", ja: "ブラウザが新しいタブをブロックしました。ポップアップを許可して再試行してください", ko: "브라우저가 새 탭을 차단했습니다. 팝업을 허용한 뒤 다시 시도하세요" },
    "app.previewFail": { zh: "预览失败：{msg}", en: "Preview failed: {msg}", ja: "プレビューに失敗しました: {msg}", ko: "미리보기 실패: {msg}" },
    "app.deployWe": { zh: "发布 WE", en: "Publish WE", ja: "WE に公開", ko: "WE 게시" },
    "app.deployWeTitle": { zh: "发布到 Wallpaper Engine 工程目录", en: "Publish to a Wallpaper Engine project folder", ja: "Wallpaper Engine プロジェクトに公開", ko: "Wallpaper Engine 프로젝트에 게시" },
    "app.wePickDir": { zh: "请在弹窗中选择 Wallpaper Engine 的 projects 目录…", en: "Select the Wallpaper Engine projects folder in the dialog…", ja: "ダイアログで Wallpaper Engine の projects フォルダーを選択…", ko: "대화상자에서 Wallpaper Engine의 projects 폴더를 선택하세요…" },
    "app.weWriting": { zh: "已写入 {n} 个文件…", en: "Wrote {n} files…", ja: "{n} 個ファイルを書き込みました…", ko: "{n}개 파일 작성…" },
    "app.weUnsupported": { zh: "当前浏览器不支持直接写入目录，改为导出 WE 工程 ZIP", en: "This browser cannot write folders directly; exporting a WE project ZIP instead", ja: "このブラウザはフォルダーへの直接書き込みに対応していないため、WE プロジェクト ZIP を出力します", ko: "이 브라우저는 폴더 직접 쓰기를 지원하지 않아 WE 프로젝트 ZIP을 내보냅니다" },
    "app.weUnavailable": { zh: "WE 发布模块未加载", en: "WE publisher module not loaded", ja: "WE 公開モジュールが読み込まれていません", ko: "WE 게시 모듈이 로드되지 않았습니다" },
    "app.deployDone": { zh: "已发布到 {root}\\{dir}（{n} 个文件 / {mb} MB）", en: "Published to {root}\\{dir} ({n} files / {mb} MB)", ja: "{root}\\{dir} に公開しました（{n} ファイル / {mb} MB）", ko: "{root}\\{dir}에 게시했습니다 ({n}개 파일 / {mb} MB)" },
    "app.deployPreviewHint": { zh: "提示：把 preview.gif 放进该工程目录即可设置缩略图，重新发布不会覆盖", en: "Tip: drop a preview.gif into the folder to set a thumbnail; re-publishing won't overwrite it", ja: "ヒント: preview.gif を入れるとサムネイルを設定できます。再公開では上書きされません", ko: "팁: preview.gif를 넣으면 썸네일을 설정할 수 있으며 다시 게시해도 덮어쓰지 않습니다" },
    "app.deployCancel": { zh: "已取消发布", en: "Publishing cancelled", ja: "公開をキャンセルしました", ko: "게시를 취소했습니다" },
    "app.deployFailMsg": { zh: "发布失败：{msg}", en: "Publish failed: {msg}", ja: "公開に失敗しました: {msg}", ko: "게시 실패: {msg}" },
    "app.deployZipDone": { zh: "已导出 WE 工程 ZIP：{name}（{mb} MB）。解压到 WE 的 projects 目录即可。", en: "Exported WE project ZIP: {name} ({mb} MB). Unzip it into the WE projects folder.", ja: "WE プロジェクト ZIP を出力しました: {name} ({mb} MB)。WE の projects フォルダーに解凍してください。", ko: "WE 프로젝트 ZIP을 내보냈습니다: {name} ({mb} MB). WE의 projects 폴더에 압축 해제하세요." },
    "app.previewOverlayCaptured": { zh: "已接收预览中的组件预设，后续的导出 ZIP / 发布 WE 会使用它", en: "Captured the overlay preset from preview; later ZIP exports / WE publishes will use it", ja: "プレビューのウィジェットプリセットを受け取りました。以降の ZIP 出力 / WE 公開で使用します", ko: "미리보기의 위젯 프리셋을 받았습니다. 이후 ZIP 내보내기 / WE 게시에서 사용합니다" },
    "app.overlayBaked": { zh: "已将预览预设烘焙进导出包（打开即为该外观）", en: "Baked the preview preset into the bundle (opens with that look)", ja: "プレビューのプリセットを出力パッケージに焼き込みました（その外観で起動）", ko: "미리보기 프리셋을 내보내기 패키지에 포함했습니다(해당 외관으로 시작)" },
};

const STORAGE_KEY = "bd2-asset-browser.locale";

function detect(): Locale {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved && LOCALES.some((l) => l.code === saved)) return saved as Locale;
    } catch { /* ignore */ }
    const nav = (navigator.language || "zh").toLowerCase();
    if (nav.startsWith("ja")) return "ja";
    if (nav.startsWith("ko")) return "ko";
    if (nav.startsWith("en")) return "en";
    return "zh";
}

let locale: Locale = detect();
const listeners = new Set<() => void>();

export function getLocale(): Locale {
    return locale;
}

export function setLocale(next: Locale): void {
    if (!LOCALES.some((l) => l.code === next)) return;
    locale = next;
    try { localStorage.setItem(STORAGE_KEY, locale); } catch { /* ignore */ }
    document.documentElement.lang = locale === "zh" ? "zh-CN" : locale;
    listeners.forEach((fn) => fn());
}

export function subscribeLocale(fn: () => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
}

/** Translate a key, interpolating {vars}; falls back zh then the key. */
export function t(key: string, vars?: Record<string, string | number>): string {
    const msg = MESSAGES[key] || {};
    let text = msg[locale] ?? msg.zh ?? key;
    if (vars) text = text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
    return text;
}

document.documentElement.lang = locale === "zh" ? "zh-CN" : locale;

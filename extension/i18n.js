// Panel languages: English, Español, Tiếng Việt, 中文, 한국어, 日本語.
// Only the panel's labels are translated. Scanner log lines stay in English so bug reports read the same.
// {x} placeholders are filled in by t(key, {x: ...}).
(function (root) {
  'use strict';
  const STRINGS = {
    en: {
      tagline: 'Batch prompts over images. Named your way.',
      source: 'SOURCE', modeFolder: 'Folder of images', modeImage: 'One image', modeNone: 'No image (text to image)',
      pickIn: 'Source images…', pickImg: 'Pick an image…', pickOut: 'Save results to…',
      noFolder: 'no folder picked', noImage: 'no image picked',
      outHint: 'No output folder? Results go to Downloads/Bemor.Flow.',
      prompts: 'PROMPTS', presetPick: 'Prompt sets…', builtIn: 'Built-in', mine: 'My sets',
      load: 'Load', saveSet: 'Save as set', del: 'Delete', export: 'Export', import: 'Import',
      promptHint: 'One prompt per line. Start a line with a word and a colon (angry: …) to tag it; the tag goes into the file name. Lines starting with # are skipped.',
      count: '{p} prompt(s) × {s} image(s) = {j} generation(s)',
      likeness: 'Keep likeness: add this before every prompt when an image is attached',
      nameFirst: 'Start each prompt with its file name (Flow names the image from it)',
      naming: 'NAMING', image1: 'Image 1', image2: 'Image 2', blankSkip: '(blank = skip)',
      serial: 'Number the files (01_, 02_ …)',
      tokens: 'Tokens: {base} source name · {tag} prompt tag · {i} job number · {n} prompt number · {date} YYYYMMDD · / makes a subfolder. The extension is added for you.',
      run: 'HIT THE GAS', only: 'Only names or tags containing: cat, happy (blank = all)',
      limit: 'Jobs this run', coolMin: 'Cooldown min (s)', coolMax: 'Cooldown max (s)', giveUp: 'Give up after (s)', retries: 'Retries',
      skip: 'Skip jobs whose result already exists', sheet: 'Build a contact sheet per source (runs with 2+ prompts)',
      start: "LET 'EM RIP", stop: 'PULL OVER',
      queue: 'QUEUE', queueEmpty: 'Nothing queued yet.', retryFailed: 'Retry failed', redo: 'Redo',
      st_pending: 'pending', st_generating: 'generating', st_done: 'done', st_failed: 'failed', st_skipped: 'skipped',
      scanner: 'SCANNER', dlLog: '⬇ Download log', copyLog: 'Copy log', clear: 'Clear',
      setName: 'Set name', sure: 'Sure?', countNone: '{p} prompt(s) = {j} generation(s)',
      dupNames: 'Two jobs would save to the same file. Add {tag} or {i} to the name pattern.',
      spTag: 'Sponsored · uShip', spText: 'Shipping something big? Compare quotes on uShip', spHide: 'Hide', spShow: 'Show the sponsored link',
    },
    es: {
      tagline: 'Prompts por lotes sobre imágenes. Con tus nombres.',
      source: 'ORIGEN', modeFolder: 'Carpeta de imágenes', modeImage: 'Una imagen', modeNone: 'Sin imagen (texto a imagen)',
      pickIn: 'Imágenes de origen…', pickImg: 'Elegir una imagen…', pickOut: 'Guardar resultados en…',
      noFolder: 'ninguna carpeta elegida', noImage: 'ninguna imagen elegida',
      outHint: '¿Sin carpeta de salida? Los resultados van a Descargas/Bemor.Flow.',
      prompts: 'PROMPTS', presetPick: 'Conjuntos de prompts…', builtIn: 'Incluidos', mine: 'Mis conjuntos',
      load: 'Cargar', saveSet: 'Guardar conjunto', del: 'Borrar', export: 'Exportar', import: 'Importar',
      promptHint: 'Un prompt por línea. Empieza una línea con una palabra y dos puntos (enojado: …) para etiquetarla; la etiqueta va en el nombre del archivo. Las líneas que empiezan con # se omiten.',
      count: '{p} prompt(s) × {s} imagen(es) = {j} generación(es)',
      likeness: 'Mantener el parecido: añadir esto antes de cada prompt cuando hay una imagen',
      nameFirst: 'Empezar cada prompt con su nombre de archivo (Flow nombra la imagen con él)',
      naming: 'NOMBRES', image1: 'Imagen 1', image2: 'Imagen 2', blankSkip: '(vacío = omitir)',
      serial: 'Numerar los archivos (01_, 02_ …)',
      tokens: 'Marcadores: {base} nombre de origen · {tag} etiqueta · {i} número de trabajo · {n} número de prompt · {date} AAAAMMDD · / crea una subcarpeta. La extensión se añade sola.',
      run: 'A TODO GAS', only: 'Solo nombres o etiquetas con: gato, feliz (vacío = todos)',
      limit: 'Trabajos en esta tanda', coolMin: 'Pausa mín. (s)', coolMax: 'Pausa máx. (s)', giveUp: 'Rendirse tras (s)', retries: 'Reintentos',
      skip: 'Omitir trabajos cuyo resultado ya existe', sheet: 'Crear una hoja de contactos por origen (2+ prompts)',
      start: 'ARRANCAR', stop: 'DETENER',
      queue: 'COLA', queueEmpty: 'Nada en cola todavía.', retryFailed: 'Reintentar fallidos', redo: 'Rehacer',
      st_pending: 'pendiente', st_generating: 'generando', st_done: 'listo', st_failed: 'falló', st_skipped: 'omitido',
      scanner: 'ESCÁNER', dlLog: '⬇ Descargar registro', copyLog: 'Copiar registro', clear: 'Limpiar',
      setName: 'Nombre del conjunto', sure: '¿Seguro?', countNone: '{p} prompt(s) = {j} generación(es)',
      dupNames: 'Dos trabajos guardarían el mismo archivo. Añade {tag} o {i} al patrón de nombre.',
      spTag: 'Patrocinado · uShip', spText: '¿Envías algo grande? Compara cotizaciones en uShip', spHide: 'Ocultar', spShow: 'Mostrar el enlace patrocinado',
    },
    vi: {
      tagline: 'Chạy prompt hàng loạt trên ảnh. Đặt tên theo ý bạn.',
      source: 'NGUỒN', modeFolder: 'Thư mục ảnh', modeImage: 'Một ảnh', modeNone: 'Không có ảnh (văn bản thành ảnh)',
      pickIn: 'Ảnh nguồn…', pickImg: 'Chọn một ảnh…', pickOut: 'Lưu kết quả vào…',
      noFolder: 'chưa chọn thư mục', noImage: 'chưa chọn ảnh',
      outHint: 'Không có thư mục lưu? Kết quả sẽ vào Downloads/Bemor.Flow.',
      prompts: 'PROMPT', presetPick: 'Bộ prompt…', builtIn: 'Có sẵn', mine: 'Bộ của tôi',
      load: 'Tải', saveSet: 'Lưu thành bộ', del: 'Xóa', export: 'Xuất', import: 'Nhập',
      promptHint: 'Mỗi dòng một prompt. Bắt đầu dòng bằng một từ và dấu hai chấm (gian: …) để gắn nhãn; nhãn sẽ có trong tên tệp. Dòng bắt đầu bằng # sẽ bị bỏ qua.',
      count: '{p} prompt × {s} ảnh = {j} lượt tạo',
      likeness: 'Giữ nguyên nhân vật: thêm đoạn này trước mỗi prompt khi có ảnh',
      nameFirst: 'Bắt đầu mỗi prompt bằng tên tệp của nó (Flow đặt tên ảnh theo đó)',
      naming: 'ĐẶT TÊN', image1: 'Ảnh 1', image2: 'Ảnh 2', blankSkip: '(để trống = bỏ qua)',
      serial: 'Đánh số tệp (01_, 02_ …)',
      tokens: 'Mã: {base} tên nguồn · {tag} nhãn prompt · {i} số thứ tự công việc · {n} số prompt · {date} YYYYMMDD · / tạo thư mục con. Phần mở rộng được thêm tự động.',
      run: 'TĂNG TỐC', only: 'Chỉ tên hoặc nhãn chứa: meo, vui (trống = tất cả)',
      limit: 'Số việc lần này', coolMin: 'Nghỉ tối thiểu (s)', coolMax: 'Nghỉ tối đa (s)', giveUp: 'Bỏ cuộc sau (s)', retries: 'Thử lại',
      skip: 'Bỏ qua việc đã có kết quả', sheet: 'Tạo bảng tổng hợp cho mỗi nguồn (từ 2 prompt)',
      start: 'XUẤT PHÁT', stop: 'DỪNG LẠI',
      queue: 'HÀNG ĐỢI', queueEmpty: 'Chưa có gì trong hàng đợi.', retryFailed: 'Thử lại mục lỗi', redo: 'Làm lại',
      st_pending: 'đang chờ', st_generating: 'đang tạo', st_done: 'xong', st_failed: 'lỗi', st_skipped: 'bỏ qua',
      scanner: 'NHẬT KÝ', dlLog: '⬇ Tải nhật ký', copyLog: 'Sao chép nhật ký', clear: 'Xóa',
      setName: 'Tên bộ', sure: 'Chắc chưa?', countNone: '{p} prompt = {j} lượt tạo',
      dupNames: 'Hai việc sẽ lưu cùng một tệp. Thêm {tag} hoặc {i} vào mẫu tên.',
      spTag: 'Tài trợ · uShip', spText: 'Cần gửi hàng cồng kềnh? So sánh báo giá trên uShip', spHide: 'Ẩn', spShow: 'Hiện liên kết tài trợ',
    },
    zh: {
      tagline: '批量对图片运行提示词，按你的方式命名。',
      source: '来源', modeFolder: '图片文件夹', modeImage: '单张图片', modeNone: '无图片（文生图）',
      pickIn: '选择源图片…', pickImg: '选择一张图片…', pickOut: '结果保存到…',
      noFolder: '未选择文件夹', noImage: '未选择图片',
      outHint: '没有输出文件夹？结果会保存到 下载/Bemor.Flow。',
      prompts: '提示词', presetPick: '提示词集…', builtIn: '内置', mine: '我的提示词集',
      load: '载入', saveSet: '另存为提示词集', del: '删除', export: '导出', import: '导入',
      promptHint: '每行一个提示词。行首写一个词加冒号（angry: …）作为标签，标签会写进文件名。以 # 开头的行会被跳过。',
      count: '{p} 个提示词 × {s} 张图片 = {j} 次生成',
      likeness: '保持角色一致：有图片时在每个提示词前加上这段话',
      nameFirst: '每个提示词以其文件名开头（Flow 用它为图片命名）',
      naming: '命名', image1: '图片 1', image2: '图片 2', blankSkip: '（留空 = 跳过）',
      serial: '为文件编号（01_、02_ …）',
      tokens: '标记：{base} 源文件名 · {tag} 提示词标签 · {i} 任务序号 · {n} 提示词序号 · {date} 年月日 · / 创建子文件夹。扩展名会自动添加。',
      run: '开跑', only: '只处理名称或标签包含：cat, happy（留空 = 全部）',
      limit: '本次任务数', coolMin: '最短间隔（秒）', coolMax: '最长间隔（秒）', giveUp: '超时（秒）', retries: '重试次数',
      skip: '跳过已有结果的任务', sheet: '为每个来源生成拼图总览（2 个以上提示词时）',
      start: '出发', stop: '停车',
      queue: '队列', queueEmpty: '队列为空。', retryFailed: '重试失败项', redo: '重做',
      st_pending: '等待中', st_generating: '生成中', st_done: '完成', st_failed: '失败', st_skipped: '已跳过',
      scanner: '日志', dlLog: '⬇ 下载日志', copyLog: '复制日志', clear: '清空',
      setName: '提示词集名称', sure: '确定？', countNone: '{p} 个提示词 = {j} 次生成',
      dupNames: '有两个任务会保存到同一个文件。请在命名模式中加入 {tag} 或 {i}。',
      spTag: '赞助 · uShip', spText: '要运送大件物品？在 uShip 上比较报价', spHide: '隐藏', spShow: '显示赞助链接',
    },
    ko: {
      tagline: '이미지에 프롬프트를 일괄 실행하고 원하는 이름으로 저장합니다.',
      source: '소스', modeFolder: '이미지 폴더', modeImage: '이미지 한 장', modeNone: '이미지 없음 (텍스트로 이미지)',
      pickIn: '소스 이미지…', pickImg: '이미지 선택…', pickOut: '결과 저장 위치…',
      noFolder: '선택한 폴더 없음', noImage: '선택한 이미지 없음',
      outHint: '출력 폴더가 없으면 결과는 다운로드/Bemor.Flow에 저장됩니다.',
      prompts: '프롬프트', presetPick: '프롬프트 세트…', builtIn: '기본 제공', mine: '내 세트',
      load: '불러오기', saveSet: '세트로 저장', del: '삭제', export: '내보내기', import: '가져오기',
      promptHint: '한 줄에 프롬프트 하나. 줄 앞에 단어와 콜론(angry: …)을 쓰면 태그가 되고 파일 이름에 들어갑니다. #로 시작하는 줄은 건너뜁니다.',
      count: '프롬프트 {p}개 × 이미지 {s}장 = 생성 {j}회',
      likeness: '캐릭터 유지: 이미지가 있을 때 모든 프롬프트 앞에 이 문장을 추가',
      nameFirst: '각 프롬프트를 파일 이름으로 시작 (Flow가 이 이름으로 이미지를 저장)',
      naming: '이름 규칙', image1: '이미지 1', image2: '이미지 2', blankSkip: '(비우면 건너뜀)',
      serial: '파일에 번호 붙이기 (01_, 02_ …)',
      tokens: '토큰: {base} 소스 이름 · {tag} 프롬프트 태그 · {i} 작업 번호 · {n} 프롬프트 번호 · {date} YYYYMMDD · / 하위 폴더 생성. 확장자는 자동으로 붙습니다.',
      run: '출발', only: '이름이나 태그에 포함: cat, happy (비우면 전체)',
      limit: '이번 작업 수', coolMin: '최소 대기 (초)', coolMax: '최대 대기 (초)', giveUp: '시간 초과 (초)', retries: '재시도',
      skip: '결과가 이미 있는 작업 건너뛰기', sheet: '소스마다 모아보기 시트 만들기 (프롬프트 2개 이상)',
      start: '달려', stop: '멈춰',
      queue: '대기열', queueEmpty: '대기열이 비어 있습니다.', retryFailed: '실패 항목 재시도', redo: '다시',
      st_pending: '대기', st_generating: '생성 중', st_done: '완료', st_failed: '실패', st_skipped: '건너뜀',
      scanner: '로그', dlLog: '⬇ 로그 다운로드', copyLog: '로그 복사', clear: '지우기',
      setName: '세트 이름', sure: '정말요?', countNone: '프롬프트 {p}개 = 생성 {j}회',
      dupNames: '두 작업이 같은 파일에 저장됩니다. 이름 규칙에 {tag} 또는 {i}를 추가하세요.',
      spTag: '스폰서 · uShip', spText: '큰 물건을 보내시나요? uShip에서 견적을 비교하세요', spHide: '숨기기', spShow: '스폰서 링크 표시',
    },
    ja: {
      tagline: '画像にプロンプトを一括実行。名前は思いどおりに。',
      source: 'ソース', modeFolder: '画像フォルダ', modeImage: '画像1枚', modeNone: '画像なし（テキストから画像）',
      pickIn: 'ソース画像…', pickImg: '画像を選択…', pickOut: '保存先…',
      noFolder: 'フォルダ未選択', noImage: '画像未選択',
      outHint: '保存先がない場合、結果はダウンロード/Bemor.Flow に保存されます。',
      prompts: 'プロンプト', presetPick: 'プロンプトセット…', builtIn: '組み込み', mine: 'マイセット',
      load: '読み込む', saveSet: 'セットとして保存', del: '削除', export: '書き出し', import: '読み込み',
      promptHint: '1行に1プロンプト。行頭に単語とコロン（angry: …）を書くとタグになり、ファイル名に入ります。# で始まる行は無視されます。',
      count: 'プロンプト {p} 件 × 画像 {s} 枚 = 生成 {j} 回',
      likeness: 'キャラクターを維持：画像があるとき各プロンプトの前にこの文を追加',
      nameFirst: '各プロンプトをファイル名で始める（Flow はこれで画像に名前を付けます）',
      naming: '命名', image1: '画像 1', image2: '画像 2', blankSkip: '（空欄 = 保存しない）',
      serial: 'ファイルに番号を付ける（01_、02_ …）',
      tokens: 'トークン：{base} 元のファイル名 · {tag} プロンプトのタグ · {i} ジョブ番号 · {n} プロンプト番号 · {date} YYYYMMDD · / でサブフォルダ。拡張子は自動で付きます。',
      run: 'スタート', only: '名前かタグに含む：cat, happy（空欄 = すべて）',
      limit: '今回のジョブ数', coolMin: '最小待機（秒）', coolMax: '最大待機（秒）', giveUp: 'タイムアウト（秒）', retries: '再試行',
      skip: '結果がすでにあるジョブを飛ばす', sheet: 'ソースごとに一覧シートを作る（プロンプト2件以上）',
      start: '発進', stop: '停止',
      queue: 'キュー', queueEmpty: 'キューは空です。', retryFailed: '失敗分を再試行', redo: 'やり直す',
      st_pending: '待機中', st_generating: '生成中', st_done: '完了', st_failed: '失敗', st_skipped: 'スキップ',
      scanner: 'ログ', dlLog: '⬇ ログを保存', copyLog: 'ログをコピー', clear: 'クリア',
      setName: 'セット名', sure: '本当に？', countNone: 'プロンプト {p} 件 = 生成 {j} 回',
      dupNames: '2つのジョブが同じファイルに保存されます。命名パターンに {tag} か {i} を加えてください。',
      spTag: 'スポンサー · uShip', spText: '大きな荷物を送りますか？uShip で見積もりを比較', spHide: '非表示', spShow: 'スポンサーリンクを表示',
    },
  };
  const LANGS = { en: 'English', es: 'Español', vi: 'Tiếng Việt', zh: '中文', ko: '한국어', ja: '日本語' };

  let lang = 'en';
  function pickLang(pref) {
    const p = String(pref || '').toLowerCase().slice(0, 2);
    return STRINGS[p] ? p : 'en';
  }
  function setLang(l) { lang = pickLang(l); return lang; }
  function t(key, vars) {
    let s = (STRINGS[lang] && STRINGS[lang][key]) || STRINGS.en[key] || key;
    if (vars) for (const k of Object.keys(vars)) s = s.split('{' + k + '}').join(String(vars[k]));
    return s;
  }
  // Fill every [data-i18n] element's text and every [data-i18n-ph] element's placeholder.
  function apply(doc) {
    doc.documentElement.lang = lang;
    doc.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    doc.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  }

  const api = { STRINGS, LANGS, pickLang, setLang, t, apply, get lang() { return lang; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BFi18n = api;
})(typeof self !== 'undefined' ? self : this);

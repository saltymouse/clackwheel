// UI text per language. Functions take the values they interpolate.
export const STRINGS = {
  en: {
    title: "Clackwheel", present: "⛶ Present", presentTip: "Fullscreen, editor hidden (F)", showEditor: "Show editor (H)", closeEditor: "Close editor",
    add: "+ Add item", count: (n) => `${n} on the wheel`, countBad: (min, max, n) => `Need ${min}–${max} items (have ${n})`,
    theme: "Theme", removeWinner: "Remove the winner after each spin", fling: "Drag the wheel to fling it",
    themeColors: "Theme colors", copyLink: "Copy link", copyTip: "The address bar always holds this wheel; this copies it",
    copied: "Copied!", copyFailed: "Copy from address bar", reset: "Reset",
    resetConfirm: "Reset the wheel to the default items and settings?",
    hintSpin: "spin", hintStrength: "light/medium/strong", hintHide: "hide panel", hintPresent: "present",
    light: "LIGHT", spin: "SPIN", strong: "STRONG", caption: "THE WHEEL HAS SPOKEN",
    color: "Wedge color", item: (i) => `Item ${i}`, remove: "Remove item",
    finish: (f) => `Finish: ${f} (click to change)`, finishes: { solid: "solid", holo: "holographic", sparkle: "sparkle" },
    themes: { neon: "Neon Night", club: "Gentleman's Club", studio: "Studio Light", candy: "Candy Pop" },
    items: ["Pizza", "Tacos", "Sushi", "Burgers", "Ramen", "Curry", "Dumplings", "Pad Thai"],
  },
  ja: {
    title: "Clackwheel", present: "⛶ 全画面", presentTip: "エディタを隠して全画面表示 (F)", showEditor: "エディタを表示 (H)", closeEditor: "エディタを閉じる",
    add: "+ 項目を追加", count: (n) => `${n}項目`, countBad: (min, max, n) => `${min}〜${max}項目が必要です（現在${n}）`,
    theme: "テーマ", removeWinner: "当選した項目を毎回削除する", fling: "ドラッグしてルーレットを回す",
    themeColors: "テーマの色に戻す", copyLink: "リンクをコピー", copyTip: "アドレスバーのURLにこのルーレットが保存されています",
    copied: "コピーしました", copyFailed: "アドレスバーからコピーしてください", reset: "リセット",
    resetConfirm: "項目と設定を初期状態に戻しますか？",
    hintSpin: "回す", hintStrength: "弱/中/強", hintHide: "パネルを隠す", hintPresent: "全画面",
    light: "弱", spin: "スピン", strong: "強", caption: "結果発表",
    color: "色", item: (i) => `項目${i}`, remove: "削除",
    finish: (f) => `仕上げ：${f}（クリックで変更）`, finishes: { solid: "単色", holo: "ホログラム", sparkle: "ラメ" },
    themes: { neon: "ネオンナイト", club: "紳士の社交クラブ", studio: "スタジオライト", candy: "キャンディポップ" },
    items: ["ピザ", "タコス", "寿司", "ハンバーガー", "ラーメン", "カレー", "餃子", "パッタイ"],
  },
};

export const detectLang = () => (navigator.language?.toLowerCase().startsWith("ja") ? "ja" : "en");

// Fills every data-i18n / data-i18n-title element under `root`.
export function translatePage(t, root = document) {
  root.querySelectorAll("[data-i18n]").forEach((el) => (el.textContent = t[el.dataset.i18n]));
  root.querySelectorAll("[data-i18n-title]").forEach((el) => {
    el.title = t[el.dataset.i18nTitle];
    if (!el.dataset.i18n) el.setAttribute("aria-label", el.title);
  });
}

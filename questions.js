// 初期データ（公開時に最初から入っている問題）
// 編集画面の「questions.js を書き出し」で作ったファイルでこのファイルを置き換えることもできます。
//
// title        : 問題文
// correct      : 正解リスト（この中から correctCount 個がランダムに出題）
// dobon        : ドボンリスト（この中から dobonCount 個がランダムに出題）
// 選択肢数 = correctCount + dobonCount
window.DEFAULT_QUESTIONS = [
  {
    "title": "第77回NHK紅白歌合戦の出場歌手をすべて選べ",
    "correct": [
      "ILLIT", "Ado", "石川さゆり", "AKB48", "高田みづえ", "ちゃんみな", "乃木坂46", "水森かおり",
      "YOASOBI", "Mrs. GREEN APPLE",
      "M!LK", "Ayumu Imazu", "Aぇ! group", "マカロニえんぴつ", "福山雅治", "T.M.Revolution", "TMNETWORK"
    ],
    "dobon": ["timelesz", "松任谷由実", "King Gnu"],
    "correctCount": 17,
    "dobonCount": 3
  },
  {
    "title": "JOYSOUND 2026年カラオケ年間ランキング（総合）TOP10に入った曲をすべて選べ",
    "correct": [
      "好きすぎて滅！", "伯方の塩", "怪獣の花唄", "IRIS OUT", "残酷な天使のテーゼ",
      "マリーゴールド", "サウダージ", "水平線", "ダーリン", "さよならエレジー"
    ],
    "dobon": ["小さな恋のうた", "ライラック"],
    "correctCount": 10,
    "dobonCount": 2
  }
];

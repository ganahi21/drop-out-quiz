// 初期データ（公開時に最初から入っている問題）
// 編集画面の「questions.js を書き出し」で作ったファイルでこのファイルを置き換えることもできます。
//
// title        : 問題文
// correct      : 正解リスト（この中から correctCount 個がランダムに出題）
// dobon        : ドボンリスト（この中から dobonCount 個がランダムに出題）
// 選択肢数 = correctCount + dobonCount
window.DEFAULT_QUESTIONS = [
  {
    "title": "太陽系の惑星をすべて選べ",
    "correct": ["水星", "金星", "地球", "火星", "木星", "土星", "天王星", "海王星"],
    "dobon": ["冥王星", "月", "太陽"],
    "correctCount": 8,
    "dobonCount": 1
  },
  {
    "title": "素数をすべて選べ",
    "correct": ["2", "3", "5", "7", "11", "13", "17", "19", "23", "29", "31", "37", "41", "43", "47"],
    "dobon": ["1", "9", "15", "21", "27", "33", "39", "49", "51", "57", "91"],
    "correctCount": 10,
    "dobonCount": 2
  },
  {
    "title": "東京23区にある区をすべて選べ",
    "correct": ["千代田区", "中央区", "港区", "新宿区", "文京区", "台東区", "墨田区", "江東区", "品川区", "目黒区", "大田区", "世田谷区", "渋谷区", "中野区", "杉並区", "豊島区", "北区", "荒川区", "板橋区", "練馬区", "足立区", "葛飾区", "江戸川区"],
    "dobon": ["港北区", "中原区", "浦和区", "青葉区"],
    "correctCount": 12,
    "dobonCount": 3
  },
  {
    "title": "第77回NHK紅白歌合戦の出場歌手をすべて選べ",
    "correct": [
      "ILLIT", "Ado", "杏里", "＝LOVE", "石川さゆり", "AKB48", "きゃりーぱみゅぱみゅ", "CUTIE STREET", "坂本冬美", "高田みづえ",
      "ちゃんみな", "天童よしみ", "乃木坂46", "HANA", "FRUITS ZIPPER", "MISIA", "水森かおり", "森山良子", "YOASOBI", "渡辺美里",
      "Ayumu Imazu", "Aぇ! group", "EBiDAN", "&TEAM", "King & Prince", "サカナクション", "純烈", "鈴木雅之", "SixTONES", "TM NETWORK",
      "T.M.Revolution", "新浜レオン", "Vaundy", "BE:FIRST", "福山雅治", "マカロニえんぴつ", "Mrs. GREEN APPLE", "M!LK", "モナキ", "ゆず",
      "L'Arc-en-Ciel", "稲葉浩志"
    ],
    "dobon": [],
    "correctCount": 10,
    "dobonCount": 1
  }
];

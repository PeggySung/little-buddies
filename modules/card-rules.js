// 預設 9 張卡的回饋規則（由沖繩版 2026/11/09 的卡片資料自動轉換，格式見〈信用卡功能規劃.md〉第六節）
// 規則大多在 2026/12/31 到期；之後在「我的信用卡」用查詢 prompt 請 AI 查新的規則，匯入後會存在資料庫，取代這裡的內容
export const PRESET_RULES = {
 "sinopac-cash-jcb": {
  "conditions": [
   {
    "id": "ebill_autopay",
    "text": "已設定電子或行動帳單，並用永豐／京城帳戶自動扣繳卡費"
   }
  ],
  "rules": [
   {
    "id": "base_foreign",
    "name": "國外一般消費",
    "kind": "base",
    "rate": 2,
    "countries": [
     "*"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "period": {
     "start": "2026-07-01",
     "end": "2027-03-31"
    }
   },
   {
    "id": "jp_select",
    "name": "特選通路：日本日幣消費加碼",
    "kind": "bonus",
    "rate": 3,
    "countries": [
     "JP"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "requires": [
     "ebill_autopay"
    ],
    "cap": {
     "type": "reward",
     "amount": 300,
     "cycle": "statement",
     "shareKey": "sinopac_select"
    },
    "period": {
     "start": "2026-07-01",
     "end": "2027-03-31"
    },
    "note": "交易地為日本且以日幣交易。300 元上限與網購、百貨、全支付等特選通路共用。"
   },
   {
    "id": "jkt_5",
    "name": "日韓泰實體消費滿額加碼",
    "kind": "bonus",
    "rate": 5,
    "countries": [
     "JP"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "physicalOnly": true,
    "cap": {
     "type": "reward",
     "amount": 1000,
     "cycle": "quarter"
    },
    "threshold": {
     "amount": 20000,
     "cycle": "quarter",
     "countries": [
      "JP"
     ],
     "physicalOnly": true
    },
    "registration": {
     "url": "https://bank.sinopac.com/sinopacbt/personal/credit-card/introduction/bankcard/cashcardJCB.html",
     "note": "第四季名額已於 2026/10/2 17:49 登錄額滿。10/2 有登錄成功的人才勾「我已登錄」；沒登錄到的這次旅行拿不到 5%。下一季 2027/3/25 10:00 開放登錄",
     "full": true
    },
    "period": {
     "start": "2026-07-01",
     "end": "2027-03-31"
    },
    "note": "每季日本／韓國／泰國實體消費（非台幣交易）累積滿 NT$20,000，該季符合條件的消費都給 5%，每季上限 1,000 元。"
   },
   {
    "id": "base_tw",
    "name": "國內一般消費",
    "kind": "base",
    "rate": 1,
    "countries": [
     "TW"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    },
    "note": "保險費若以刷卡繳納是否算一般消費，以永豐公告為準；網購、百貨、全支付等特選通路加碼未列入。"
   }
  ],
  "sources": [
   {
    "title": "袋鼠金融｜永豐現金回饋JCB卡",
    "url": "https://roo.cash/creditcard/info/sinopac-cash",
    "checked": "2026-11-02"
   },
   {
    "title": "永豐銀行官網｜現金回饋JCB卡",
    "url": "https://bank.sinopac.com/sinopacbt/personal/credit-card/introduction/bankcard/cashcardJCB.html",
    "checked": "2026-11-09"
   },
   {
    "title": "永豐銀行｜新申辦現金回饋JCB卡活動頁（日韓泰滿額加碼）",
    "url": "https://bank.sinopac.com/sinopacBT/webevents/2010_JCARD/index.html",
    "checked": "2026-11-09"
   }
  ],
  "checkedAt": "2026-11-09"
 },
 "sinopac-dawho": {
  "conditions": [
   {
    "id": "dawho_level",
    "text": "旅行當月為「大戶」等級（前一個月已達標；2026 下半年門檻為平均資產 30 萬，或每月換匯 5,000 元等任務）"
   },
   {
    "id": "dawho_tasks",
    "text": "已設定大戶數位帳戶自動扣繳卡費，並使用電子帳單（取消實體帳單）"
   }
  ],
  "rules": [
   {
    "id": "base_foreign",
    "name": "國外一般消費（外幣＋海外）",
    "kind": "base",
    "rate": 2,
    "countries": [
     "*"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    },
    "note": "需海外商店且以外幣請款，選台幣結帳不算國外消費。"
   },
   {
    "id": "dawho_bonus",
    "name": "大戶等級全通路加碼",
    "kind": "bonus",
    "rate": 2.5,
    "countries": [
     "*"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "requires": [
     "dawho_level",
     "dawho_tasks"
    ],
    "cap": {
     "type": "reward",
     "amount": 400,
     "cycle": "statement",
     "shareKey": "dawho_bonus"
    },
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    },
    "note": "每期帳單回饋上限 400 元（約刷 NT$16,000），國內外共用。大戶 Plus 等級為加碼 4%、上限 1,000 元。"
   },
   {
    "id": "base_tw",
    "name": "國內一般消費",
    "kind": "base",
    "rate": 1,
    "countries": [
     "TW"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    }
   },
   {
    "id": "dawho_bonus_tw",
    "name": "大戶等級全通路加碼（國內）",
    "kind": "bonus",
    "rate": 2.5,
    "countries": [
     "TW"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "requires": [
     "dawho_level",
     "dawho_tasks"
    ],
    "cap": {
     "type": "reward",
     "amount": 400,
     "cycle": "statement",
     "shareKey": "dawho_bonus"
    },
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    },
    "note": "與國外的大戶加碼共用每期 400 元上限。不含保費。"
   }
  ],
  "sources": [
   {
    "title": "這就是人生｜永豐大戶卡 2026 下半年",
    "url": "https://www.beurlife.com/2019/06/sinopac-bank-high-rebate-dawho-card.html",
    "checked": "2026-11-02"
   },
   {
    "title": "永豐銀行官網｜大戶卡",
    "url": "https://bank.sinopac.com/sinopacBT/personal/credit-card/introduction/bankcard/DAWHO.html",
    "checked": "2026-10-14"
   }
  ],
  "checkedAt": "2026-11-09"
 },
 "esun-kumamon": {
  "conditions": [],
  "rules": [
   {
    "id": "jp_base",
    "name": "日本一般消費",
    "kind": "base",
    "rate": 2.5,
    "countries": [
     "JP"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "card",
     "applepay",
     "online"
    ],
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    },
    "note": "需日本地區請款。用 Agoda、Booking、Trip.com 訂日本飯店，若請款商店不在日本則不算。"
   },
   {
    "id": "jp_designated",
    "name": "指定日本商店加碼",
    "kind": "bonus",
    "rate": 6,
    "countries": [
     "JP"
    ],
    "stores": [
     "唐吉",
     "驚安",
     "ドン・キホーテ",
     "Don Quijote",
     "donki",
     "松本清",
     "マツキヨ",
     "Matsumoto",
     "大國",
     "大国",
     "Daikoku",
     "BIC",
     "ビック",
     "Yodobashi",
     "ヨドバシ",
     "BicCamera",
     "Bic Camera",
     "ビックカメラ",
     "Kojima",
     "コジマ",
     "山田電機",
     "ヤマダ",
     "Yamada",
     "LABI",
     "EDION",
     "エディオン",
     "家電",
     "UNIQLO",
     "ユニクロ",
     "GU",
     "無印",
     "MUJI",
     "一蘭",
     "壽司郎",
     "スシロー",
     "藏壽司",
     "くら寿司",
     "松屋",
     "SUKIYA",
     "すき家",
     "牛角",
     "鳥貴族",
     "敘敘苑",
     "勝烈亭",
     "力丸",
     "六歌仙",
     "DOUTOR",
     "Shake Shack",
     "今半",
     "Fuglen",
     "TOYOTA Rent",
     "トヨタレンタ",
     "Times Car",
     "タイムズカー",
     "NIPPON RENT",
     "ニッポンレンタ",
     "OTS",
     "ORIX",
     "オリックス",
     "Budget",
     "バジェット",
     "東橫",
     "東横",
     "Toyoko",
     "星野",
     "星のや",
     "Prince",
     "プリンス",
     "Suica",
     "PASMO",
     "ICOCA",
     "儲值",
     "西瓜卡"
    ],
    "methods": [
     "card",
     "applepay",
     "online"
    ],
    "cap": {
     "type": "reward",
     "amount": 500,
     "cycle": "statement",
     "shareKey": "kumamon_6"
    },
    "registration": {
     "url": "https://esun.co/Hppc9",
     "note": "活動期間登錄一次即可；2025 年登錄過的人，2026 年要重新登錄"
    },
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    },
    "note": "依帳單上的商店名稱判定。指定店若開在百貨、車站、美食街、飯店內，帳單名稱看不出店名就不算。另含 JR、日本航空、樂天旅遊（日文版網頁）、MITSUI／LaLaport、Montbell、Alpen。"
   },
   {
    "id": "paypay_esun",
    "name": "玉山Wallet 綁定付 PayPay",
    "kind": "base",
    "rate": 3.5,
    "countries": [
     "JP"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "wallet:paypay-esun"
    ],
    "physicalOnly": true,
    "feeWaived": true,
    "cap": {
     "type": "reward",
     "amount": 100,
     "cycle": "quarter",
     "shareKey": "esun_paypay"
    },
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    },
    "note": "以台幣扣款、免 1.5% 手續費。這種付法不享 2.5% 與 6%。超過上限後的回饋未公告，系統先以 0% 計算。"
   },
   {
    "id": "base_tw",
    "name": "國內一般消費",
    "kind": "base",
    "rate": 0.5,
    "countries": [
     "TW"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "card",
     "applepay",
     "online"
    ],
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    }
   }
  ],
  "sources": [
   {
    "title": "玉山銀行｜熊本熊卡 遊日本 卡片付",
    "url": "https://event.esunbank.com.tw/credit/kumamon-card/japan-discount.html",
    "checked": "2026-11-09"
   },
   {
    "title": "袋鼠金融｜玉山熊本熊卡全指南",
    "url": "https://roo.cash/blog/esun-kumamon-card-introduction/",
    "checked": "2026-11-02"
   }
  ],
  "checkedAt": "2026-11-09"
 },
 "esun-ubear": {
  "conditions": [
   {
    "id": "ebill",
    "text": "已綁定帳單e化"
   },
   {
    "id": "autopay",
    "text": "已設定玉山臺幣帳戶自動扣繳卡費"
   },
   {
    "id": "new_customer",
    "text": "新戶：2026/9/1–11/30 首次申辦並核卡，且在核卡次月起 2 個月內"
   }
  ],
  "rules": [
   {
    "id": "base_ebill",
    "name": "國內外一般消費（帳單e化）",
    "kind": "base",
    "rate": 0.5,
    "countries": [
     "*"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "requires": [
     "ebill"
    ],
    "period": {
     "start": "2026-09-01",
     "end": "2027-02-28"
    }
   },
   {
    "id": "base_autopay",
    "name": "國內外一般消費（帳戶自扣）",
    "kind": "base",
    "rate": 0.5,
    "countries": [
     "*"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "requires": [
     "autopay"
    ],
    "period": {
     "start": "2026-09-01",
     "end": "2027-02-28"
    }
   },
   {
    "id": "base_ebill_tw",
    "name": "國內一般消費（帳單e化）",
    "kind": "base",
    "rate": 0.5,
    "countries": [
     "TW"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "requires": [
     "ebill"
    ],
    "period": {
     "start": "2026-09-01",
     "end": "2027-02-28"
    }
   },
   {
    "id": "base_autopay_tw",
    "name": "國內一般消費（帳戶自扣）",
    "kind": "base",
    "rate": 0.5,
    "countries": [
     "TW"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "requires": [
     "autopay"
    ],
    "period": {
     "start": "2026-09-01",
     "end": "2027-02-28"
    },
    "note": "保險費是否算一般消費、有沒有回饋，以玉山用卡須知為準。"
   },
   {
    "id": "online_bonus",
    "name": "網路消費加碼",
    "kind": "bonus",
    "rate": 2,
    "countries": [
     "ALL"
    ],
    "categories": [
     "online",
     "online"
    ],
    "stores": [
     "Klook",
     "KKday",
     "Agoda",
     "Booking",
     "Trip.com",
     "Hotels.com",
     "Expedia",
     "Airbnb",
     "愛彼迎",
     "樂桃",
     "Peach",
     "機票",
     "航空",
     "加購行李"
    ],
    "methods": [
     "online"
    ],
    "requires": [
     "ebill"
    ],
    "cap": {
     "type": "reward",
     "amount": 150,
     "cycle": "statement"
    },
    "period": {
     "start": "2026-09-01",
     "end": "2027-02-28"
    },
    "note": "含國內外線上消費與 LINE Pay、街口等行動支付。官方未列 Apple Pay 實體感應，系統不算入。 台灣線上消費（KKday 台幣結帳、高鐵線上訂票等）也算。保險費不列入本系統的加碼計算，是否有回饋以玉山用卡須知為準。 高鐵用網路或 App 訂票時，玉山算網路消費，但本系統的「台鐵／高鐵」通路沒有列入這 2%。"
   },
   {
    "id": "new_bonus",
    "name": "新戶不限通路加碼",
    "kind": "bonus",
    "rate": 10,
    "countries": [
     "*"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "requires": [
     "new_customer"
    ],
    "cap": {
     "type": "reward",
     "amount": 300,
     "cycle": "statement"
    },
    "period": {
     "start": "2026-09-01",
     "end": "2027-01-31"
    },
    "note": "自核卡次月起連續 2 個月，每期上限 300 元，合計最高 600 元。"
   },
   {
    "id": "new_bonus_tw",
    "name": "新戶不限通路加碼（國內）",
    "kind": "bonus",
    "rate": 10,
    "countries": [
     "TW"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "requires": [
     "new_customer"
    ],
    "cap": {
     "type": "reward",
     "amount": 300,
     "cycle": "statement",
     "shareKey": "new_bonus"
    },
    "period": {
     "start": "2026-09-01",
     "end": "2027-01-31"
    },
    "note": "與國外的新戶加碼共用每期 300 元、合計 600 元上限。"
   }
  ],
  "sources": [
   {
    "title": "袋鼠金融｜玉山 U Bear 信用卡",
    "url": "https://roo.cash/creditcard/info/esun-ubear",
    "checked": "2026-10-14"
   },
   {
    "title": "玉山銀行官網｜U Bear 卡",
    "url": "https://www.esunbank.com/zh-tw/personal/credit-card/intro/bank-card/u-bear",
    "checked": "2026-10-14"
   },
   {
    "title": "玉山銀行｜U Bear 卡活動頁",
    "url": "https://event.esunbank.com.tw/credit/ubear/index.html",
    "checked": "2026-11-02"
   }
  ],
  "checkedAt": "2026-11-09"
 },
 "ubot-jiho": {
  "conditions": [
   {
    "id": "prev_bill_30k",
    "text": "前一個月聯邦信用卡帳單應繳總額滿 NT$30,000"
   },
   {
    "id": "new_customer",
    "text": "新戶：2026/7/1–12/31 申辦核卡，且核卡前 6 個月內沒有聯邦信用卡"
   }
  ],
  "rules": [
   {
    "id": "jp_base",
    "name": "日幣一般消費",
    "kind": "base",
    "rate": 2.5,
    "countries": [
     "JP"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "card",
     "applepay",
     "googlepay",
     "online"
    ],
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    },
    "note": "帳單消費地金額及幣別需為日幣。"
   },
   {
    "id": "mobile_reg",
    "name": "日本行動支付登錄加碼",
    "kind": "bonus",
    "rate": 1.5,
    "countries": [
     "JP"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "applepay",
     "googlepay"
    ],
    "physicalOnly": true,
    "minTwd": 100,
    "cap": {
     "type": "reward",
     "amount": 600,
     "cycle": "month"
    },
    "registration": {
     "url": "https://card.ubot.com.tw/eCard/activity_login/register_activity.aspx",
     "note": "登錄一次即可，名額不限，但不能回溯登錄前的月份"
    },
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    },
    "note": "限日本實體商店感應，單筆換算台幣 100 元以上。不含網路、交通類，也不適用 QUICPay 交易。"
   },
   {
    "id": "mobile_30k",
    "name": "日本行動支付帳單滿額加碼",
    "kind": "bonus",
    "rate": 1,
    "countries": [
     "JP"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "applepay",
     "googlepay"
    ],
    "physicalOnly": true,
    "requires": [
     "prev_bill_30k"
    ],
    "minTwd": 100,
    "cap": {
     "type": "reward",
     "amount": 200,
     "cycle": "month"
    },
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    },
    "note": "不用登錄。不適用 QUICPay 交易。"
   },
   {
    "id": "hot_stores",
    "name": "日本熱門商店加碼",
    "kind": "bonus",
    "rate": 3,
    "countries": [
     "JP"
    ],
    "stores": [
     "7-11",
     "711",
     "セブン",
     "全家",
     "FamilyMart",
     "ファミマ",
     "LAWSON",
     "ローソン",
     "超商",
     "便利商店",
     "AEON",
     "永旺",
     "イオン",
     "Rycom",
     "來客夢",
     "唐吉",
     "驚安",
     "ドン・キホーテ",
     "Don Quijote",
     "donki",
     "BIC",
     "ビック",
     "Yodobashi",
     "ヨドバシ",
     "BicCamera",
     "Bic Camera",
     "ビックカメラ",
     "Kojima",
     "コジマ",
     "山田電機",
     "ヤマダ",
     "Yamada",
     "LABI",
     "EDION",
     "エディオン",
     "家電"
    ],
    "methods": [
     "card",
     "applepay",
     "googlepay"
    ],
    "physicalOnly": true,
    "cap": {
     "type": "reward",
     "amount": 600,
     "cycle": "campaign"
    },
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    },
    "note": "上限是 7/1–12/31 整段活動合計 600 元，出發前已刷過的要用手動調整扣掉。指定店另含三越、高島屋、東京迪士尼、大阪環球影城（沖繩沒有）。以帳單特店名稱判斷。"
   },
   {
    "id": "jp_15k",
    "name": "日本實體消費單月滿 1.5 萬加碼",
    "kind": "bonus",
    "rate": 3,
    "countries": [
     "JP"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "card",
     "applepay",
     "googlepay"
    ],
    "physicalOnly": true,
    "cap": {
     "type": "reward",
     "amount": 1000,
     "cycle": "month"
    },
    "threshold": {
     "amount": 15000,
     "cycle": "month",
     "countries": [
      "JP"
     ],
     "physicalOnly": true,
     "excessOnly": true
    },
    "registration": {
     "url": "https://activity.ubot.com.tw/aws_act/2026/20260607overseas/index.htm",
     "note": "須在消費當月登錄（一般登錄活動專區→「115XX指定卡別海外加碼」），每月限量回饋 1,350 名，依登錄且達標的先後順序認列，額滿提前關閉"
    },
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    },
    "note": "實體卡與 Apple Pay／Google Pay 等面對面感應交易都算，第三方支付（例如 PayPay）不算。每戶每月回饋上限 1,000 元（約刷到 NT$48,333 封頂）。"
   },
   {
    "id": "new_jp",
    "name": "新戶日本實體消費加碼",
    "kind": "bonus",
    "rate": 3,
    "countries": [
     "JP"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "card",
     "applepay",
     "googlepay"
    ],
    "physicalOnly": true,
    "requires": [
     "new_customer"
    ],
    "cap": {
     "type": "reward",
     "amount": 600,
     "cycle": "campaign"
    },
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    }
   },
   {
    "id": "ic_topup",
    "name": "日本交通卡儲值",
    "kind": "base",
    "rate": 1.5,
    "countries": [
     "JP"
    ],
    "stores": [
     "Suica",
     "PASMO",
     "ICOCA",
     "儲值",
     "西瓜卡"
    ],
    "methods": [
     "applepay",
     "card"
    ],
    "registration": {
     "url": "https://cardweb.ubot.com.tw/register_extra",
     "note": "11 月的儲值要在 11/15 10:00–11/30 之間登錄，每月限量 10,000 名"
    },
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    },
    "note": "儲值不算一般消費，不享 2.5%。"
   },
   {
    "id": "base_tw",
    "name": "國內一般消費",
    "kind": "base",
    "rate": 1.3,
    "countries": [
     "TW"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "card",
     "applepay",
     "googlepay",
     "online"
    ],
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    },
    "note": "國內消費 1.3% 無上限。"
   }
  ],
  "sources": [
   {
    "title": "聯邦銀行｜吉鶴卡 玩日本",
    "url": "https://activity.ubot.com.tw/2026JiHoCard/japan.htm",
    "checked": "2026-11-09"
   },
   {
    "title": "聯邦銀行｜吉鶴卡 日本旅遊祭",
    "url": "https://activity.ubot.com.tw/2026JiHoCard/index.htm",
    "checked": "2026-11-02"
   },
   {
    "title": "聯邦銀行｜115年下半年海外最高14%回饋",
    "url": "https://activity.ubot.com.tw/aws_act/2026/20260607overseas/index.htm",
    "checked": "2026-11-02"
   }
  ],
  "checkedAt": "2026-11-09"
 },
 "taishin-richart": {
  "conditions": [
   {
    "id": "level2",
    "text": "LEVEL 2：已設定台新帳戶自動扣繳卡費並已過一期帳單（或新卡核卡 60 天內）"
   },
   {
    "id": "fx_usd500",
    "text": "11 月換匯任務：已用 Richart APP 換匯一筆（不限金額），且 11 月底美元活存餘額 ≥ USD 500"
   },
   {
    "id": "plan_travel",
    "text": "目前切換到「玩旅刷」方案"
   },
   {
    "id": "plan_pay",
    "text": "目前切換到「Pay著刷」方案"
   }
  ],
  "rules": [
   {
    "id": "general",
    "name": "一般消費（非當前方案）",
    "kind": "base",
    "rate": 0.3,
    "countries": [
     "*"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "period": {
     "start": "2026-07-01",
     "end": "2027-03-31"
    }
   },
   {
    "id": "travel_l1",
    "name": "玩旅刷：海外消費（LEVEL 1）",
    "kind": "bonus",
    "rate": 1.0,
    "countries": [
     "ALL"
    ],
    "categories": [
     "online"
    ],
    "stores": [
     "唐吉",
     "驚安",
     "ドン・キホーテ",
     "Don Quijote",
     "donki",
     "松本清",
     "マツキヨ",
     "Matsumoto",
     "大國",
     "大国",
     "Daikoku",
     "藥妝",
     "藥局",
     "ドラッグ",
     "Sundrug",
     "鶴羽",
     "ツルハ",
     "Drug Eleven",
     "ドラッグイレブン",
     "札幌藥妝",
     "サツドラ",
     "Satudora",
     "Tsuruha",
     "ココカラ",
     "cocokara",
     "Welcia",
     "ウエルシア",
     "セガミ",
     "7-11",
     "711",
     "セブン",
     "全家",
     "FamilyMart",
     "ファミマ",
     "LAWSON",
     "ローソン",
     "超商",
     "便利商店",
     "AEON",
     "永旺",
     "イオン",
     "Rycom",
     "來客夢",
     "超市",
     "スーパー",
     "San-A",
     "サンエー",
     "MaxValu",
     "Max Valu",
     "マックスバリュ",
     "かねひで",
     "購物中心",
     "Outlet",
     "PARCO",
     "Ashibinaa",
     "あしびなー",
     "Main Place",
     "BIC",
     "ビック",
     "Yodobashi",
     "ヨドバシ",
     "BicCamera",
     "Bic Camera",
     "ビックカメラ",
     "Kojima",
     "コジマ",
     "山田電機",
     "ヤマダ",
     "Yamada",
     "LABI",
     "EDION",
     "エディオン",
     "家電",
     "UNIQLO",
     "ユニクロ",
     "GU",
     "無印",
     "MUJI",
     "伴手禮",
     "土產",
     "御菓子御殿",
     "わしたショップ",
     "わした",
     "一蘭",
     "壽司郎",
     "スシロー",
     "藏壽司",
     "くら寿司",
     "松屋",
     "SUKIYA",
     "すき家",
     "牛角",
     "鳥貴族",
     "敘敘苑",
     "勝烈亭",
     "力丸",
     "六歌仙",
     "DOUTOR",
     "Shake Shack",
     "今半",
     "Fuglen",
     "餐廳",
     "食堂",
     "拉麵",
     "燒肉",
     "居酒屋",
     "咖啡",
     "牛排",
     "沖繩麵",
     "TOYOTA Rent",
     "トヨタレンタ",
     "Times Car",
     "タイムズカー",
     "NIPPON RENT",
     "ニッポンレンタ",
     "OTS",
     "ORIX",
     "オリックス",
     "Budget",
     "バジェット",
     "租車",
     "レンタカー",
     "加油",
     "ガソリン",
     "ENEOS",
     "出光",
     "東橫",
     "東横",
     "Toyoko",
     "星野",
     "星のや",
     "Prince",
     "プリンス",
     "飯店",
     "酒店",
     "旅館",
     "ホテル",
     "Hotel",
     "水族館",
     "美ら海",
     "門票",
     "入場",
     "樂園",
     "Okinawa World",
     "Suica",
     "PASMO",
     "ICOCA",
     "儲值",
     "西瓜卡",
     "Klook",
     "KKday",
     "Agoda",
     "Booking",
     "Trip.com",
     "Hotels.com",
     "Expedia",
     "Airbnb",
     "愛彼迎",
     "樂桃",
     "Peach",
     "機票",
     "航空",
     "加購行李"
    ],
    "methods": [
     "*"
    ],
    "requires": [
     "plan_travel"
    ],
    "period": {
     "start": "2026-07-01",
     "end": "2027-03-31"
    },
    "note": "含實體與線上、Suica／PASMO／ICOCA、樂桃等航空、Klook／KKday／Agoda 等訂房平台。LEVEL 1 合計 1.3%。"
   },
   {
    "id": "travel_l2",
    "name": "玩旅刷：LEVEL 2 加碼",
    "kind": "bonus",
    "rate": 2.0,
    "countries": [
     "ALL"
    ],
    "categories": [
     "online"
    ],
    "stores": [
     "唐吉",
     "驚安",
     "ドン・キホーテ",
     "Don Quijote",
     "donki",
     "松本清",
     "マツキヨ",
     "Matsumoto",
     "大國",
     "大国",
     "Daikoku",
     "藥妝",
     "藥局",
     "ドラッグ",
     "Sundrug",
     "鶴羽",
     "ツルハ",
     "Drug Eleven",
     "ドラッグイレブン",
     "札幌藥妝",
     "サツドラ",
     "Satudora",
     "Tsuruha",
     "ココカラ",
     "cocokara",
     "Welcia",
     "ウエルシア",
     "セガミ",
     "7-11",
     "711",
     "セブン",
     "全家",
     "FamilyMart",
     "ファミマ",
     "LAWSON",
     "ローソン",
     "超商",
     "便利商店",
     "AEON",
     "永旺",
     "イオン",
     "Rycom",
     "來客夢",
     "超市",
     "スーパー",
     "San-A",
     "サンエー",
     "MaxValu",
     "Max Valu",
     "マックスバリュ",
     "かねひで",
     "購物中心",
     "Outlet",
     "PARCO",
     "Ashibinaa",
     "あしびなー",
     "Main Place",
     "BIC",
     "ビック",
     "Yodobashi",
     "ヨドバシ",
     "BicCamera",
     "Bic Camera",
     "ビックカメラ",
     "Kojima",
     "コジマ",
     "山田電機",
     "ヤマダ",
     "Yamada",
     "LABI",
     "EDION",
     "エディオン",
     "家電",
     "UNIQLO",
     "ユニクロ",
     "GU",
     "無印",
     "MUJI",
     "伴手禮",
     "土產",
     "御菓子御殿",
     "わしたショップ",
     "わした",
     "一蘭",
     "壽司郎",
     "スシロー",
     "藏壽司",
     "くら寿司",
     "松屋",
     "SUKIYA",
     "すき家",
     "牛角",
     "鳥貴族",
     "敘敘苑",
     "勝烈亭",
     "力丸",
     "六歌仙",
     "DOUTOR",
     "Shake Shack",
     "今半",
     "Fuglen",
     "餐廳",
     "食堂",
     "拉麵",
     "燒肉",
     "居酒屋",
     "咖啡",
     "牛排",
     "沖繩麵",
     "TOYOTA Rent",
     "トヨタレンタ",
     "Times Car",
     "タイムズカー",
     "NIPPON RENT",
     "ニッポンレンタ",
     "OTS",
     "ORIX",
     "オリックス",
     "Budget",
     "バジェット",
     "租車",
     "レンタカー",
     "加油",
     "ガソリン",
     "ENEOS",
     "出光",
     "東橫",
     "東横",
     "Toyoko",
     "星野",
     "星のや",
     "Prince",
     "プリンス",
     "飯店",
     "酒店",
     "旅館",
     "ホテル",
     "Hotel",
     "水族館",
     "美ら海",
     "門票",
     "入場",
     "樂園",
     "Okinawa World",
     "Suica",
     "PASMO",
     "ICOCA",
     "儲值",
     "西瓜卡",
     "Klook",
     "KKday",
     "Agoda",
     "Booking",
     "Trip.com",
     "Hotels.com",
     "Expedia",
     "Airbnb",
     "愛彼迎",
     "樂桃",
     "Peach",
     "機票",
     "航空",
     "加購行李"
    ],
    "methods": [
     "*"
    ],
    "requires": [
     "level2",
     "plan_travel"
    ],
    "period": {
     "start": "2026-07-01",
     "end": "2027-03-31"
    },
    "note": "LEVEL 2 合計 3.3%。每期加碼消費額度為永久額度加 NT$30 萬，實務上視為無上限。"
   },
   {
    "id": "fx_bonus_travel",
    "name": "玩旅刷：11 月換匯任務加碼",
    "kind": "bonus",
    "rate": 2.7,
    "countries": [
     "ALL"
    ],
    "categories": [
     "online"
    ],
    "stores": [
     "唐吉",
     "驚安",
     "ドン・キホーテ",
     "Don Quijote",
     "donki",
     "松本清",
     "マツキヨ",
     "Matsumoto",
     "大國",
     "大国",
     "Daikoku",
     "藥妝",
     "藥局",
     "ドラッグ",
     "Sundrug",
     "鶴羽",
     "ツルハ",
     "Drug Eleven",
     "ドラッグイレブン",
     "札幌藥妝",
     "サツドラ",
     "Satudora",
     "Tsuruha",
     "ココカラ",
     "cocokara",
     "Welcia",
     "ウエルシア",
     "セガミ",
     "7-11",
     "711",
     "セブン",
     "全家",
     "FamilyMart",
     "ファミマ",
     "LAWSON",
     "ローソン",
     "超商",
     "便利商店",
     "AEON",
     "永旺",
     "イオン",
     "Rycom",
     "來客夢",
     "超市",
     "スーパー",
     "San-A",
     "サンエー",
     "MaxValu",
     "Max Valu",
     "マックスバリュ",
     "かねひで",
     "購物中心",
     "Outlet",
     "PARCO",
     "Ashibinaa",
     "あしびなー",
     "Main Place",
     "BIC",
     "ビック",
     "Yodobashi",
     "ヨドバシ",
     "BicCamera",
     "Bic Camera",
     "ビックカメラ",
     "Kojima",
     "コジマ",
     "山田電機",
     "ヤマダ",
     "Yamada",
     "LABI",
     "EDION",
     "エディオン",
     "家電",
     "UNIQLO",
     "ユニクロ",
     "GU",
     "無印",
     "MUJI",
     "伴手禮",
     "土產",
     "御菓子御殿",
     "わしたショップ",
     "わした",
     "一蘭",
     "壽司郎",
     "スシロー",
     "藏壽司",
     "くら寿司",
     "松屋",
     "SUKIYA",
     "すき家",
     "牛角",
     "鳥貴族",
     "敘敘苑",
     "勝烈亭",
     "力丸",
     "六歌仙",
     "DOUTOR",
     "Shake Shack",
     "今半",
     "Fuglen",
     "餐廳",
     "食堂",
     "拉麵",
     "燒肉",
     "居酒屋",
     "咖啡",
     "牛排",
     "沖繩麵",
     "TOYOTA Rent",
     "トヨタレンタ",
     "Times Car",
     "タイムズカー",
     "NIPPON RENT",
     "ニッポンレンタ",
     "OTS",
     "ORIX",
     "オリックス",
     "Budget",
     "バジェット",
     "租車",
     "レンタカー",
     "加油",
     "ガソリン",
     "ENEOS",
     "出光",
     "東橫",
     "東横",
     "Toyoko",
     "星野",
     "星のや",
     "Prince",
     "プリンス",
     "飯店",
     "酒店",
     "旅館",
     "ホテル",
     "Hotel",
     "水族館",
     "美ら海",
     "門票",
     "入場",
     "樂園",
     "Okinawa World",
     "Suica",
     "PASMO",
     "ICOCA",
     "儲值",
     "西瓜卡",
     "Klook",
     "KKday",
     "Agoda",
     "Booking",
     "Trip.com",
     "Hotels.com",
     "Expedia",
     "Airbnb",
     "愛彼迎",
     "樂桃",
     "Peach",
     "機票",
     "航空",
     "加購行李"
    ],
    "methods": [
     "*"
    ],
    "requires": [
     "fx_usd500",
     "plan_travel"
    ],
    "cap": {
     "type": "reward",
     "amount": 200,
     "cycle": "month",
     "shareKey": "richart_fx"
    },
    "registration": {
     "url": "https://richart.tw/TSDIB_RichartWeb/discount/discount-details?discount=278",
     "note": "11 月要在 Richart Life APP 或 Richart APP 領取優惠券（擇一），並用 Richart APP 換匯一筆、月底美元活存達 USD 500。每月限量 5,000 名，依完成換匯的時間先後排序，額滿即止"
    },
    "period": {
     "start": "2026-11-01",
     "end": "2026-11-30"
    },
    "note": "LEVEL 2 合計 6%。每人每月各方案的 2.7% 加碼合計最高 200 點（約刷 NT$7,400 封頂）。事後檢核，預計次次月回饋。分期消費不算。"
   },
   {
    "id": "pay_plus",
    "name": "Pay著刷：台新Pay+ 付 PayPay",
    "kind": "base",
    "rate": 1.3,
    "countries": [
     "JP"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "wallet:paypay-taishin"
    ],
    "physicalOnly": true,
    "feeWaived": true,
    "requires": [
     "plan_pay"
    ],
    "period": {
     "start": "2026-07-01",
     "end": "2027-03-31"
    },
    "note": "LEVEL 1 為 1.3%。日韓交易免 1.5% 國外交易手續費。"
   },
   {
    "id": "pay_plus_l2",
    "name": "Pay著刷：LEVEL 2 加碼",
    "kind": "bonus",
    "rate": 2.5,
    "countries": [
     "JP"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "wallet:paypay-taishin"
    ],
    "physicalOnly": true,
    "requires": [
     "level2",
     "plan_pay"
    ],
    "period": {
     "start": "2026-07-01",
     "end": "2027-03-31"
    },
    "note": "LEVEL 2 合計 3.8%，且免手續費。"
   },
   {
    "id": "fx_bonus_pay",
    "name": "Pay著刷：11 月換匯任務加碼",
    "kind": "bonus",
    "rate": 2.7,
    "countries": [
     "JP"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "wallet:paypay-taishin"
    ],
    "physicalOnly": true,
    "requires": [
     "fx_usd500",
     "plan_pay"
    ],
    "cap": {
     "type": "reward",
     "amount": 200,
     "cycle": "month",
     "shareKey": "richart_fx"
    },
    "registration": {
     "url": "https://richart.tw/TSDIB_RichartWeb/discount/discount-details?discount=278",
     "note": "與玩旅刷的換匯加碼是同一個活動，領券一次即可"
    },
    "period": {
     "start": "2026-11-01",
     "end": "2026-11-30"
    },
    "note": "與玩旅刷的 2.7% 共用每月 200 點上限。"
   },
   {
    "id": "general_tw",
    "name": "國內一般消費（非指定通路）",
    "kind": "base",
    "rate": 0.3,
    "countries": [
     "TW"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "period": {
     "start": "2026-07-01",
     "end": "2027-03-31"
    },
    "note": "國內通路要看當天的方案是否涵蓋（例如玩旅刷的 KKday、航空公司），本系統只算一般消費 0.3%，實際可能更高。"
   },
   {
    "id": "insurance_tw",
    "name": "保費",
    "kind": "base",
    "rate": 1.3,
    "countries": [
     "TW"
    ],
    "stores": [
     "保險",
     "保費",
     "旅平",
     "不便險",
     "投保",
     "新安東京",
     "東京海上",
     "產險"
    ],
    "methods": [
     "*"
    ],
    "period": {
     "start": "2026-07-01",
     "end": "2027-03-31"
    },
    "note": "保費回饋 1.3%，不受卡友等級限制；分期付款不適用。"
   }
  ],
  "sources": [
   {
    "title": "袋鼠金融｜台新 Richart 卡",
    "url": "https://roo.cash/creditcard/info/taishin-richart",
    "checked": "2026-10-14"
   },
   {
    "title": "台新銀行｜Richart 卡 LEVEL 說明",
    "url": "https://www.taishinbank.com.tw/TSB/personal/credit/intro/overview/future/ab46dfa7-5d88-11f1-b50f-0050568c09e3",
    "checked": "2026-10-14"
   },
   {
    "title": "袋鼠金融｜2026 日本信用卡推薦",
    "url": "https://roo.cash/blog/travel-japan-creditcard/",
    "checked": "2026-10-14"
   },
   {
    "title": "台新Richart｜換匯任務加碼 2.7% 活動辦法（11 月）",
    "url": "https://richart.tw/TSDIB_RichartWeb/discount/discount-details?discount=278",
    "checked": "2026-11-09"
   },
   {
    "title": "台新銀行新聞稿｜Richart 海外刷卡最高 6%（換匯任務加碼）",
    "url": "https://www.taishinbank.com.tw/TSB/personal/common/news/TSBankNews-008392/",
    "checked": "2026-11-09"
   }
  ],
  "checkedAt": "2026-11-09"
 },
 "mega-bt21": {
  "conditions": [
   {
    "id": "ebill",
    "text": "使用電子帳單（Email，不含行動帳單）且已取消紙本"
   },
   {
    "id": "autopay",
    "text": "已設定銀行帳戶自動扣繳兆豐卡費（從設定成功的次期起算）"
   },
   {
    "id": "three_txn",
    "text": "當月新增一般消費已達 3 筆"
   }
  ],
  "rules": [
   {
    "id": "base",
    "name": "基本回饋",
    "kind": "base",
    "rate": 0.3,
    "countries": [
     "*"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    }
   },
   {
    "id": "ebill_bonus",
    "name": "電子帳單加碼",
    "kind": "bonus",
    "rate": 0.7,
    "countries": [
     "*"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "requires": [
     "ebill"
    ],
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    }
   },
   {
    "id": "foreign_bonus",
    "name": "國外消費加碼",
    "kind": "bonus",
    "rate": 1,
    "countries": [
     "*"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    },
    "note": "不含歐洲經濟區與英國。"
   },
   {
    "id": "mobile_bonus",
    "name": "指定行動支付加碼",
    "kind": "bonus",
    "rate": 2,
    "countries": [
     "*"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "applepay",
     "googlepay"
    ],
    "requires": [
     "ebill",
     "autopay"
    ],
    "cap": {
     "type": "reward",
     "amount": 200,
     "cycle": "statement"
    },
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    },
    "note": "指定支付另含 LINE Pay、街口、台灣Pay、Samsung Pay。Google Pay 需以虛擬卡號交易。在網站或 App 內用 Google Pay 結帳是否算指定行動支付，請先向兆豐確認。"
   },
   {
    "id": "free_choice_travel",
    "name": "優惠自由選：旅遊假期（國外或外幣消費）",
    "kind": "bonus",
    "rate": 1,
    "countries": [
     "*"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "requires": [
     "ebill",
     "autopay",
     "three_txn"
    ],
    "cap": {
     "type": "reward",
     "amount": 200,
     "cycle": "month"
    },
    "registration": {
     "url": "https://www.megabank.com.tw/personal/credit-card/event/overview/115q4ftc",
     "note": "11 月份已於 11/2 10:00 開放登錄，擇一通路請選「旅遊假期」，每通路每月限 2,500 名，請盡快登錄"
    },
    "period": {
     "start": "2026-10-01",
     "end": "2026-12-31"
    },
    "note": "旅遊假期通路含國外或外幣消費，以及 Agoda、Booking.com、Hotels.com、Trip.com、Klook、KKday 等。每月需重新登錄（10/2、11/2、12/2 10:00 開放），每通路每月限 2,500 名。"
   },
   {
    "id": "base_tw",
    "name": "基本回饋（國內）",
    "kind": "base",
    "rate": 0.3,
    "countries": [
     "TW"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    }
   },
   {
    "id": "ebill_bonus_tw",
    "name": "電子帳單加碼（國內）",
    "kind": "bonus",
    "rate": 0.7,
    "countries": [
     "TW"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "requires": [
     "ebill"
    ],
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    },
    "note": "一般消費合計 1% 無上限。"
   },
   {
    "id": "mobile_bonus_tw",
    "name": "指定行動支付加碼（國內）",
    "kind": "bonus",
    "rate": 2,
    "countries": [
     "TW"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "applepay",
     "googlepay"
    ],
    "requires": [
     "ebill",
     "autopay"
    ],
    "cap": {
     "type": "reward",
     "amount": 200,
     "cycle": "statement",
     "shareKey": "mobile_bonus"
    },
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    },
    "note": "與國外的行動支付加碼共用每期 200 元上限。Google Pay 需以虛擬卡號交易。另綁台灣Pay 有額外加碼，本系統未列入。 保費不列入行動支付加碼。在網站或 App 結帳時選 Google Pay／Apple Pay 是否算指定行動支付，請先向兆豐確認。"
   }
  ],
  "sources": [
   {
    "title": "兆豐銀行官網｜宇宙明星BT21信用卡",
    "url": "https://www.megabank.com.tw/personal/credit-card/card/overview/bt21creditcard",
    "checked": "2026-10-14"
   },
   {
    "title": "蕃薯藤｜兆豐優惠自由選 Q4",
    "url": "https://n.yam.com/Article/20261013161750",
    "checked": "2026-11-02"
   }
  ],
  "checkedAt": "2026-11-09"
 },
 "tcb-lohas": {
  "conditions": [
   {
    "id": "ebill",
    "text": "已申請合庫信用卡電子帳單"
   },
   {
    "id": "trust",
    "text": "合庫安養信託委託人"
   },
   {
    "id": "reverse_mortgage",
    "text": "合庫幸福滿袋（以房養老）客戶"
   },
   {
    "id": "tcb_life",
    "text": "當月有合庫人壽網路投保"
   }
  ],
  "rules": [
   {
    "id": "base_foreign",
    "name": "國外一般消費",
    "kind": "base",
    "rate": 1.5,
    "countries": [
     "*"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    },
    "note": "國外消費 1.5%，剛好抵掉 1.5% 國外交易手續費。日本沒有額外加碼。"
   },
   {
    "id": "base_tw",
    "name": "國內一般消費",
    "kind": "base",
    "rate": 0.5,
    "countries": [
     "TW"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    }
   },
   {
    "id": "ebill_tw",
    "name": "電子帳單加碼（國內）",
    "kind": "base",
    "rate": 0.5,
    "countries": [
     "TW"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "requires": [
     "ebill"
    ],
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    },
    "note": "以正卡人當期結帳日是否已申請電子帳單認定。國內合計 1% 無上限。"
   },
   {
    "id": "lohas_trust",
    "name": "樂活加碼：安養信託",
    "kind": "bonus",
    "rate": 1,
    "countries": [
     "TW"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "requires": [
     "trust"
    ],
    "cap": {
     "type": "reward",
     "amount": 100,
     "cycle": "month",
     "shareKey": "lohas"
    },
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    },
    "note": "2026/7/1 起樂活加碼每月上限由 300 元降為 100 元，與以房養老加碼共用。"
   },
   {
    "id": "lohas_rm",
    "name": "樂活加碼：幸福滿袋（以房養老）",
    "kind": "bonus",
    "rate": 1,
    "countries": [
     "TW"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "requires": [
     "reverse_mortgage"
    ],
    "cap": {
     "type": "reward",
     "amount": 100,
     "cycle": "month",
     "shareKey": "lohas"
    },
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    }
   },
   {
    "id": "eco_life",
    "name": "環保加碼：合庫人壽網路投保",
    "kind": "bonus",
    "rate": 0.5,
    "countries": [
     "TW"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "requires": [
     "tcb_life"
    ],
    "cap": {
     "type": "reward",
     "amount": 100,
     "cycle": "month",
     "shareKey": "eco"
    },
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    },
    "note": "環保加碼每月上限 100 元。台灣Pay 掃碼另加 0.5%，本系統未列入。"
   },
   {
    "id": "rail_5",
    "name": "指定通路加碼：大眾運輸（台鐵、高鐵）",
    "kind": "bonus",
    "rate": 5,
    "countries": [
     "TW"
    ],
    "stores": [
     "高鐵",
     "台鐵",
     "THSR",
     "火車票"
    ],
    "methods": [
     "*"
    ],
    "cap": {
     "type": "reward",
     "amount": 100,
     "cycle": "month"
    },
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    },
    "note": "大眾運輸含台鐵、高鐵、悠遊卡自動加值，每月回饋上限 100 元（約刷 2,000 元）。有機餐飲、醫材藥局也各有 5%（各上限 100 元，三項合計 300 元），跟這次旅行無關沒列入。"
   }
  ],
  "sources": [
   {
    "title": "合作金庫｜合庫樂活卡活動網頁",
    "url": "https://www.tcb-bank.com.tw/creditcard/discount_news/Documents/LOHAS/INDEX.HTML",
    "checked": "2026-10-30"
   },
   {
    "title": "合作金庫｜合庫樂活卡優惠變更通知（2026/7/1 生效）",
    "url": "https://www.tcb-bank.com.tw/personal-banking/credit-card/common-services/announcement/27",
    "checked": "2026-10-30"
   },
   {
    "title": "卡優新聞網｜合作金庫 樂活卡",
    "url": "https://www.cardu.com.tw/card/card_info.php?cc_pk=3595&cc_group_id=1415",
    "checked": "2026-10-30"
   },
   {
    "title": "合作金庫｜合庫信用卡～輕鬆旅遊享回饋",
    "url": "https://www.tcb-bank.com.tw/personal-banking/credit-card/discount/event/travel-03",
    "checked": "2026-11-02"
   }
  ],
  "checkedAt": "2026-11-09"
 },
 "first-wonderful": {
  "conditions": [
   {
    "id": "ebill_or_autopay",
    "text": "已申請電子帳單，或已設定帳戶扣繳信用卡款（擇一）"
   }
  ],
  "rules": [
   {
    "id": "base",
    "name": "一般消費",
    "kind": "base",
    "rate": 0.5,
    "countries": [
     "*"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    },
    "note": "不限通路 0.5% 無上限。"
   },
   {
    "id": "base_tw",
    "name": "一般消費（國內）",
    "kind": "base",
    "rate": 0.5,
    "countries": [
     "TW"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "*"
    ],
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    }
   },
   {
    "id": "select_3",
    "name": "精選通路加碼：海外實體店家",
    "kind": "bonus",
    "rate": 3,
    "countries": [
     "JP"
    ],
    "categories": [
     "*"
    ],
    "methods": [
     "card"
    ],
    "physicalOnly": true,
    "requires": [
     "ebill_or_autopay"
    ],
    "cap": {
     "type": "reward",
     "amount": 300,
     "cycle": "month"
    },
    "registration": {
     "url": "https://card.firstbank.com.tw/sites/card/zh_TW/1565709749406",
     "note": "登錄期間 2026/6/23–12/31，限量 2 萬名；已登錄 2026 年 1–6 月活動的人免重新登錄"
    },
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    },
    "note": "精選通路為全台百貨公司或海外實體店家（限當地幣別，在日本要刷日圓）。合計最高 3.5%，每月加碼上限 300 元（約刷 1 萬元）。海外限實體信用卡刷卡，排除行動支付（Google Pay／Apple Pay 感應不算）、國外網站與儲值。2026 下半年活動頁未列單筆金額門檻。"
   },
   {
    "id": "travel_1",
    "name": "指定通路加碼：愛旅行（航空、訂房平台）",
    "kind": "bonus",
    "rate": 1,
    "countries": [
     "ALL"
    ],
    "stores": [
     "樂桃",
     "Peach",
     "機票",
     "航空",
     "加購行李",
     "Klook",
     "KKday",
     "Agoda",
     "Booking",
     "Trip.com",
     "Hotels.com",
     "Expedia",
     "Airbnb",
     "愛彼迎"
    ],
    "methods": [
     "*"
    ],
    "cap": {
     "type": "reward",
     "amount": 500,
     "cycle": "statement"
    },
    "period": {
     "start": "2026-07-01",
     "end": "2026-12-31"
    },
    "note": "指定通路 1.5%（0.5%＋加碼 1%），每期帳單加碼上限 500 元。愛旅行通路的完整名單以一銀官網為準。"
   }
  ],
  "sources": [
   {
    "title": "第一銀行｜Wonderful星璨卡",
    "url": "https://card.firstbank.com.tw/sites/Satellite?c=CreditCard&cid=1565690686302&d=Touch&pagename=FirstBankCard%2FCreditCard%2Fzh%2FCreditCardDetailView",
    "checked": "2026-10-30"
   },
   {
    "title": "第一銀行｜2026精選通路加碼3%現金回饋",
    "url": "https://card.firstbank.com.tw/sites/card/zh_TW/1565709749406",
    "checked": "2026-11-02"
   },
   {
    "title": "袋鼠金融｜第一銀行 Wonderful星璨卡",
    "url": "https://roo.cash/creditcard/info/first-wonderful",
    "checked": "2026-10-30"
   }
  ],
  "checkedAt": "2026-11-09"
 }
};

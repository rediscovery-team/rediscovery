// 長照知識：用說故事的方式介紹長照做得好的國家，給長輩的家人看。
// 故事裡的人物是為了說明而寫的示意角色；數字與制度都附上來源。
import type { Article } from '../library.ts';

const NOTE = '故事人物是示意角色，制度與數字請看文末資料。';

export const CARE_ARTICLES: Article[] = [
  {
    id: 'care-tw-1966',
    category: 'care',
    audio: { src: '/audio/care-tw-1966.mp3', voice: 'AI 配音・約 1 分半' },
    title: '家人開始需要照顧時，第一通電話打 1966',
    summary: '從媽媽跌倒那天說起：台灣長照怎麼申請、照顧者也能喘口氣。',
    minutes: 4,
    updated: '2026-12-18',
    body: [
      NOTE,
      '## 那天晚上的電話',
      '小琪接到電話時人還在公司。七十八歲的媽媽在浴室滑倒，雖然沒有骨折，但出院後走路變得很慢，連洗澡都怕。小琪一邊上班、一邊每天下班衝回家，兩個禮拜就瘦了三公斤。',
      '同事跟她說：「妳打 1966 了嗎？」她才知道，原來台灣有一支長照專線。',
      '## 1966 會幫你做什麼',
      '打 1966 之後，縣市政府會派「照顧管理專員」到家裡評估：媽媽哪些事情自己做得到、哪些需要幫忙，再核定失能等級和可以使用的額度。接著社區的個案管理員會和家人一起排出照顧計畫，連結居家照顧、日間照顧、專業復能、輔具與居家無障礙改善、交通接送，還有讓照顧者休息的「喘息服務」。',
      '## 照顧者也需要被照顧',
      '很多家人以為「請別人幫忙」就是不孝，結果把自己累垮。喘息服務的意思就是：你可以暫時把照顧交給專業的人，去睡一覺、去看醫生、去過一點自己的生活。衛福部另外有家庭照顧者關懷專線 0800-507272（有你真好、有你真好），可以免費諮詢和聊聊。',
      '## 給家人的一句話',
      '照顧不是一個人的事。第一步不用想清楚全部，先打 1966，讓專業的人到家裡看看。',
    ],
    sources: [
      { title: '衛福部：長照 2.0 服務與 1966 申請流程', url: 'https://www.mohw.gov.tw/cp-5021-63417-1.html' },
      { title: '衛福部：家庭照顧者關懷專線 0800-507272', url: 'https://mohw.gov.tw/cp-16-79309-1.html' },
    ],
    videos: [
      { title: '長照政策簡介（中文版）', youtubeId: 'gL1W7gyLkjU', note: '衛福部' },
      { title: '長照 1966 喘息服務（國語）', youtubeId: 'a7JWckqgfag' },
    ],
  },
  {
    id: 'care-denmark-reablement',
    draft: true, // 待 KJ 審稿
    category: 'care',
    title: '丹麥：先教你自己來，再決定要不要幫你',
    summary: '丹麥小鎮 Fredericia 的「再能訓練」，讓近一半長輩重新自己生活。',
    minutes: 4,
    updated: '2026-12-18',
    body: [
      NOTE,
      '## 艾娜奶奶的申請單',
      '八十二歲的艾娜奶奶住在丹麥的 Fredericia。髖關節手術後，她向市政府申請居家服務，希望每天有人來幫她洗澡、煮飯。',
      '來的人不是幫她洗澡，而是一位職能治療師和一位訓練員。他們問她：「妳最想自己做回來的是什麼？」艾娜說：「我想自己去超市買麵包。」',
      '## 六到八週的「生活訓練」',
      '接下來六到八週，訓練員每天陪她練：從床上起身、在浴室扶著把手站穩、拿著購物袋走到巷口。不是替她做，而是站在旁邊，讓她自己做。',
      'Fredericia 從 2008 年開始這樣做，叫做「Længst muligt i eget liv（盡可能久地過自己的生活）」。2008 到 2012 年參加的 778 位長輩裡，有 45.9% 結束後完全不需要居家服務，38.9% 需要的協助變少，84.8% 覺得生活品質變好。市政府每年還省下約 1,500 萬丹麥克朗。',
      '## 後來變成全國的做法',
      '這個方法很快傳遍丹麥。2015 年起，丹麥法律規定：長輩申請居家照顧時，市政府要先評估能不能透過「再能（reablement）」訓練恢復能力。',
      '## 給家人的一句話',
      '幫長輩把事情都做好，有時反而讓他退步。多問一句「你想自己做回哪件事？」，陪他練，是最有尊嚴的照顧。台灣長照 2.0 也有「專業服務（復能）」，可以透過 1966 申請。',
    ],
    sources: [
      { title: 'ESN：Fredericia「Life-long living」計畫成果（英文 PDF）', url: 'https://www.esn-eu.org/system/files/practices/DP_DK_Municipality_of_Frederica_Life-long_living.pdf' },
      { title: 'VIVE 丹麥社會科學研究中心：Hjælp til selvhjælp（丹麥文）', url: 'https://www.vive.dk/da/udgivelser/hjaelp-til-selvhjaelp-i-stedet-for-omsorg-og-pleje-4z6097zq' },
      { title: 'Healthcare Denmark：丹麥長者復能', url: 'https://healthcaredenmark.dk/national-strongholds/elderly-care/rehabilitation/' },
    ],
    videos: [{ title: '獨立特派員：丹麥長照（政策篇）', youtubeId: '4uYtrTpcCHU', note: '公視' }],
  },
  {
    id: 'care-netherlands-buurtzorg',
    draft: true, // 待 KJ 審稿
    category: 'care',
    title: '荷蘭 Buurtzorg：一群護理師，把照顧還給鄰里',
    summary: '沒有主管、最多 12 人的小團隊，讓護理師有時間坐下來喝杯咖啡。',
    minutes: 4,
    updated: '2026-12-18',
    body: [
      NOTE,
      '## 十五分鐘的洗澡',
      '荷蘭護理師安妮以前在大型居家護理公司上班。每天的行程表被切成一格一格：洗澡 15 分鐘、換藥 10 分鐘、量血壓 5 分鐘。每天來的人都不一樣，長輩常常問：「今天又是誰？」',
      '2006 年，一位叫 Jos de Blok 的護理師受不了這種方式，創立了 Buurtzorg（荷蘭文「鄰里照顧」）。',
      '## 小團隊、自己決定',
      'Buurtzorg 的護理師組成最多 12 人的自主團隊，負責自己社區的長輩。沒有主管，由團隊一起決定排班、接案和怎麼照顧；遇到困難有教練協助，後勤由很小的總部處理。',
      '安妮第一次到新個案家，不是先打開清單，而是坐下來喝咖啡，問長輩平常怎麼過日子、鄰居和家人誰能幫忙。她的目標是：讓長輩和身邊的人慢慢有能力照顧自己，而不是永遠依賴護理師。',
      '## 長成上萬人的組織',
      'Buurtzorg 後來成長到一萬多名護理人員、約 850 個社區團隊，模式也被英國、瑞典、日本等國家學習。研究普遍發現病人和護理師的滿意度很高；至於能不能省錢、減少住院，各地結果不一，還在持續研究。',
      '## 給家人的一句話',
      '好的照顧來自「固定的人、熟悉的關係」。替長輩找服務時，可以問問看能不能盡量由同一位照服員或護理師來。',
    ],
    sources: [
      { title: 'Buurtzorg 官方：歷史與模式（英文）', url: 'https://www.buurtzorg.com/about-us/history/' },
      { title: 'Buurtzorg 模式應用的文獻回顧（PMC，英文）', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11080323/' },
      { title: 'The King’s Fund：Buurtzorg 在英國可行嗎？（英文）', url: 'https://www.kingsfund.org.uk/audio-video/jos-de-blok-buurtzorg-could-it-work-in-england' },
    ],
    videos: [
      { title: 'Buurtzorg：荷蘭的社區照顧革命（Euronews）', youtubeId: 'jyQHvFOlWHA', note: '英文，可開自動翻譯字幕' },
    ],
  },
  {
    id: 'care-netherlands-hogeweyk',
    draft: true, // 待 KJ 審稿
    category: 'care',
    title: '荷蘭失智村：住在「正常」的小鎮裡',
    summary: '有超市、餐廳和公園的 Hogeweyk，讓失智長輩照自己的習慣生活。',
    minutes: 3,
    updated: '2026-12-18',
    body: [
      NOTE,
      '## 去超市買菜的彼得',
      '彼得爺爺有失智症。每天早上，他和同住的鄰居一起走到村裡的超市買菜，回家幫忙削馬鈴薯。下午在廣場的長椅上曬太陽，偶爾去餐廳喝一杯。',
      '他住的地方叫 Hogeweyk，在荷蘭阿姆斯特丹附近的 Weesp，2009 年開幕。這裡看起來像一個普通小鎮，其實是一間專門照顧失智長輩的護理之家。',
      '## 像家一樣的小房子',
      '村子裡有 20 多棟房子，每棟住 6 到 7 位長輩，依照他們過去習慣的生活方式安排。照顧人員穿便服，像鄰居、像家人一樣陪大家煮飯、洗衣、散步。長輩如果直接問，工作人員也會誠實說這裡是接受照顧的地方。',
      '它的想法從 1992 年就開始了：失智的人也應該過「正常的、小規模的」生活，而不是整天被關在病房裡。',
      '## 給家人的一句話',
      '失智長輩最需要的是熟悉感和還能參與的日常。在家裡，也可以讓他幫忙摺衣服、洗菜、澆花，讓他覺得自己還有用。',
    ],
    sources: [
      { title: 'Wikipedia：Hogeweyk（英文）', url: 'https://en.wikipedia.org/wiki/Hogeweyk' },
      { title: 'NPR：荷蘭失智村專題（英文）', url: 'https://www.npr.org/transcripts/1091445644' },
    ],
    videos: [{ title: '荷蘭侯格威村：專為失智症患者打造的機能小鎮', youtubeId: 'Bp9tJ3G_aAM' }],
  },
  {
    id: 'care-japan-community',
    draft: true, // 待 KJ 審稿
    category: 'care',
    title: '日本：在熟悉的社區裡，老到最後',
    summary: '日本的「地域包括照顧」把住、醫、照顧、預防和生活支援串在一起。',
    minutes: 4,
    updated: '2026-12-18',
    body: [
      NOTE,
      '## 田中太太的一週',
      '七十五歲的田中太太一個人住在日本的小鎮。星期一，她去公民館的「通いの場（大家聚會的地方）」和鄰居一起做體操；星期三，家訪護理師來幫她量血壓；女兒在外地工作，但知道有事時社區的「地域包括支援中心」會幫忙聯絡。',
      '## 五件事一起做好',
      '日本從 2000 年開始實施介護保險。隨著人口快速老化，日本厚生勞動省提出「地域包括ケアシステム（地域包括照顧體系）」，目標是在 2025 年前，讓長輩在熟悉的社區裡，同時得到「住、醫療、照顧、預防、生活支援」這五種服務。',
      '其中「預防」特別重要：社區裡到處都有長輩自己組成的運動和聚會團體，目的是讓大家保持肌力、出門、交朋友，延後需要照顧的那一天。',
      '## 台灣也在學',
      '台灣長照 2.0 的社區整體照顧、巷弄長照站、小規模多機能服務，很多都參考了日本的經驗。',
      '## 給家人的一句話',
      '最好的長照是「晚一點需要長照」。鼓勵長輩每週出門參加社區據點的運動和活動，是送給全家最好的禮物。',
    ],
    sources: [
      { title: '日本厚生勞動省：地域包括ケアシステム（日文）', url: 'https://www.mhlw.go.jp/seisakunitsuite/bunya/hukushi_kaigo/kaigo_koureisha/chiiki-houkatsu/' },
      { title: 'WHO：長者整合照護 ICOPE（英文）', url: 'https://www.who.int/initiatives/decade-of-healthy-ageing/action-areas/integrated-care' },
    ],
    videos: [{ title: '長照職人誌：小規模多機能服務', youtubeId: 'wB4Y_NwB8HQ', note: '台灣的小規模多機能，源自日本' }],
  },
  {
    id: 'care-germany-insurance',
    draft: true, // 待 KJ 審稿
    category: 'care',
    title: '德國：照顧家人的人，也被制度看見',
    summary: '1995 年起的長照保險，讓家人可以選擇專業服務，或領錢自己照顧。',
    minutes: 3,
    updated: '2026-12-18',
    body: [
      NOTE,
      '## 辭職照顧爸爸的湯瑪斯',
      '湯瑪斯的爸爸中風後需要人照顧。在很多國家，這代表家人只能自己扛、收入跟著中斷。但在德國，湯瑪斯申請了長照保險的評估，爸爸被核定照顧等級後，他們可以選擇：請專業居家照顧，或是領一筆照顧津貼，由家人自己照顧，也可以兩種搭配。',
      '## 人人都有的長照保險',
      '德國在 1995 年 1 月 1 日開辦長照保險，成為社會保險的獨立一支。只要有健康保險的人都必須加入，保費由雇主和員工大致各付一半。需要照顧時，依「自理能力受限的程度」核定等級，決定可以得到多少給付。',
      '保險不會支付全部費用，剩下的由本人、家人或社會救助負擔；但它讓「家人照顧」不再是看不見的付出。',
      '## 給家人的一句話',
      '照顧家人是真正的工作。請把自己的時間、收入和健康也算進照顧計畫裡，該申請的補助和喘息服務一定要用。',
    ],
    sources: [
      { title: '德國聯邦衛生部：長照保險介紹（英文）', url: 'https://www.bundesgesundheitsministerium.de/en/topics/long-term-care/long-term-care-insurance' },
      { title: '德國官方健康入口 gesund.bund.de：長照保險（英文）', url: 'https://gesund.bund.de/en/long-term-care-insurance' },
    ],
  },
];

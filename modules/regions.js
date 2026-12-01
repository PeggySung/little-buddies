// 地區對應表：旅程的地點 → 地區代碼 → 世界地圖上點亮的那一塊
// 台灣分到縣市（小琉球、蘭嶼、綠島另外一塊），日本分到都道府縣；其他國家先以整個國家為單位（代碼就是國家代碼，例如 US）
// 代碼用國際標準 ISO 3166-2（例如 TW-TPE、JP-23）；離島是自訂的（TW-PIF-LQ 小琉球、TW-TTT-LY 蘭嶼、TW-TTT-LD 綠島）
// 這個檔案是用工具產生的（自動補上簡體字寫法），要加城市或景點的話請跟 Claude 說

// 每一列：[代碼, 簡稱, 全名, 日本的地方（關東、近畿…）, 其他名稱（用 | 分開）, 熱門城市景點（用 ; 分開，每個的第一個名稱是中文）]
const R = [
  ["TW-TPE","台北","台北市","","臺北|台北市|臺北市|Taipei|タイペイ","西門町|西门町|Ximending;信義區|信义区|Xinyi;台北101|臺北101|Taipei 101;北投|Beitou;士林|Shilin;陽明山|阳明山|Yangmingshan;大稻埕|Dadaocheng;貓空|猫空|Maokong;松山|Songshan;中正紀念堂|中正纪念堂|CKS;華山|华山|Huashan"],
  ["TW-NWT","新北","新北市","","新北市|New Taipei","淡水|Tamsui|Danshui;九份|Jiufen;板橋|板桥|Banqiao;三重|Sanchong;平溪|Pingxi;十分|Shifen;野柳|Yehliu;烏來|乌来|Wulai;金山|Jinshan;鶯歌|莺歌|Yingge;三峽|三峡|Sanxia;福隆|Fulong;瑞芳|Ruifang;猴硐|Houtong;新莊|新庄|Xinzhuang;中和|Zhonghe;永和|Yonghe;新店|Xindian;八里|Bali;深坑|Shenkeng;坪林|Pinglin;貢寮|贡寮|Gongliao"],
  ["TW-TAO","桃園","桃園市","","桃园|桃園市|桃园市|Taoyuan","桃園機場|桃园机场|Taoyuan Airport;中壢|中坜|Zhongli;大溪|Daxi;拉拉山|Lalashan;復興|复兴|Fuxing;石門水庫|石门水库|Shimen"],
  ["TW-TXG","台中","台中市","","臺中|台中市|臺中市|Taichung","豐原|丰原|Fengyuan;逢甲|Fengjia;高美濕地|高美湿地|Gaomei;梨山|Lishan;清水|Qingshui;大甲|Dajia;東勢|东势|Dongshi;谷關|谷关|Guguan;沙鹿|Shalu;后里|Houli;霧峰|雾峰|Wufeng;武陵農場|武陵农场|Wuling;彩虹眷村|Rainbow Village"],
  ["TW-TNN","台南","台南市","","臺南|台南市|臺南市|Tainan","安平|Anping;七股|Qigu;鹽水|盐水|Yanshui;關子嶺|关子岭|Guanziling;新營|新营|Xinying;奇美博物館|奇美博物馆|Chimei Museum;赤崁樓|赤崁楼|Chihkan;新化|Xinhua;麻豆|Madou"],
  ["TW-KHH","高雄","高雄市","","高雄市|Kaohsiung","駁二|驳二|Pier-2;旗津|Cijin;美濃|美浓|Meinong;左營|左营|Zuoying;鳳山|凤山|Fengshan;茂林|Maolin;佛光山|Fo Guang Shan;西子灣|西子湾|Sizihwan;蓮池潭|莲池潭|Lotus Pond;旗山|Qishan;岡山|冈山|Gangshan"],
  ["TW-KEE","基隆","基隆市","","基隆市|Keelung","基隆廟口|基隆庙口|Miaokou;和平島|和平岛|Heping Island;八斗子|Badouzi;正濱漁港|正滨渔港|Zhengbin"],
  ["TW-HSZ","新竹","新竹市","","新竹市|Hsinchu|Hsinchu City","南寮|Nanliao;新竹城隍廟|新竹城隍庙|Chenghuang;新竹科學園區|新竹科学园区|Science Park;香山|Xiangshan"],
  ["TW-HSQ","新竹縣","新竹縣","","新竹县|Hsinchu County","竹北|Zhubei;內灣|内湾|Neiwan;北埔|Beipu;六福村|Leofoo;司馬庫斯|司马库斯|Smangus;關西|关西|Guanxi;湖口|Hukou;竹東|竹东|Zhudong;尖石|Jianshi;峨眉|Emei"],
  ["TW-MIA","苗栗","苗栗縣","","苗栗縣|苗栗县|Miaoli","三義|三义|Sanyi;南庄|Nanzhuang;頭份|头份|Toufen;竹南|Zhunan;通霄|Tongxiao;大湖|Dahu;泰安|Taian;苑裡|苑里|Yuanli;雪霸|Shei-Pa"],
  ["TW-CHA","彰化","彰化縣","","彰化縣|彰化县|Changhua","鹿港|Lukang;員林|员林|Yuanlin;八卦山|Baguashan;田尾|Tianwei;溪湖|Xihu;二林|Erlin"],
  ["TW-NAN","南投","南投縣","","南投縣|南投县|Nantou","日月潭|Sun Moon Lake;清境|Cingjing;合歡山|合欢山|Hehuanshan;埔里|Puli;集集|Jiji;溪頭|溪头|Xitou;杉林溪|Shanlinxi;奧萬大|奥万大|Aowanda;竹山|Zhushan;草屯|Caotun;九族文化村|Formosan Aboriginal;鹿谷|Lugu;信義鄉|信义乡|Xinyi Township"],
  ["TW-YUN","雲林","雲林縣","","云林|雲林縣|云林县|Yunlin","斗六|Douliu;北港|Beigang;虎尾|Huwei;西螺|Xiluo;古坑|Gukeng;斗南|Dounan;劍湖山|剑湖山|Janfusun"],
  ["TW-CYI","嘉義","嘉義市","","嘉义|嘉義市|嘉义市|Chiayi|Chiayi City","嘉義文化路|嘉义文化路|Wenhua Road;檜意森活村|桧意森活村|Hinoki Village"],
  ["TW-CYQ","嘉義縣","嘉義縣","","嘉义县|Chiayi County","阿里山|Alishan;奮起湖|奋起湖|Fenqihu;太保|Taibao;民雄|Minxiong;布袋|Budai;朴子|Puzi;梅山|Meishan;番路|Fanlu;故宮南院|故宫南院|Southern Palace Museum"],
  ["TW-PIF","屏東","屏東縣","","屏东|屏東縣|屏东县|Pingtung","墾丁|垦丁|Kenting;恆春|恒春|Hengchun;東港|东港|Donggang;大鵬灣|大鹏湾|Dapeng Bay;霧台|雾台|霧臺|Wutai;三地門|三地门|Sandimen;車城|车城|Checheng;滿州|满州|Manzhou;佳冬|Jiadong;潮州|Chaozhou;鵝鑾鼻|鹅銮鼻|Eluanbi;海生館|海生馆|Aquarium;四重溪|Sichongxi;枋寮|Fangliao"],
  ["TW-PIF-LQ","小琉球","小琉球（琉球鄉）","","小琉球（琉球鄉）|小琉球（琉球乡）|琉球鄉|琉球乡|琉球嶼|琉球屿|Xiaoliuqiu|Liuqiu|Lambai",""],
  ["TW-ILA","宜蘭","宜蘭縣","","宜兰|宜蘭縣|宜兰县|Yilan","礁溪|Jiaoxi;羅東|罗东|Luodong;頭城|头城|Toucheng;蘇澳|苏澳|Suao;南方澳|Nanfangao;冬山|Dongshan;三星|Sanxing;太平山|Taipingshan;龜山島|龟山岛|Guishan Island;五結|五结|Wujie;員山|员山|Yuanshan;壯圍|壮围|Zhuangwei;宜蘭傳藝|宜兰传艺|Traditional Arts"],
  ["TW-HUA","花蓮","花蓮縣","","花莲|花蓮縣|花莲县|Hualien","太魯閣|太鲁阁|Taroko;七星潭|Qixingtan;瑞穗|Ruisui;玉里|Yuli;鳳林|凤林|Fenglin;壽豐|寿丰|Shoufeng;光復|光复|Guangfu;富里|Fuli;吉安|Ji-an;新城|Xincheng;清水斷崖|清水断崖|Qingshui Cliff;六十石山|Liushishi;鯉魚潭|鲤鱼潭|Liyu Lake;豐濱|丰滨|Fengbin"],
  ["TW-TTT","台東","台東縣","","台东|臺東|台東縣|台东县|臺東縣|Taitung","池上|Chishang;鹿野|Luye;知本|Zhiben;關山|关山|Guanshan;成功|Chenggong;都蘭|都兰|Dulan;三仙台|三仙臺|Sanxiantai;太麻里|Taimali;長濱|长滨|Changbin;東河|东河|Donghe;金崙|金仑|Jinlun;卑南|Beinan;多良|Duoliang"],
  ["TW-TTT-LY","蘭嶼","蘭嶼","","兰屿|蘭嶼鄉|兰屿乡|Lanyu|Orchid Island|ランユウ",""],
  ["TW-TTT-LD","綠島","綠島","","绿岛|綠島鄉|绿岛乡|Ludao|Lyudao|Green Island",""],
  ["TW-PEN","澎湖","澎湖縣","","澎湖縣|澎湖县|Penghu|Pescadores","馬公|马公|Magong;七美|Qimei;望安|Wangan;吉貝|吉贝|Jibei;西嶼|西屿|Xiyu;白沙|Baisha;湖西|Huxi;雙心石滬|双心石沪|Twin Hearts"],
  ["TW-KIN","金門","金門縣","","金门|金門縣|金门县|Kinmen|Quemoy","金城|Jincheng;金湖|Jinhu;金沙|Jinsha;金寧|金宁|Jinning;小金門|小金门|Little Kinmen;烈嶼|烈屿|Lieyu"],
  ["TW-LIE","馬祖","馬祖（連江縣）","","马祖|馬祖（連江縣）|马祖（连江县）|連江縣|连江县|連江|连江|Matsu|Lienchiang","南竿|Nangan;北竿|Beigan;東引|东引|Dongyin;莒光|Juguang;東莒|东莒|Dongju;西莒|Xiju"],
  ["JP-01","北海道","北海道","北海道","ほっかいどう|Hokkaido|Hokkaidō","札幌|さっぽろ|Sapporo;函館|函馆|はこだて|Hakodate;小樽|おたる|Otaru;旭川|あさひかわ|Asahikawa;富良野|ふらの|Furano;美瑛|びえい|Biei;登別|登别|のぼりべつ|Noboribetsu;洞爺湖|洞爷湖|とうやこ|Toya;二世谷|ニセコ|Niseko|新雪谷;釧路|钏路|くしろ|Kushiro;知床|しれとこ|Shiretoko;網走|网走|あばしり|Abashiri;帶廣|带广|帯広|Obihiro;新千歲機場|新千岁机场|新千歳空港|新千歲空港|New Chitose|千歲|千岁|千歳;定山溪|定山渓|Jozankei;稚內|稚内|Wakkanai;層雲峽|层云峡|層雲峡|Sounkyo;阿寒湖|Akan;留壽都|留寿都|ルスツ|Rusutsu"],
  ["JP-02","青森","青森縣","東北","青森縣|青森县|青森県|あおもり|Aomori","弘前|ひろさき|Hirosaki;八戶|八户|八戸|Hachinohe;奧入瀨|奥入濑|奥入瀬|Oirase;十和田|とわだ|Towada;酸湯|酸汤|Sukayu"],
  ["JP-03","岩手","岩手縣","東北","岩手縣|岩手县|岩手県|いわて|Iwate","盛岡|盛冈|もりおか|Morioka;平泉|ひらいずみ|Hiraizumi;花卷|花巻|Hanamaki;雫石|Shizukuishi"],
  ["JP-04","宮城","宮城縣","東北","宫城|宮城縣|宫城县|宮城県|宫城県|みやぎ|Miyagi","仙台|仙臺|せんだい|Sendai;松島|松岛|まつしま|Matsushima;鳴子|鸣子|Naruko;秋保|Akiu;作並|作并|作竝|Sakunami"],
  ["JP-05","秋田","秋田縣","東北","秋田縣|秋田县|秋田県|あきた|Akita","角館|角馆|かくのだて|Kakunodate;田澤湖|田泽湖|田沢湖|Tazawako;乳頭溫泉|乳头温泉|乳頭温泉|Nyuto Onsen;男鹿|Oga"],
  ["JP-06","山形","山形縣","東北","山形縣|山形县|山形県|やまがた|Yamagata","銀山溫泉|银山温泉|銀山温泉|Ginzan Onsen;藏王|蔵王|Zao;米澤|米泽|米沢|Yonezawa;山寺|やまでら|Yamadera;鶴岡|鹤冈|Tsuruoka;酒田|Sakata"],
  ["JP-07","福島","福島縣","東北","福岛|福島縣|福岛县|福島県|福岛県|ふくしま|Fukushima","會津若松|会津若松|Aizuwakamatsu|會津|会津|Aizu;大內宿|大内宿|Ouchijuku;郡山|こおりやま|Koriyama;磐梯|Bandai;豬苗代|猪苗代|Inawashiro"],
  ["JP-08","茨城","茨城縣","關東","茨城縣|茨城县|茨城県|いばらき|Ibaraki","水戶|水户|水戸|Mito;筑波|つくば|Tsukuba;日立海濱公園|日立海滨公园|ひたち海浜公園|ひたち海浜公园|ひたち海濱公園|Hitachi Seaside Park;大洗|Oarai;牛久大佛|牛久大仏|Ushiku"],
  ["JP-09","栃木","栃木縣","關東","栃木縣|栃木县|栃木県|とちぎ|Tochigi","日光|にっこう|Nikko;宇都宮|宇都宫|うつのみや|Utsunomiya;鬼怒川|きぬがわ|Kinugawa;那須|那须|なす|Nasu;足利|Ashikaga;中禪寺湖|中禅寺湖|Chuzenji"],
  ["JP-10","群馬","群馬縣","關東","群马|群馬縣|群马县|群馬県|群马県|ぐんま|Gunma","草津|くさつ|Kusatsu;伊香保|いかほ|Ikaho;高崎|たかさき|Takasaki;前橋|前桥|まえばし|Maebashi;水上|Minakami"],
  ["JP-11","埼玉","埼玉縣","關東","埼玉縣|埼玉县|埼玉県|さいたま|Saitama","川越|かわごえ|Kawagoe;秩父|ちちぶ|Chichibu;大宮|大宫|おおみや|Omiya;長瀞|长瀞|Nagatoro;浦和|Urawa"],
  ["JP-12","千葉","千葉縣","關東","千叶|千葉縣|千叶县|千葉県|千叶県|ちば|Chiba","成田|なりた|Narita;舞濱|舞滨|舞浜|Maihama;東京迪士尼|东京迪士尼|東京ディズニー|东京ディズニー|Tokyo Disney|迪士尼|Disney|ディズニーランド|Disneyland|DisneySea|迪士尼海洋|ディズニーシー;幕張|幕张|まくはり|Makuhari;鴨川|鸭川|Kamogawa;鋸山|锯山|Nokogiriyama;木更津|Kisarazu"],
  ["JP-13","東京","東京都","關東","东京|東京都|东京都|とうきょう|Tokyo|Tōkyō","新宿|しんじゅく|Shinjuku;澀谷|涩谷|渋谷|澁谷|Shibuya;淺草|浅草|Asakusa;銀座|银座|ぎんざ|Ginza;上野|うえの|Ueno;池袋|いけぶくろ|Ikebukuro;秋葉原|秋叶原|あきはばら|Akihabara;台場|台场|臺場|お台場|お台场|お臺場|Odaiba;羽田|はねだ|Haneda;吉祥寺|きちじょうじ|Kichijoji;高尾山|Takao;原宿|はらじゅく|Harajuku;六本木|Roppongi;晴空塔|スカイツリー|Skytree;東京鐵塔|东京铁塔|東京タワー|东京タワー|Tokyo Tower;築地|筑地|Tsukiji;豐洲|丰洲|豊洲|Toyosu;三鷹|三鹰|Mitaka;下北澤|下北泽|下北沢|Shimokitazawa;中目黑|中目黒|Nakameguro;表參道|表参道|Omotesando;品川|Shinagawa;東京車站|东京车站|東京駅|东京駅|東京驛|Tokyo Station"],
  ["JP-14","神奈川","神奈川縣","關東","神奈川縣|神奈川县|神奈川県|かながわ|Kanagawa","橫濱|横滨|横浜|Yokohama;鎌倉|镰仓|かまくら|Kamakura;箱根|はこね|Hakone;江之島|江之岛|江の島|江の岛|Enoshima;川崎|かわさき|Kawasaki;湘南|Shonan;小田原|Odawara;橫須賀|横须贺|横須賀|Yokosuka;中華街|中华街|Chinatown"],
  ["JP-15","新潟","新潟縣","中部","新潟縣|新潟县|新潟県|にいがた|Niigata","越後湯澤|越后汤泽|越後湯沢|越后汤沢|Echigo-Yuzawa|湯澤|汤泽|湯沢|汤沢|Yuzawa;佐渡|さど|Sado;苗場|苗场|なえば|Naeba;妙高|Myoko"],
  ["JP-16","富山","富山縣","中部","富山縣|富山县|富山県|とやま|Toyama","立山黑部|立山黒部|Tateyama Kurobe;立山|たてやま|Tateyama;宇奈月|Unazuki;五箇山|五个山|Gokayama;黑部|黒部|Kurobe;冰見|冰见|氷見|氷见|Himi"],
  ["JP-17","石川","石川縣","中部","石川縣|石川县|石川県|いしかわ|Ishikawa","金澤|金泽|金沢|かなざわ|Kanazawa;能登|のと|Noto;加賀|加贺|かが|Kaga;和倉|和仓|Wakura;兼六園|兼六园|Kenrokuen;山中溫泉|山中温泉|Yamanaka"],
  ["JP-18","福井","福井縣","中部","福井縣|福井县|福井県|ふくい|Fukui","東尋坊|东寻坊|Tojinbo;永平寺|Eiheiji;恐龍博物館|恐龙博物馆|恐竜博物館|恐竜博物馆|Dinosaur Museum;敦賀|敦贺|Tsuruga;勝山|胜山|Katsuyama"],
  ["JP-19","山梨","山梨縣","中部","山梨縣|山梨县|山梨県|やまなし|Yamanashi","河口湖|かわぐちこ|Kawaguchiko;富士五湖|Fuji Five Lakes;甲府|こうふ|Kofu;富士急|Fuji-Q;富士山|ふじさん|Mt Fuji|Fujisan;忍野八海|Oshino;山中湖|Yamanakako"],
  ["JP-20","長野","長野縣","中部","长野|長野縣|长野县|長野県|长野県|ながの|Nagano","輕井澤|轻井泽|軽井沢|かるいざわ|Karuizawa;松本|まつもと|Matsumoto;上高地|かみこうち|Kamikochi;白馬|白马|はくば|Hakuba;野澤溫泉|野泽温泉|野沢温泉|Nozawa Onsen;地獄谷|地狱谷|Jigokudani;善光寺|Zenkoji;志賀高原|志贺高原|Shiga Kogen;妻籠|妻笼|Tsumago;諏訪|诹访|Suwa"],
  ["JP-21","岐阜","岐阜縣","中部","岐阜縣|岐阜县|岐阜県|ぎふ|Gifu","高山|たかやま|Takayama;白川鄉|白川乡|白川郷|白川鄕|しらかわごう|Shirakawa-go;下呂|下吕|げろ|Gero;飛驒|飞驒|飛騨|飞騨|ひだ|Hida;馬籠|马笼|Magome;奧飛驒|奥飞驒|奥飛騨|奥飞騨|奧飛騨|Okuhida;郡上|Gujo"],
  ["JP-22","靜岡","靜岡縣","中部","静冈|靜岡縣|静冈县|静岡県|静冈県|静岡|しずおか|Shizuoka","熱海|热海|あたみ|Atami;伊豆|いず|Izu;濱松|滨松|浜松|はままつ|Hamamatsu;修善寺|Shuzenji;御殿場|御殿场|ごてんば|Gotemba;下田|Shimoda;伊東|伊东|Ito;富士宮|富士宫|Fujinomiya"],
  ["JP-23","愛知","愛知縣","中部","爱知|愛知縣|爱知县|愛知県|爱知県|あいち|Aichi","名古屋|なごや|Nagoya;豐田|丰田|豊田|とよた|Toyota;常滑|Tokoname;中部國際機場|中部国际机场|中部国際空港|中部国际空港|中部國際空港|Centrair|中部機場|中部机场;犬山|いぬやま|Inuyama;吉卜力公園|吉卜力公园|ジブリパーク|Ghibli Park;樂高樂園|乐高乐园|レゴランド|Legoland;岡崎|冈崎|Okazaki"],
  ["JP-24","三重","三重縣","近畿","三重縣|三重县|三重県|みえ|Mie","伊勢|伊势|いせ|Ise;鳥羽|鸟羽|とば|Toba;志摩|しま|Shima;鈴鹿|铃鹿|すずか|Suzuka;長島|长岛|ながしま|Nagashima;伊賀|伊贺|Iga"],
  ["JP-25","滋賀","滋賀縣","近畿","滋贺|滋賀縣|滋贺县|滋賀県|滋贺県|しが|Shiga","琵琶湖|びわこ|Biwako|Lake Biwa;大津|おおつ|Otsu;彥根|彦根|ひこね|Hikone;長濱|长滨|長浜|长浜|Nagahama;近江八幡|Omihachiman"],
  ["JP-26","京都","京都府","近畿","京都府|きょうと|Kyoto","嵐山|岚山|あらしやま|Arashiyama;宇治|うじ|Uji;伏見|伏见|ふしみ|Fushimi;祇園|祇园|ぎおん|Gion;天橋立|天桥立|あまのはしだて|Amanohashidate;清水寺|Kiyomizu;金閣寺|金阁寺|Kinkakuji;伊根|Ine;貴船|贵船|Kibune;大原|Ohara"],
  ["JP-27","大阪","大阪府","近畿","大阪府|おおさか|Osaka|Ōsaka","難波|难波|なんば|Namba|Nanba;梅田|うめだ|Umeda;心齋橋|心斋桥|心斎橋|心斎桥|しんさいばし|Shinsaibashi;道頓堀|道顿堀|どうとんぼり|Dotonbori;環球影城|环球影城|ユニバーサル|USJ|Universal Studios Japan|日本環球影城|日本环球影城;關西機場|关西机场|関西空港|關西空港|関空|關空|Kansai Airport|KIX;堺|Sakai City;新世界|Shinsekai;天王寺|Tennoji;萬博|万博|Expo"],
  ["JP-28","兵庫","兵庫縣","近畿","兵库|兵庫縣|兵库县|兵庫県|兵库県|ひょうご|Hyogo","神戶|神户|神戸|こうべ|Kobe;姬路|姫路|ひめじ|Himeji;有馬溫泉|有马温泉|有馬温泉|Arima Onsen|有馬|有马;城崎溫泉|城崎温泉|Kinosaki Onsen|城崎;淡路島|淡路岛|あわじしま|Awaji;寶塚|宝冢|宝塚|Takarazuka;六甲山|Rokko;竹田城|Takeda Castle"],
  ["JP-29","奈良","奈良縣","近畿","奈良縣|奈良县|奈良県|なら|Nara","奈良公園|奈良公园|Nara Park;吉野|よしの|Yoshino;法隆寺|Horyuji;東大寺|东大寺|Todaiji"],
  ["JP-30","和歌山","和歌山縣","近畿","和歌山縣|和歌山县|和歌山県|わかやま|Wakayama","白濱|白滨|白浜|しらはま|Shirahama;高野山|こうやさん|Koyasan;熊野|くまの|Kumano;那智|Nachi;貓站長|猫站长|たま駅長|たま駅长|たま驛長|Kishi"],
  ["JP-31","鳥取","鳥取縣","中國","鸟取|鳥取縣|鸟取县|鳥取県|鸟取県|とっとり|Tottori","鳥取砂丘|鸟取砂丘|Tottori Sand Dunes;米子|よなご|Yonago;境港|さかいみなと|Sakaiminato;大山|Daisen"],
  ["JP-32","島根","島根縣","中國","岛根|島根縣|岛根县|島根県|岛根県|しまね|Shimane","松江|まつえ|Matsue;出雲|出云|いずも|Izumo;石見銀山|石见银山|Iwami Ginzan;隱岐|隐岐|隠岐|Oki"],
  ["JP-33","岡山","岡山縣","中國","冈山|岡山縣|冈山县|岡山県|冈山県|おかやま|Okayama","倉敷|仓敷|くらしき|Kurashiki;後樂園|后乐园|後楽園|后楽园|Korakuen;牛窗|牛窓|Ushimado;吉備津|吉备津|Kibitsu"],
  ["JP-34","廣島","廣島縣","中國","广岛|廣島縣|广岛县|広島県|広岛県|広島|広岛|ひろしま|Hiroshima","宮島|宫岛|みやじま|Miyajima;嚴島|严岛|厳島|厳岛|いつくしま|Itsukushima;尾道|おのみち|Onomichi;吳市|吴市|呉市|Kure;福山|Fukuyama;鞆之浦|鞆の浦|Tomonoura"],
  ["JP-35","山口","山口縣","中國","山口縣|山口县|山口県|やまぐち|Yamaguchi","下關|下关|下関|しものせき|Shimonoseki;角島|角岛|つのしま|Tsunoshima;錦帶橋|锦带桥|錦帯橋|锦帯桥|Kintaikyo;岩國|岩国|Iwakuni;元乃隅|Motonosumi;萩|Hagi City"],
  ["JP-36","德島","德島縣","四國","德岛|德島縣|德岛县|徳島県|徳岛県|徳島|徳岛|とくしま|Tokushima","鳴門|鸣门|なると|Naruto;祖谷|いや|Iya;大步危|大歩危|Oboke"],
  ["JP-37","香川","香川縣","四國","香川縣|香川县|香川県|かがわ|Kagawa","高松|たかまつ|Takamatsu;小豆島|小豆岛|しょうどしま|Shodoshima;直島|直岛|なおしま|Naoshima;琴平|ことひら|Kotohira;金刀比羅宮|金刀比罗宫|Konpira"],
  ["JP-38","愛媛","愛媛縣","四國","爱媛|愛媛縣|爱媛县|愛媛県|爱媛県|えひめ|Ehime","松山|まつやま|Matsuyama;道後溫泉|道后温泉|道後温泉|Dogo Onsen|道後|道后;今治|いまばり|Imabari;內子|内子|Uchiko"],
  ["JP-39","高知","高知縣","四國","高知縣|高知县|高知県|こうち|Kochi","四萬十|四万十|しまんと|Shimanto;桂濱|桂滨|桂浜|Katsurahama;室戶|室户|室戸|Muroto"],
  ["JP-40","福岡","福岡縣","九州","福冈|福岡縣|福冈县|福岡県|福冈県|ふくおか|Fukuoka","博多|はかた|Hakata;天神|てんじん|Tenjin;太宰府|だざいふ|Dazaifu;門司港|门司港|もじこう|Mojiko;北九州|きたきゅうしゅう|Kitakyushu;小倉|小仓|こくら|Kokura;柳川|やながわ|Yanagawa;糸島|糸岛|絲島|いとしま|Itoshima;中洲|Nakasu"],
  ["JP-41","佐賀","佐賀縣","九州","佐贺|佐賀縣|佐贺县|佐賀県|佐贺県|さが|Saga","嬉野|うれしの|Ureshino;唐津|からつ|Karatsu;武雄|たけお|Takeo;有田|ありた|Arita;呼子|Yobuko"],
  ["JP-42","長崎","長崎縣","九州","长崎|長崎縣|长崎县|長崎県|长崎県|ながさき|Nagasaki","豪斯登堡|ハウステンボス|Huis Ten Bosch;佐世保|させぼ|Sasebo;五島|五岛|ごとう|Goto;雲仙|云仙|うんぜん|Unzen;軍艦島|军舰岛|ぐんかんじま|Gunkanjima;平戶|平户|平戸|Hirado;島原|岛原|Shimabara"],
  ["JP-43","熊本","熊本縣","九州","熊本縣|熊本县|熊本県|くまもと|Kumamoto","阿蘇|阿苏|あそ|Aso;黑川溫泉|黑川温泉|黒川温泉|Kurokawa Onsen|黑川|黒川;天草|あまくさ|Amakusa;人吉|Hitoyoshi"],
  ["JP-44","大分","大分縣","九州","大分縣|大分县|大分県|おおいた|Oita","別府|别府|べっぷ|Beppu;由布院|湯布院|汤布院|ゆふいん|Yufuin;九重|Kokonoe;杵築|杵筑|Kitsuki"],
  ["JP-45","宮崎","宮崎縣","九州","宫崎|宮崎縣|宫崎县|宮崎県|宫崎県|みやざき|Miyazaki","高千穗|高千穂|たかちほ|Takachiho;日南|にちなん|Nichinan;青島|青岛|あおしま|Aoshima;鵜戶神宮|鹈户神宫|鵜戸神宮|鹈戸神宫|Udo"],
  ["JP-46","鹿兒島","鹿兒島縣","九州","鹿儿岛|鹿兒島縣|鹿儿岛县|鹿児島県|鹿児岛県|鹿児島|鹿児岛|かごしま|Kagoshima","櫻島|樱岛|桜島|桜岛|さくらじま|Sakurajima;屋久島|屋久岛|やくしま|Yakushima;指宿|いぶすき|Ibusuki;奄美|あまみ|Amami;霧島|雾岛|きりしま|Kirishima;種子島|种子岛|Tanegashima;知覽|知览|知覧|Chiran"],
  ["JP-47","沖繩","沖繩縣","沖繩","冲绳|沖繩縣|冲绳县|沖縄県|冲縄県|沖縄|冲縄|おきなわ|Okinawa","那霸|那覇|なは|Naha;石垣|いしがき|Ishigaki;宮古島|宫古岛|みやこじま|Miyakojima|宮古|宫古;美麗海|美丽海|美ら海|Churaumi;北谷|ちゃたん|Chatan;恩納|恩纳|おんな|Onna;西表島|西表岛|いりおもて|Iriomote;久米島|久米岛|くめじま|Kumejima;竹富|たけとみ|Taketomi;名護|名护|なご|Nago;古宇利|こうり|Kouri;國際通|国际通|国際通り|国际通り|國際通り|Kokusai Street;瀨底|濑底|瀬底|Sesoko;慶良間|庆良间|けらま|Kerama;本部|もとぶ|Motobu"]
];
const G = [
  ["北海道","北海道|ほっかいどう|Hokkaido","JP-01"],
  ["東北","東北|东北|東北地方|东北地方|とうほく|Tohoku","JP-02,JP-03,JP-04,JP-05,JP-06,JP-07"],
  ["關東","關東|关东|関東|関东|関東地方|関东地方|關東地方|かんとう|Kanto","JP-08,JP-09,JP-10,JP-11,JP-12,JP-13,JP-14"],
  ["中部","中部|中部地方|ちゅうぶ|Chubu","JP-15,JP-16,JP-17,JP-18,JP-19,JP-20,JP-21,JP-22,JP-23"],
  ["北陸","北陸|北陆|ほくりく|Hokuriku","JP-15,JP-16,JP-17,JP-18"],
  ["關西","關西|关西|関西|近畿|近畿地方|かんさい|きんき|Kansai|Kinki","JP-24,JP-25,JP-26,JP-27,JP-28,JP-29,JP-30"],
  ["中國地方","中國地方|中国地方|ちゅうごく|Chugoku|山陰|山阴|山陽|山阳|Sanin|Sanyo","JP-31,JP-32,JP-33,JP-34,JP-35"],
  ["四國","四國|四国|しこく|Shikoku","JP-36,JP-37,JP-38,JP-39"],
  ["九州","九州|きゅうしゅう|Kyushu","JP-40,JP-41,JP-42,JP-43,JP-44,JP-45,JP-46"],
  ["沖繩","沖繩|冲绳|沖縄|冲縄|おきなわ|Okinawa|琉球|Ryukyu","JP-47"]
];

// 有細分地區的國家
export const REGION_COUNTRIES = ['TW', 'JP'];
export const hasRegions = cc => REGION_COUNTRIES.includes(cc);

/* 比對用的寫法：全形半形一樣、不分大小寫、片假名當平假名、「臺」當「台」、去掉空白和標點、去掉英文的長音符號 */
export function norm(s) {
  return String(s || '').normalize('NFKC').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[ァ-ヶ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60))
    .replace(/臺/g, '台').replace(/[\s\-_'’‘.,，、。・·()（）「」\/]/g, '');
}
const isLatin = s => /^[a-z0-9]+$/.test(s);

export const REGIONS = R.map(([id, name, full, area]) => ({ id, cc: id.slice(0, 2), name, full, area }));
const byId = new Map(REGIONS.map(r => [r.id, r]));
export const regionById = id => byId.get(id);

// 比對索引：每個名稱一筆 [比對用寫法, 代碼, 選了之後放進城市欄的中文, 是不是景點]
const IDX = [];
R.forEach(([id, name, , , alias, spots]) => {
  [name, ...alias.split('|')].forEach(a => a && IDX.push([norm(a), id, name, false]));
  spots.split(';').filter(Boolean).forEach(sp => { const ns = sp.split('|'); ns.forEach(a => IDX.push([norm(a), id, ns[0], true])); });
});
const GIDX = G.map(([name, alias, ids]) => ({ name, keys: alias.split('|').map(norm), ids: ids.split(',') }));

/* 把城市欄的文字對到地區：完全一樣的名稱優先；不然找文字裡包含的最長名稱（例如「名古屋城」→ 愛知）
   對不到就回傳 null */
export function resolveCity(cc, city) {
  const n = norm(city);
  if (!n || !hasRegions(cc)) return null;
  const pre = cc + '-';
  const exact = IDX.find(e => e[1].startsWith(pre) && e[0] === n && !e[3]) || IDX.find(e => e[1].startsWith(pre) && e[0] === n);
  if (exact) return exact[1];
  let best = null;
  for (const e of IDX) {
    if (!e[1].startsWith(pre) || !n.includes(e[0])) continue;
    if (e[0].length < (isLatin(e[0]) ? 4 : 2)) continue;
    if (!best || e[0].length > best[0].length || (e[0].length === best[0].length && e[1].split('-').length > best[1].split('-').length)) best = e;
  }
  return best ? best[1] : null;
}

/* 一個地點在地圖上的地區代碼：
   - 存了 rid 就直接用
   - 台灣、日本：用城市欄的文字比對；對不到回傳 null（地圖會提示「還沒對上」）
   - 其他國家：整個國家（國家代碼）
   - 「其他國家」：用國家名稱找（countryCode 由地圖提供） */
export function placeRegionId(p, countryCode = () => null) {
  if (!p) return null;
  if (p.rid && (byId.has(p.rid) || !hasRegions(p.country))) return p.rid;
  if (p.country === 'OT') return countryCode(p.countryName) || null;
  if (hasRegions(p.country)) return resolveCity(p.country, p.city);
  return p.country || null;
}

/* 開新旅程時的城市建議：最多 8 個
   回傳 [{ rid, label: 選了之後放進城市欄的中文, sub: 補充說明（縣市全名、地方） }] */
export function suggest(cc, q, max = 8) {
  const n = norm(q);
  if (!n || !hasRegions(cc)) return [];
  const pre = cc + '-';
  const got = new Map();
  const put = (rid, label, spot, score) => {
    const k = rid + '|' + label;
    const o = got.get(k);
    if (!o || score < o.score) got.set(k, { rid, label, spot, score });
  };
  for (const [a, rid, label, spot] of IDX) {
    if (!rid.startsWith(pre)) continue;
    const s = a === n ? 0 : a.startsWith(n) ? 1 : a.includes(n) && n.length >= 2 ? 2 : n.includes(a) && a.length >= (isLatin(a) ? 4 : 2) ? 3 : -1;
    if (s >= 0) put(rid, label, spot, s);
  }
  // 打「關西」「九州」這種地方名稱：列出那個地方的都道府縣
  if (cc === 'JP') GIDX.forEach(g => { if (g.keys.some(k => k === n || (k.startsWith(n) && n.length >= 2))) g.ids.forEach(id => put(id, byId.get(id).name, false, 1.5)); });
  return [...got.values()]
    .sort((a, b) => a.score - b.score || a.spot - b.spot || a.label.length - b.label.length)
    .slice(0, max)
    .map(({ rid, label, spot }) => { const r = byId.get(rid); return { rid, label, sub: spot || label !== r.name ? r.full : (r.area && r.area !== r.name ? r.area + '地方' : (r.full !== r.name ? r.full : '')) }; });
}

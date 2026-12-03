// =========================================================================
// data.js : 定数・DEM標高展開・全国88遺跡・11地方解説・セーブ管理
// =========================================================================
window.JomonData = (() => {
  const WORLD_SIZE = 66000;
  const GIMMICK_CELL = 680;
  const ERA_LIMIT_SEC = 1000;
  const STORAGE_KEY = 'jomon_survivor_v4_100muras';

  // DEM Base64 から 512x512 標高グリッドを展開
  let demGrid = null;
  function ensureDemGrid() {
    if (demGrid) return demGrid;
    if (typeof window === 'undefined') return null;
    const size = window.JOMON_DEM_SIZE || 512;
    const b64 = window.JOMON_DEM_B64 || '';
    if (!b64) return null;
    try {
      const bin = atob(b64);
      const arr = new Uint8Array(size * size);
      for (let i = 0; i < arr.length; i++) {
        arr[i] = i < bin.length ? bin.charCodeAt(i) : 0;
      }
      demGrid = { size, arr };
    } catch (_) {
      demGrid = null;
    }
    return demGrid;
  }

  if (typeof window !== 'undefined' && typeof window.getRealJapanElevation !== 'function') {
    window.getRealJapanElevation = (nx, ny) => {
      const g = ensureDemGrid();
      if (!g) return 0.20;
      const cx = Math.max(0, Math.min(g.size - 1, Math.floor(nx * g.size)));
      const cy = Math.max(0, Math.min(g.size - 1, Math.floor(ny * g.size)));
      return g.arr[cy * g.size + cx] / 255;
    };
  }

  const REGION_LORE = {
    '北海道': {
      title: '周堤墓と北の海洋漁労文化',
      desc: 'サケ漁や噴火湾・オホーツク海のクジラ・海獣漁で定住が発展。大きな土盛りで囲んだ集団墓「周堤墓」や漆工芸が栄え、海峡を越えて本州とも交易しました。'
    },
    '東北': {
      title: '巨大集落と遮光器土偶の都',
      desc: '三内丸山などの巨大集落や大湯・伊勢堂岱の環状列石が発展。晩期には精緻な「亀ヶ岡式土器」や「遮光器土偶」、美しい赤漆器を生み出しました。'
    },
    '関東': {
      title: '奥東京湾と日本最大級の貝塚群',
      desc: '縄文海進で内陸まで海が広がり、加曽利貝塚など日本最大級の馬蹄形・環状貝塚が密集。立体的な「勝坂式土器」や精巧な耳飾り文化も栄えました。'
    },
    '北陸': {
      title: '火焔型土器とヒスイ交易圏',
      desc: '豪雪の信濃川流域で炎が渦巻く「火焔型土器」が誕生。糸魚川産のヒスイ加工工房が栄え、丸木舟による日本海交易で列島各地へ大珠を届けました。'
    },
    '中部': {
      title: '黒曜石鉱山と土偶の祈り',
      desc: '霧ヶ峰・星ヶ塔の黒曜石採掘と広域交易が発達。八ヶ岳山麓や甲府盆地では堅果類の貯蔵技術とともに、「縄文のビーナス」など豊かな土偶文化が花開きました。'
    },
    '東海': {
      title: '貝輪と縄文犬埋葬の沿岸文化',
      desc: '黒潮の海と浜名湖・伊勢湾の汽水域で漁労・貝採集が発達。イモガイ等の「貝輪」づくりや抜歯風習、狩猟の相棒である縄文犬を丁寧に埋葬する文化が残ります。'
    },
    '近畿': {
      title: '古琵琶湖と東西文化の交差点',
      desc: '琵琶湖の湖底貝塚やトチノキ加工場が発達し、東日本と西日本の縄文文化が交差する回廊となりました。晩期には東北の亀ヶ岡式土器まで運び込まれています。'
    },
    '中国': {
      title: '瀬戸内の海と渓谷岩陰の暮らし',
      desc: '穏やかな瀬戸内海の貝塚・丸木舟交易と、山陰の古湾ラグーン漁労が発達。中国山地の帝釈峡では岩陰を住まいとする狩猟採集生活が長く受け継がれました。'
    },
    '四国': {
      title: '黒潮漁労と女神線刻礫の聖地',
      desc: '黒潮がぶつかる南西部のリアス式海岸で外洋漁労と貝塚が発展。四国山地の渓谷・上黒岩岩陰では、日本最古級の女神線刻礫が祈りの対象として残されました。'
    },
    '九州': {
      title: '最古級の定住とアカホヤ後の再生',
      desc: '上野原など日本最古級の定住集落が栄えるも、鬼界アカホヤ大噴火で打撃を受け再起。晩期の北部九州・菜畑では大陸から最初の水田稲作を受け入れました。'
    },
    '沖縄': {
      title: 'サンゴ礁漁労と「貝の道」交易',
      desc: 'サンゴ礁に囲まれた南島独自の土器文化と漁労が発展。ゴホウラなど大型の貝殻は「貝の道」を通じて九州・本州へ運ばれ、列島の装飾文化を支えました。'
    }
  };

  const REGION_BONUSES = {
    '北海道': { equipId: 'boots', bonusMax: 2, label: '編布の履物 最大Lv.7' },
    '東北': { equipId: 'spear', bonusMax: 2, label: '黒曜石の槍 最大Lv.7' },
    '関東': { equipId: 'mask', bonusMax: 2, label: '縄文の土面 最大Lv.7' },
    '北陸': { equipId: 'doki', bonusMax: 2, label: '回転する縄文土器 最大Lv.7' },
    '中部': { equipId: 'axe', bonusMax: 2, label: '磨製石斧 最大Lv.7' },
    '東海': { equipId: 'dog', bonusMax: 2, label: '相棒の縄文犬 最大Lv.7' },
    '近畿': { equipId: 'acorn', bonusMax: 2, label: 'ドングリ団子 最大Lv.7' },
    '中国': { equipId: 'bow', bonusMax: 2, label: '鹿角の弓 最大Lv.7' },
    '四国': { equipId: 'armor', bonusMax: 2, label: '獣皮の胸当て 最大Lv.7' },
    '九州': { equipId: 'sword', bonusMax: 2, label: '祭祀の石剣 最大Lv.7' },
    '沖縄': { equipId: 'canoe_gear', bonusMax: 2, label: '携帯丸木船 最大Lv.7' }
  };

  function getMuraGroupRegion(mura) {
    if (!mura || !mura.region) return 'その他';
    const idx = mura.region.indexOf('（');
    return idx !== -1 ? mura.region.slice(0, idx) : mura.region;
  }

  // 全国88遺跡データ
  const FALLBACK_MURAS = [
    // --- 北海道 (8) ---
    { id: 'tokoro', name: '常呂川河口ムラ', region: '北海道（北見市）', nx: 0.78841, ny: 0.22852, appearSec: 120, endSec: 9999, landmark: 'shell_mound', desc: 'オホーツク海沿岸に数百の竪穴住居跡群が密集する北東の拠点ムラ。' },
    { id: 'higashikushiro', name: '東釧路貝塚ムラ', region: '北海道（釧路市）', nx: 0.80013, ny: 0.26888, appearSec: 200, endSec: 460, landmark: 'shell_mound', desc: '縄文海進期の古釧路湾を望む台地に築かれた道東最大の貝塚ムラ。' },
    { id: 'kiusu', name: 'キウス周堤墓ムラ', region: '北海道（千歳市）', nx: 0.70536, ny: 0.27261, appearSec: 580, endSec: 9999, landmark: 'stone_circle', desc: '巨大なドーナツ状の土盛り墓群が並ぶ神聖なムラ。' },
    { id: 'yukanboshi', name: 'ユカンボシムラ', region: '北海道（恵庭市）', nx: 0.69786, ny: 0.26961, appearSec: 150, endSec: 9999, landmark: 'pit_village', desc: '石狩低地帯の河川沿いでサケ漁と交易が栄えた内陸ムラ。' },
    { id: 'shizukawa', name: '静川ムラ', region: '北海道（苫小牧市）', nx: 0.70638, ny: 0.2793, appearSec: 560, endSec: 9999, landmark: 'stone_circle', desc: '勇払原野の台地に環状土籬と水場遺構を構えた道央南部のムラ。' },
    { id: 'kitakogane', name: '北黄金ムラ', region: '北海道（伊達市）', nx: 0.67643, ny: 0.28971, appearSec: 100, endSec: 9999, landmark: 'shell_mound', desc: '噴火湾を望む水場の祭祀場と貝塚が共生した祈りのムラ。' },
    { id: 'irie', name: '入江・高砂ムラ', region: '北海道（洞爺湖町）', nx: 0.66992, ny: 0.2832, appearSec: 150, endSec: 9999, landmark: 'shell_mound', desc: '噴火湾の恵みを受け、装身具や抜歯風習が発達した海辺のムラ。' },
    { id: 'kakinoshima', name: '垣ノ島ムラ', region: '北海道（函館市）', nx: 0.67686, ny: 0.30614, appearSec: 80, endSec: 9999, landmark: 'pit_village', desc: '太平洋岸の段丘上に大規模な盛り土遺構とクジラ漁の文化を持つ北の拠点ムラ。' },
    { id: 'kunashiri_tomari', name: '国後・泊ムラ', region: '北海道（国後島）', nx: 0.84821, ny: 0.23393, appearSec: 180, endSec: 9999, landmark: 'shell_mound', desc: '根室海峡を越えた国後島の南端でオホーツク海と親潮の海獣漁を営んだ北方のムラ。' },
    { id: 'etorofu_shana', name: '択捉・紗那ムラ', region: '北海道（択捉島）', nx: 0.92429, ny: 0.18857, appearSec: 200, endSec: 9999, landmark: 'pit_village', desc: '千島列島の入り口・択捉島で北海道系縄文土器と北の交易を担った最北東のムラ。' },
    { id: 'pirochi', name: '樺太・広地（ピロチ）ムラ', region: '北海道（樺太南西岸）', nx: 0.71714, ny: 0.16250, appearSec: 120, endSec: 9999, landmark: 'pit_village', desc: '宗谷海峡の北・樺太南西岸で北海道系縄文土器や白滝産黒曜石が行き交った北方のムラ。' },
    { id: 'susuya', name: '樺太・鈴谷貝塚ムラ', region: '北海道（樺太・亜庭湾）', nx: 0.74107, ny: 0.13750, appearSec: 560, endSec: 9999, landmark: 'shell_mound', desc: '樺太南部の亜庭湾で北海道の縄文文化と北方海洋漁労が交わった北方の大貝塚ムラ。' },

    // --- 東北 (19) ---
    { id: 'odai', name: '大平山元Iムラ', region: '東北（青森県外ヶ浜町）', nx: 0.66271, ny: 0.33693, appearSec: 0, endSec: 9999, landmark: 'pit_village', desc: '津軽海峡を望む約1万6500年前の原点となるムラ。' },
    { id: 'chojakubo', name: '長者久保ムラ', region: '東北（青森県東北町）', nx: 0.68286, ny: 0.35661, appearSec: 0, endSec: 9999, landmark: 'pit_village', desc: '小川原湖のほとりで旧石器終末から縄文草創期への架け橋となった丸ノミ形石斧のムラ。' },
    { id: 'sannai', name: '三内丸山ムラ', region: '東北（青森県青森市）', nx: 0.66775, ny: 0.34603, appearSec: 200, endSec: 620, landmark: 'pillar_tower', desc: '陸奥湾に面し、大型掘立柱建物とクリ林を誇った巨大集落。' },
    { id: 'kamegaoka', name: '亀ヶ岡ムラ', region: '東北（青森県つがる市）', nx: 0.6543, ny: 0.3431, appearSec: 720, endSec: 9999, landmark: 'dogu_shrine', desc: '日本海側の十三湖・岩木川流域で遮光器土偶を生んだ祭祀の中心地。' },
    { id: 'kamegaoka_late', name: '是川中居ムラ', region: '東北（青森県八戸市）', nx: 0.696, ny: 0.35807, appearSec: 760, endSec: 9999, landmark: 'dogu_shrine', desc: '太平洋側の新井田川流域で美しい赤漆器を生み出した晩期ムラ。' },
    { id: 'oyu', name: '大湯環状列石ムラ', region: '東北（秋田県鹿角市）', nx: 0.67157, ny: 0.36532, appearSec: 560, endSec: 9999, landmark: 'stone_circle', desc: '内陸盆地で日時計状組石を中心とする巨大ストーンサークルを築いたムラ。' },
    { id: 'isedotai', name: '伊勢堂岱ムラ', region: '東北（秋田県北秋田市）', nx: 0.65507, ny: 0.36782, appearSec: 560, endSec: 9999, landmark: 'stone_circle', desc: '米代川流域の台地に4つの環状列石を配置した祖霊祭祀の聖地。' },
    { id: 'goshono', name: '御所野ムラ', region: '東北（岩手県一戸町）', nx: 0.6895, ny: 0.36793, appearSec: 320, endSec: 9999, landmark: 'pit_village', desc: '馬淵川沿いの台地に土屋根の竪穴住居が並ぶ森の定住ムラ。' },
    { id: 'misakiyama', name: '三崎山ムラ', region: '東北（山形県遊佐町）', nx: 0.63836, ny: 0.4065, appearSec: 180, endSec: 9999, landmark: 'jade_workshop', desc: '日本海と鳥海山の狭間で黒曜石や硬玉の交易ルートを担ったムラ。' },
    { id: 'jaoudo', name: '蛇王洞洞窟ムラ', region: '東北（岩手県住田町）', nx: 0.69636, ny: 0.40161, appearSec: 0, endSec: 9999, landmark: 'cave_shelter', desc: '北上山地の石灰岩洞窟で草創期から狩猟生活を営んだ山あいの岩陰ムラ。' },
    { id: 'obora', name: '大洞貝塚ムラ', region: '東北（岩手県大船渡市）', nx: 0.70443, ny: 0.4085, appearSec: 760, endSec: 9999, landmark: 'shell_mound', desc: 'リアス式海岸の入り江で精巧な大洞式土器文化を生み出した晩期ムラ。' },
    { id: 'nishinomae', name: '西ノ前ムラ', region: '東北（山形県舟形町）', nx: 0.654, ny: 0.42196, appearSec: 340, endSec: 9999, landmark: 'dogu_shrine', desc: '最上川流域で八頭身の美しい「縄文の女神」土偶を祀ったムラ。' },
    { id: 'kaitori', name: '貝鳥貝塚ムラ', region: '東北（岩手県一関市）', nx: 0.68671, ny: 0.41564, appearSec: 200, endSec: 460, landmark: 'shell_mound', desc: '縄文海進で内陸まで入り込んだ古北上湾に面した淡水・汽水貝塚ムラ。' },
    { id: 'satohama', name: '里浜ムラ', region: '東北（宮城県東松島市）', nx: 0.68424, ny: 0.43164, appearSec: 150, endSec: 9999, landmark: 'shell_mound', desc: '松島湾の島々に抱かれた列島最大級の貝塚ムラ。' },
    { id: 'hinata', name: '日向洞窟ムラ', region: '東北（山形県高畠町）', nx: 0.65586, ny: 0.44286, appearSec: 0, endSec: 9999, landmark: 'cave_shelter', desc: '置賜盆地東縁の岩陰で草創期の隆起線文・爪形文土器を残した最古級のムラ。' },
    { id: 'oshidashi', name: '押出ムラ', region: '東北（山形県高畠町）', nx: 0.64875, ny: 0.44671, appearSec: 680, endSec: 9999, landmark: 'dogu_shrine', desc: '置賜盆地の湿地帯で鮮やかな赤と黒の漆塗り土器が眠っていたムラ。' },
    { id: 'tokoyo', name: '常世ムラ', region: '東北（福島県西会津町）', nx: 0.63636, ny: 0.45411, appearSec: 30, endSec: 9999, landmark: 'pit_village', desc: '阿賀川流域の河岸段丘で草創期の微隆起線文土器と石鏃を育んだ会津のムラ。' },
    { id: 'miyahata', name: '宮畑ムラ', region: '東北（福島県福島市）', nx: 0.66078, ny: 0.45421, appearSec: 340, endSec: 9999, landmark: 'pillar_tower', desc: '福島盆地の阿武隈川沿いで巨大な掘立柱建物が立ち並んだムラ。' },
    { id: 'terawaki', name: '寺脇貝塚ムラ', region: '東北（福島県いわき市）', nx: 0.67383, ny: 0.48242, appearSec: 180, endSec: 9999, landmark: 'shell_mound', desc: '太平洋の黒潮と親潮が交わる岬で外洋漁労が栄えた沿岸ムラ。' },

    // --- 関東 (15) ---
    { id: 'oyaji', name: '大谷寺洞穴ムラ', region: '関東（栃木県宇都宮市）', nx: 0.63936, ny: 0.49386, appearSec: 20, endSec: 9999, landmark: 'cave_shelter', desc: '大谷石の岩陰・洞穴で草創期〜早期の土器と暮らしを残した北関東のムラ。' },
    { id: 'nishishikada', name: '西鹿田中島ムラ', region: '関東（群馬県みどり市）', nx: 0.61536, ny: 0.50136, appearSec: 0, endSec: 9999, landmark: 'pit_village', desc: '渡良瀬川流域の段丘で草創期の隆起線文土器と石鏃を育んだ北関東の拠点ムラ。' },
    { id: 'teranohigashi', name: '寺野東ムラ', region: '関東（栃木県小山市）', nx: 0.63864, ny: 0.506, appearSec: 560, endSec: 9999, landmark: 'stone_circle', desc: '北関東の台地に巨大な環状盛土遺構と水場遺構を築いた祭祀ムラ。' },
    { id: 'ogushi', name: '大串貝塚ムラ', region: '関東（茨城県水戸市）', nx: 0.66081, ny: 0.50586, appearSec: 160, endSec: 9999, landmark: 'shell_mound', desc: '太平洋と涸沼を望む巨人伝説「ダイダラボッチ」の舞台ムラ。' },
    { id: 'kayano', name: '茅野ムラ', region: '関東（群馬県榛東村）', nx: 0.60614, ny: 0.50207, appearSec: 760, endSec: 9999, landmark: 'dogu_shrine', desc: '榛名山麓の扇状地で耳飾り工房が栄えた晩期の装身具ムラ。' },
    { id: 'kurohama', name: '黒浜貝塚ムラ', region: '関東（埼玉県蓮田市）', nx: 0.63086, ny: 0.51758, appearSec: 200, endSec: 460, landmark: 'shell_mound', desc: '奥東京湾の入り江に面し、繊維土器の標式となった海進期のムラ。' },
    { id: 'mizuko', name: '水子貝塚ムラ', region: '関東（埼玉県富士見市）', nx: 0.62586, ny: 0.52236, appearSec: 200, endSec: 460, landmark: 'shell_mound', desc: '縄文海進で奥深くまで入り込んだ奥東京湾のほとりの環状貝塚ムラ。' },
    { id: 'okadaira', name: '陸平貝塚ムラ', region: '関東（茨城県美浦村）', nx: 0.65299, ny: 0.51758, appearSec: 200, endSec: 460, landmark: 'shell_mound', desc: '香取海（古霞ヶ浦）の半島に築かれた日本考古学発祥地のひとつ。' },
    { id: 'ubayama', name: '姥山貝塚ムラ', region: '関東（千葉県市川市）', nx: 0.64128, ny: 0.52539, appearSec: 560, endSec: 9999, landmark: 'shell_mound', desc: '東京湾最奥部の東岸台地に広がる大規模集落ムラ。' },
    { id: 'inokashira', name: '井草・井の頭ムラ', region: '関東（東京都三鷹市）', nx: 0.62764, ny: 0.5286, appearSec: 0, endSec: 9999, landmark: 'pit_village', desc: '武蔵野台地の湧水池（井の頭池）のほとりに定住した草創期〜中期のムラ。' },
    { id: 'hanamiyama', name: '花見山ムラ', region: '関東（神奈川県横浜市）', nx: 0.62661, ny: 0.53511, appearSec: 0, endSec: 9999, landmark: 'pit_village', desc: '鶴見川流域の台地で草創期の隆起線文土器と竪穴住居群が営まれた南関東のムラ。' },
    { id: 'kasori', name: '加曽利貝塚ムラ', region: '関東（千葉県千葉市）', nx: 0.64875, ny: 0.53132, appearSec: 180, endSec: 9999, landmark: 'shell_mound', desc: '東京湾東岸の台地に南北2つの馬蹄形貝塚が連結した日本最大級のムラ。' },
    { id: 'omori', name: '大森貝塚ムラ', region: '関東（東京都品川区）', nx: 0.63346, ny: 0.5293, appearSec: 560, endSec: 9999, landmark: 'shell_mound', desc: '東京湾西岸の崖線に位置し、日本考古学の原点となった海辺のムラ。' },
    { id: 'katsusaka', name: '勝坂ムラ', region: '関東（神奈川県相模原市）', nx: 0.62093, ny: 0.53529, appearSec: 320, endSec: 9999, landmark: 'flame_pottery', desc: '相模川中流の段丘上で立体的な顔面把手付き土器を生んだムラ。' },
    { id: 'natsushima', name: '夏島貝塚ムラ', region: '関東（神奈川県横須賀市）', nx: 0.62956, ny: 0.54232, appearSec: 80, endSec: 9999, landmark: 'shell_mound', desc: '三浦半島・東京湾口の島に築かれた最古級の海洋貝塚ムラ。' },
    { id: 'kozushima', name: '神津島・砂糠崎ムラ', region: '関東（東京都神津島村）', nx: 0.61214, ny: 0.58179, appearSec: 0, endSec: 9999, landmark: 'obsidian_mine', desc: '荒波の伊豆諸島を越え、旧石器〜縄文期を通じて本州へ黒曜石を届けた伝説の離島ムラ。' },
    { id: 'kurawa', name: '八丈島・倉輪ムラ', region: '関東（東京都八丈町）', nx: 0.63536, ny: 0.62107, appearSec: 200, endSec: 9999, landmark: 'pit_village', desc: '黒潮の荒波を越えた八丈島の南部で、本州の土器や神津島産黒曜石が出土した外洋のムラ。' },

    // --- 北陸 (10) ---
    { id: 'motoyashiki', name: '元屋敷ムラ', region: '北陸（新潟県村上市）', nx: 0.62586, ny: 0.43722, appearSec: 760, endSec: 9999, landmark: 'dogu_shrine', desc: '三面川流域の段丘上で美しい石製装身具や漆製品を育んだ北越後の晩期拠点ムラ。' },
    { id: 'umataka', name: '馬高ムラ', region: '北陸（新潟県長岡市）', nx: 0.59922, ny: 0.46635, appearSec: 320, endSec: 9999, landmark: 'flame_pottery', desc: '信濃川中流域で燃え上がる炎の「火焔型土器」を生んだムラ。' },
    { id: 'sasayama', name: '笹山ムラ', region: '北陸（新潟県十日町市）', nx: 0.5985, ny: 0.47636, appearSec: 320, endSec: 9999, landmark: 'flame_pottery', desc: '豪雪の魚沼盆地で国宝・火焔型土器が眠っていたムラ。' },
    { id: 'nagatake', name: '長竹ムラ', region: '北陸（新潟県上越市）', nx: 0.58029, ny: 0.47922, appearSec: 320, endSec: 9999, landmark: 'jade_workshop', desc: '頸城平野の丘陵でヒスイ原石の加工と日本海交易を担ったムラ。' },
    { id: 'sakai_a', name: '境Aムラ', region: '北陸（富山県朝日町）', nx: 0.55986, ny: 0.48486, appearSec: 320, endSec: 9999, landmark: 'jade_workshop', desc: 'ヒスイ海岸と北アルプスの麓で硬玉製大珠を作った工房ムラ。' },
    { id: 'fudodo', name: '不動堂ムラ', region: '北陸（富山県朝日町）', nx: 0.55311, ny: 0.48711, appearSec: 340, endSec: 9999, landmark: 'pillar_tower', desc: '長大な大型竪穴住居が集まる黒部川扇状地の拠点ムラ。' },
    { id: 'mawaki', name: '真脇ムラ', region: '北陸（石川県能登町）', nx: 0.54354, ny: 0.47016, appearSec: 120, endSec: 9999, landmark: 'pillar_tower', desc: '能登半島の富山湾側に面し、イルカ漁と巨大木柱列が栄えた海洋ムラ。' },
    { id: 'chikamori', name: 'チカモリムラ', region: '北陸（石川県金沢市）', nx: 0.52279, ny: 0.49805, appearSec: 720, endSec: 9999, landmark: 'pillar_tower', desc: '日本海側の手取川扇状地に巨木のウッドサークルを築いたムラ。' },
    { id: 'kusoogi', name: '糞置ムラ', region: '北陸（福井県福井市）', nx: 0.50936, ny: 0.51686, appearSec: 560, endSec: 9999, landmark: 'pit_village', desc: '越前平野の丘陵麓で北陸と近畿の土器文化が交差したムラ。' },
    { id: 'torihama', name: '鳥浜貝塚ムラ', region: '北陸（福井県若狭町）', nx: 0.49678, ny: 0.53411, appearSec: 80, endSec: 9999, landmark: 'canoe_dock', desc: '若狭湾の入り江と三方五湖に面し、丸木舟や赤漆器が残る水辺のムラ。' },
    { id: 'sado_choja', name: '佐渡・長者ヶ平ムラ', region: '北陸（新潟県佐渡市）', nx: 0.58143, ny: 0.45286, appearSec: 320, endSec: 9999, landmark: 'jade_workshop', desc: '日本海の離島・佐渡の小木半島でヒスイや石器の日本海交易を支えた大型集落ムラ。' },

    // --- 中部 (9) ---
    { id: 'togariishi', name: '尖石ムラ', region: '中部（長野県茅野市）', nx: 0.57861, ny: 0.51561, appearSec: 320, endSec: 9999, landmark: 'dogu_shrine', desc: '八ヶ岳山麓の高原で国宝「縄文のビーナス」を生んだ内陸のムラ。' },
    { id: 'hoshigato', name: '星ヶ塔ムラ', region: '中部（長野県下諏訪町）', nx: 0.57336, ny: 0.51111, appearSec: 0, endSec: 9999, landmark: 'obsidian_mine', desc: '霧ヶ峰の黒曜石鉱山で大規模な採掘坑を掘った石器工房のムラ。' },
    { id: 'mikoshiba', name: '神子柴ムラ', region: '中部（長野県南箕輪村）', nx: 0.56736, ny: 0.52236, appearSec: 0, endSec: 9999, landmark: 'pit_village', desc: '伊那谷で旧石器終末〜草創期初頭の大型磨製石斧と尖頭器を残したムラ。' },
    { id: 'yanagimata', name: '柳又ムラ', region: '中部（長野県木曽町）', nx: 0.55986, ny: 0.52011, appearSec: 20, endSec: 9999, landmark: 'pit_village', desc: '開田高原の冷涼な大地で有舌尖頭器と隆起線文土器を携えて暮らした山岳ムラ。' },
    { id: 'kugou', name: '九合洞窟ムラ', region: '中部（岐阜県山県市）', nx: 0.52911, ny: 0.53436, appearSec: 0, endSec: 9999, landmark: 'cave_shelter', desc: '長良川水系の石灰岩洞窟で草創期の隆起線文土器と狩猟具を残した岩陰ムラ。' },
    { id: 'donoue', name: '堂之上ムラ', region: '中部（岐阜県高山市）', nx: 0.54579, ny: 0.51564, appearSec: 240, endSec: 9999, landmark: 'pit_village', desc: '飛騨山脈の盆地でトチノキやクリの貯蔵穴群を築いた山岳ムラ。' },
    { id: 'shakado', name: '釈迦堂ムラ', region: '中部（山梨県笛吹市）', nx: 0.59593, ny: 0.53022, appearSec: 320, endSec: 9999, landmark: 'dogu_shrine', desc: '甲府盆地を見下ろす扇状地で1,116点の土偶が祈られた祭祀ムラ。' },
    { id: 'tonai', name: '藤内ムラ', region: '中部（長野県富士見町）', nx: 0.58386, ny: 0.52011, appearSec: 340, endSec: 9999, landmark: 'flame_pottery', desc: '蛇やカエルが躍動する藤内式土器や精巧な「水煙文土器」を生んだ山麓のムラ。' },
    { id: 'kinsei', name: '金生ムラ', region: '中部（山梨県北杜市）', nx: 0.58911, ny: 0.52461, appearSec: 600, endSec: 9999, landmark: 'stone_circle', desc: '八ヶ岳南麓に築かれた日本最大級の配石遺構と中空土偶が出土した祭祀の聖地。' },

    // --- 東海 (3) ---
    { id: 'yasumiba', name: '休場ムラ', region: '東海（静岡県沼津市）', nx: 0.60222, ny: 0.54778, appearSec: 140, endSec: 9999, landmark: 'pit_village', desc: '愛鷹山麓から駿河湾を見下ろし、富士山麓の狩猟と黒曜石交易を支えたムラ。' },
    { id: 'shijimizuka', name: '蜆塚ムラ', region: '東海（静岡県浜松市）', nx: 0.56079, ny: 0.56371, appearSec: 560, endSec: 9999, landmark: 'shell_mound', desc: '遠州灘と浜名湖の汽水域に面し、貝輪文化が栄えた沿岸ムラ。' },
    { id: 'ikawazu', name: '伊川津ムラ', region: '東海（愛知県田原市）', nx: 0.54232, ny: 0.56576, appearSec: 760, endSec: 9999, landmark: 'shell_mound', desc: '渥美半島で抜歯風習と埋葬された縄文犬が見つかった晩期の大貝塚ムラ。' },

    // --- 近畿 (5) ---
    { id: 'awazu', name: '粟津湖底ムラ', region: '近畿（滋賀県大津市）', nx: 0.49629, ny: 0.55386, appearSec: 200, endSec: 460, landmark: 'shell_mound', desc: '琵琶湖の南岸に栄え、湖底に貝塚とトチノキ加工場を残した水郷ムラ。' },
    { id: 'tenpaku', name: '天白ムラ', region: '近畿（三重県松阪市）', nx: 0.51636, ny: 0.56661, appearSec: 760, endSec: 9999, landmark: 'stone_circle', desc: '伊勢湾西岸の台地で大規模な配石遺構と祭祀場が営まれた晩期ムラ。' },
    { id: 'makimuku_pre', name: '橿原ムラ', region: '近畿（奈良県橿原市）', nx: 0.49243, ny: 0.57193, appearSec: 760, endSec: 9999, landmark: 'dogu_shrine', desc: '奈良盆地で東北の亀ヶ岡式土器まで運び込まれた交易交差点ムラ。' },
    { id: 'kozanji', name: '高山寺貝塚ムラ', region: '近畿（和歌山県田辺市）', nx: 0.47852, ny: 0.59831, appearSec: 100, endSec: 9999, landmark: 'shell_mound', desc: '紀伊半島南西岸の黒潮に洗われる入江で押型文土器を生んだムラ。' },
    { id: 'otaesan', name: '大歳山ムラ', region: '近畿（兵庫県神戸市）', nx: 0.46575, ny: 0.56556, appearSec: 160, endSec: 9999, landmark: 'pit_village', desc: '明石海峡を望む台地で瀬戸内海と近畿を結んだ海辺のムラ。' },

    // --- 中国 (9) ---
    { id: 'megumi', name: '目久美ムラ', region: '中国（鳥取県米子市）', nx: 0.40507, ny: 0.5385, appearSec: 200, endSec: 460, landmark: 'shell_mound', desc: '中海・弓ヶ浜の砂州とラグーンに面した山陰の低湿地ムラ。' },
    { id: 'satakobu', name: '佐太講武貝塚ムラ', region: '中国（島根県松江市）', nx: 0.39258, ny: 0.53451, appearSec: 200, endSec: 460, landmark: 'shell_mound', desc: '古宍道湾のほとりで日本海の漁労と丸木舟交易が栄えたムラ。' },
    { id: 'kadota', name: '門田貝塚ムラ', region: '中国（岡山県瀬戸内市）', nx: 0.43611, ny: 0.56436, appearSec: 180, endSec: 9999, landmark: 'shell_mound', desc: '瀬戸内海の穏やかな多島海を丸木舟で行き交う海辺のムラ。' },
    { id: 'taishakukyo', name: '帝釈峡馬渡ムラ', region: '中国（広島県庄原市）', nx: 0.40086, ny: 0.56028, appearSec: 0, endSec: 9999, landmark: 'cave_shelter', desc: '中国山地の深い石灰岩渓谷の岩陰を住まいとした狩人のムラ。' },
    { id: 'kanmuri', name: '冠ムラ', region: '中国（広島県廿日市市）', nx: 0.37911, ny: 0.56736, appearSec: 0, endSec: 9999, landmark: 'pit_village', desc: '冠高原の安山岩原産地で旧石器〜草創期の石器作りが栄えた西中国山地のムラ。' },
    { id: 'asanebana', name: '朝寝鼻貝塚ムラ', region: '中国（岡山県岡山市）', nx: 0.42904, ny: 0.56836, appearSec: 130, endSec: 9999, landmark: 'shell_mound', desc: '古児島湾に面した早期〜前期の貝塚。海進期の瀬戸内沿岸における貝採集の拠点。' },
    { id: 'washuzan', name: '鷲羽山ムラ', region: '中国（岡山県倉敷市）', nx: 0.41732, ny: 0.57617, appearSec: 20, endSec: 9999, landmark: 'pit_village', desc: '瀬戸内海を見下ろす丘陵で旧石器終末〜草創期の石器文化を伝えたムラ。' },
    { id: 'tsukumo', name: '津雲貝塚ムラ', region: '中国（岡山県笠岡市）', nx: 0.42122, ny: 0.56966, appearSec: 600, endSec: 9999, landmark: 'shell_mound', desc: '170体以上の埋葬人骨と貝輪・鹿角製装身具が出土した瀬戸内海屈指の大規模貝塚。' },
    { id: 'nishikawatsu', name: '西川津ムラ', region: '中国（島根県松江市）', nx: 0.39786, ny: 0.53811, appearSec: 220, endSec: 9999, landmark: 'canoe_dock', desc: '古宍道湾の低湿地から多数の木製品や丸木舟関連遺物・ヒスイが出土した拠点。' },

    // --- 四国 (6) ---
    { id: 'kamikuroiwa', name: '上黒岩岩陰ムラ', region: '四国（愛媛県久万高原町）', nx: 0.39271, ny: 0.604, appearSec: 0, endSec: 9999, landmark: 'cave_shelter', desc: '四国山地の渓谷の岩陰に女神の線刻礫を残した聖なるムラ。' },
    { id: 'fudogaiwaya', name: '不動ガ岩屋洞窟ムラ', region: '四国（高知県佐川町）', nx: 0.39036, ny: 0.61686, appearSec: 0, endSec: 9999, landmark: 'cave_shelter', desc: '佐川盆地を見下ろす石灰岩洞窟で草創期の隆起線文土器を残した四国の最古級ムラ。' },
    { id: 'sukumo', name: '宿毛貝塚ムラ', region: '四国（高知県宿毛市）', nx: 0.38257, ny: 0.62743, appearSec: 560, endSec: 9999, landmark: 'shell_mound', desc: '豊後水道と黒潮がぶつかる四国南西端の海洋貝塚ムラ。' },
    { id: 'hirajo', name: '平城貝塚ムラ', region: '四国（愛媛県愛南町）', nx: 0.37686, ny: 0.61836, appearSec: 240, endSec: 9999, landmark: 'shell_mound', desc: '宇和海のリアス海岸に位置し、九州系と瀬戸内系の土器が交わった西日本屈指の貝塚。' },
    { id: 'itoku', name: '居徳ムラ', region: '四国（高知県土佐市）', nx: 0.4069, ny: 0.61003, appearSec: 600, endSec: 9999, landmark: 'pit_village', desc: '土佐湾沿岸の低湿地遺跡群。黒潮の海洋漁労と森林資源利用を伝える南四国の拠点。' },
    { id: 'yano', name: '矢野ムラ', region: '四国（徳島県徳島市）', nx: 0.44596, ny: 0.58789, appearSec: 640, endSec: 9999, landmark: 'pit_village', desc: '吉野川下流域に広がる大規模集落。紀伊水道を越えて近畿と結ばれた東四国の要衝。' },

    // --- 九州 (14) ---
    { id: 'sojiyama', name: '掃除山ムラ', region: '九州（鹿児島県鹿児島市）', nx: 0.30936, ny: 0.67686, appearSec: 0, endSec: 9999, landmark: 'pit_village', desc: '南九州の台地で日本最古級の竪穴住居と定住生活を切り拓いた草創期のムラ。' },
    { id: 'yamaga', name: '山鹿貝塚ムラ', region: '九州（福岡県芦屋町）', nx: 0.31185, ny: 0.5918, appearSec: 760, endSec: 9999, landmark: 'shell_mound', desc: '響灘に面した砂丘上で豪華な貝輪やサメ歯装身具を纏った人々のムラ。' },
    { id: 'nabatake', name: '菜畑ムラ', region: '九州（佐賀県唐津市）', nx: 0.2832, ny: 0.60872, appearSec: 760, endSec: 9999, landmark: 'rice_dawn', desc: '玄界灘に面し、大陸から最初の水田稲作が伝わった歴史の転換点ムラ。' },
    { id: 'satotabaru', name: '里田原ムラ', region: '九州（長崎県平戸市）', nx: 0.271, ny: 0.61278, appearSec: 600, endSec: 9999, landmark: 'pit_village', desc: '北松浦半島の低湿地で木製農具や石器が豊富に残った西海のムラ。' },
    { id: 'higashimyo', name: '東名ムラ', region: '九州（佐賀県佐賀市）', nx: 0.29753, ny: 0.61263, appearSec: 200, endSec: 460, landmark: 'shell_mound', desc: '有明海の最奥部で日本最古級の編み籠が奇跡的に残った湿地ムラ。' },
    { id: 'sozudai', name: '早水台ムラ', region: '九州（大分県日出町）', nx: 0.34078, ny: 0.61171, appearSec: 0, endSec: 9999, landmark: 'pit_village', desc: '別府湾を見下ろす台地で旧石器から縄文への移行期を伝える東九州のムラ。' },
    { id: 'oishi', name: '大石ムラ', region: '九州（大分県豊後大野市）', nx: 0.3365, ny: 0.62457, appearSec: 720, endSec: 9999, landmark: 'pit_village', desc: '阿蘇山東麓の台地で広大な環状集落と打製石斧工房を営んだ晩期ムラ。' },
    { id: 'sobata', name: '曽畑貝塚ムラ', region: '九州（熊本県宇土市）', nx: 0.30828, ny: 0.63628, appearSec: 200, endSec: 9999, landmark: 'shell_mound', desc: '有明海と八代海に突き出す宇土半島の付け根にある海洋交易ムラ。' },
    { id: 'motonobaru', name: '本野原ムラ', region: '九州（宮崎県宮崎市）', nx: 0.33507, ny: 0.66672, appearSec: 80, endSec: 460, landmark: 'pit_village', desc: '日向灘を望む台地に国内最大級の環状集落を築いた南九州の拠点ムラ。' },
    { id: 'ueno', name: '上野原ムラ', region: '九州（鹿児島県霧島市）', nx: 0.31386, ny: 0.67122, appearSec: 70, endSec: 460, landmark: 'pit_village', desc: '錦江湾（鹿児島湾）を見下ろす台地に栄えた南九州最古級の定住ムラ。' },
    { id: 'ibusuki', name: '指宿橋牟礼川ムラ', region: '九州（鹿児島県指宿市）', nx: 0.30794, ny: 0.68815, appearSec: 120, endSec: 460, landmark: 'pit_village', desc: '薩摩半島南端の海辺に位置し、火山灰層が歴史を証明した南端ムラ。' },
    { id: 'yokomine', name: '横峯ムラ', region: '九州（鹿児島県南種子町）', nx: 0.31864, ny: 0.71636, appearSec: 40, endSec: 460, landmark: 'pit_village', desc: '種子島の丘陵で日本最古級の煙道付き炉穴（燻製調理施設）を営んだムラ。' },
    { id: 'omonawa', name: '面縄貝塚ムラ', region: '九州（鹿児島県伊仙町）', nx: 0.24805, ny: 0.81445, appearSec: 260, endSec: 9999, landmark: 'shell_mound', desc: '徳之島のサンゴ礁海岸で南島特有の貝札やゴホウラ貝交易を担ったムラ。' },
    { id: 'senpukuji_kyushu', name: '泉福寺洞窟ムラ', region: '九州（長崎県佐世保市）', nx: 0.27409, ny: 0.62044, appearSec: 0, endSec: 9999, landmark: 'cave_shelter', desc: '豆粒文土器・隆起線文土器など草創期土器の変遷が解明された洞窟遺跡。' },
    { id: 'koshidaka', name: '対馬・越高ムラ', region: '九州（長崎県対馬市）', nx: 0.26143, ny: 0.57679, appearSec: 140, endSec: 9999, landmark: 'shell_mound', desc: '朝鮮海峡の島・対馬で九州と半島の土器や黒曜石が行き交った国境の海辺ムラ。' },
    { id: 'tongsamdong', name: '東三洞貝塚ムラ', region: '九州（朝鮮半島南部・釜山）', nx: 0.25071, ny: 0.54714, appearSec: 200, endSec: 9999, landmark: 'shell_mound', desc: '朝鮮海峡を越えて九州の曽畑式土器や腰岳産黒曜石が運ばれた海流交易の拠点。' },

    // --- 沖縄 (4) ---
    { id: 'murokawa', name: '室川貝塚ムラ', region: '沖縄（沖縄市）', nx: 0.20736, ny: 0.86286, appearSec: 180, endSec: 9999, landmark: 'shell_mound', desc: '沖縄本島中部の台地で南島独自の土器文化とサンゴ礁漁労を育んだムラ。' },
    { id: 'noguni', name: '野国貝塚ムラ', region: '沖縄（嘉手納町）', nx: 0.20286, ny: 0.86886, appearSec: 220, endSec: 9999, landmark: 'shell_mound', desc: '東シナ海のサンゴ礁海岸で貝交易を支えた南島のムラ。' },
    { id: 'iha_okinawa', name: '伊波貝塚ムラ', region: '沖縄（うるま市）', nx: 0.21186, ny: 0.85686, appearSec: 220, endSec: 9999, landmark: 'shell_mound', desc: '沖縄貝塚時代前期を代表する伊波式土器の標式遺跡。サンゴ礁の恵みに支えられた集落。' },
    { id: 'usahama_okinawa', name: '宇佐浜ムラ', region: '沖縄（国頭村）', nx: 0.2194, ny: 0.84961, appearSec: 300, endSec: 9999, landmark: 'shell_mound', desc: '沖縄本島北部の海岸に位置し、九州〜南島を結ぶ「貝の道」の要衝。' },
    { id: 'hateruma', name: '波照間・下田原ムラ', region: '沖縄（竹富町・波照間島）', nx: 0.06185, ny: 0.94336, appearSec: 240, endSec: 9999, landmark: 'shell_mound', desc: '列島最南端・八重山のサンゴ礁の島で独自の下田原式土器文化を育んだ南端のムラ。' }
  ];


  // 縄文人にとって象徴的な自然ランドマーク（追加しやすい配列形式）
  const NATURAL_LANDMARKS = [
    { id: 'daisetsuzan', name: '霊峰 大雪山', kind: 'mountain', nx: 0.74536, ny: 0.24429, desc: '「カムイミンタラ（神々の遊ぶ庭）」と称された北海道中央の雄大な山々。' },
    { id: 'osorezan', name: '恐山', kind: 'caldera', nx: 0.68350, ny: 0.32800, desc: '下北半島の火口湖・宇曽利湖を抱く霊場。硫黄の煙と荒涼たるカルデラが太古より死者の魂を惹きつけてきた。' },
    { id: 'iwakisan', name: '霊峰 岩木山', kind: 'mountain', nx: 0.65464, ny: 0.35179, desc: '津軽平野にそびえ、亀ヶ岡や三内丸山の人々が仰ぎ見た聖なる独立峰。' },
    { id: 'towadako', name: '十和田湖', kind: 'lake', nx: 0.67464, ny: 0.39464, desc: '北東北の山懐に広がる神秘のカルデラ湖。大湯環状列石の北方に位置する。' },
    { id: 'chokaisan', name: '霊峰 鳥海山', kind: 'mountain', nx: 0.64464, ny: 0.40750, desc: '日本海と出羽の山々を見渡す独立峰。丸木舟交易の海上目印となった。' },
    { id: 'bandaisan', name: '霊峰 磐梯山', kind: 'volcano', nx: 0.64536, ny: 0.46000, desc: '会津盆地を見下ろす火の山。麓の猪苗代湖とともに縄文人の祈りの対象となった。' },
    { id: 'tsukubasan', name: '霊峰 筑波山', kind: 'mountain', nx: 0.64679, ny: 0.51000, desc: '縄文海進で広がった香取海（古霞ヶ浦）のほとりにそびえる双耳峰。' },
    { id: 'asamayama', name: '浅間山', kind: 'volcano', nx: 0.59000, ny: 0.50357, desc: '関東と信州を分かつ活火山。黒曜石交易路を見守る火の峰。' },
    { id: 'fujisan', name: '霊峰 富士山', kind: 'mountain', nx: 0.60036, ny: 0.54071, desc: '列島最高峰。駿河・甲斐・相模の縄文人が仰ぎ見た神聖な山。' },
    { id: 'yatsugatake', name: '八ヶ岳', kind: 'mountain', nx: 0.58500, ny: 0.51893, desc: '尖石・星ヶ塔・釈迦堂など縄文文化が最も花開いた高原の聖山群。' },
    { id: 'suwako', name: '諏訪湖', kind: 'lake', nx: 0.57429, ny: 0.51607, desc: '信州のへそに水を湛える聖湖。のちにミシャグチ信仰の舞台ともなる。' },
    { id: 'nojiriko', name: '野尻湖', kind: 'lake', nx: 0.57929, ny: 0.48857, desc: 'かつてナウマンゾウ狩りが行われた旧石器〜草創期の記憶が眠る湖。' },
    { id: 'itoigawa', name: '糸魚川（ヒスイ海岸）', kind: 'coast', nx: 0.56643, ny: 0.48071, desc: '日本随一のヒスイ原産地。大珠となって丸木舟で列島各地へ運ばれた。' },
    { id: 'tateyama', name: '立山連峰', kind: 'mountain', nx: 0.55786, ny: 0.49714, desc: '富山湾から一気に3,000m級へそびえ立つ北アルプスの霊峰。' },
    { id: 'biwako', name: '琵琶湖', kind: 'lake', nx: 0.50357, ny: 0.54464, desc: '古代より「淡海」として豊かな水産資源と水辺の集落を育んだ列島最大の湖。' },
    { id: 'daisen', name: '霊峰 大山', kind: 'mountain', nx: 0.41214, ny: 0.54071, desc: '山陰の海岸線と弓ヶ浜を見下ろす伯耆富士。' },
    { id: 'ishizuchisan', name: '霊峰 石鎚山', kind: 'mountain', nx: 0.39714, ny: 0.60143, desc: '四国山地の最高峰。上黒岩の岩陰を育む渓谷の源流。' },
    { id: 'asosan', name: '阿蘇山', kind: 'volcano', nx: 0.32429, ny: 0.62929, desc: '九州中央に巨大なカルデラを構える火の国の大山。' },
    { id: 'sakurajima', name: '桜島（姶良カルデラ）', kind: 'volcano', nx: 0.30929, ny: 0.67536, desc: '錦江湾に煙を上げる南九州の象徴。上野原の人々が日常的に望んだ火山。' },
    { id: 'kikaicaldera', name: '鬼界カルデラ', kind: 'caldera', nx: 0.29643, ny: 0.70357, desc: '約7,300年前に大噴火を起こし、西日本の縄文世界に大きな転機をもたらした海底火山。' },
    { id: 'tsugaru_strait', name: '津軽海峡', kind: 'strait', nx: 0.66071, ny: 0.32143, desc: '本州と北海道を隔てつつ、丸木舟で文化が往来した北の大海峡。' },
    { id: 'kanmon_strait', name: '関門海峡', kind: 'strait', nx: 0.32000, ny: 0.59143, desc: '本州と九州を結ぶ潮の速い海峡。古代より人の行き来が絶えなかった要衝。' }
  ];

  const MURAS = (typeof window !== 'undefined' && Array.isArray(window.JOMON_MURAS) && window.JOMON_MURAS.length > 0)
    ? window.JOMON_MURAS
    : FALLBACK_MURAS;

  const DOGU_DEFS = [
    { id: 'boar', name: 'イノシシ土偶', sprite: 'dogu_boar', bossSprite: 'boss_boar', bossName: '荒ぶる牙の霊獣', spawnAt: 140, cd: 6.5, desc: '巨大な霊獣イノシシを召喚し敵陣を貫通突撃！' },
    { id: 'heart', name: 'ハート形土偶', sprite: 'dogu_heart', bossSprite: 'boss_heart', bossName: '母なる大地の精霊', spawnAt: 300, cd: 8.5, desc: '生命の波動でHPを少し回復し、毒を解除する！' },
    { id: 'shell', name: '貝輪の土偶', sprite: 'dogu_shell', bossSprite: 'boss_shell', bossName: '荒海を統べる潮霊', spawnAt: 480, cd: 5.5, desc: '全方位へ潮騒の衝撃波を放ち、周囲のアイテムを吸引！' },
    { id: 'flame', name: '火焔土器の霊', sprite: 'dogu_flame', bossSprite: 'boss_flame', bossName: '焦熱を纏う焔霊', spawnAt: 660, cd: 5.8, desc: '周囲を焼き払う紅蓮の炎の輪を展開！' },
    { id: 'shakoki', name: '遮光器土偶', sprite: 'dogu_shakoki', bossSprite: 'boss_shakoki', bossName: '時空を超える星辰霊', spawnAt: 840, cd: 4.8, desc: '複数の敵に神秘の星辰レーザーを同時照射！' }
  ];

  const CHARMS = [
    { id: 'boar_tusk', name: 'イノシシの牙飾り', cost: 100, desc: '全攻撃力 +20%（黒曜石の槍・磨製石斧の超進化条件）' },
    { id: 'amber_magatama', name: '琥珀の勾玉', cost: 100, desc: 'アイテム吸引範囲 +50%（鹿角の弓・投石紐の超進化条件）' },
    { id: 'dogu_fragment', name: '土偶の欠片', cost: 100, desc: '最大HP+40 ＆ 被ダメージ20%軽減（火焔土器の超進化条件）' },
    { id: 'jomon_rope', name: '精霊の縄文紐', cost: 100, desc: '移動速度 +18%（祭祀の石剣・縄文犬の超進化条件）' }
  ];

  const UPGRADE_POOL = [
    { id: 'spear', category: 'weapon', name: '黒曜石の槍', max: 5, desc: '前方へ槍突き（リーチ・威力UP）' },
    { id: 'sword', category: 'weapon', name: '祭祀の石剣', max: 5, desc: '前方扇状を薙ぎ払う（範囲・威力UP）' },
    { id: 'axe', category: 'weapon', name: '磨製石斧', max: 5, desc: '山なりに貫通石斧を投擲（本数UP）' },
    { id: 'sling', category: 'weapon', name: '投石紐', max: 5, desc: '最寄りの敵へ丸石を連射・ノックバック' },
    { id: 'doki', category: 'weapon', name: '回転する縄文土器', max: 5, desc: '周囲を周回する土器で敵を撃退' },
    { id: 'bow', category: 'weapon', name: '鹿角の弓', max: 5, desc: '敵を貫通する長射程の矢を放つ' },
    { id: 'dog', category: 'weapon', name: '相棒の縄文犬', max: 5, desc: '猟犬が自動で敵に噛みつく（頭数UP）' },
    { id: 'canoe_gear', category: 'gear', name: '携帯丸木船', max: 5, desc: '水辺で自動乗船（航行時間UP）' },
    { id: 'boots', category: 'gear', name: '編布の履物', max: 5, desc: '移動速度 +8% / Lv' },
    { id: 'mask', category: 'gear', name: '縄文の土面', max: 5, desc: 'アイテム吸引範囲 +25% / Lv' },
    { id: 'armor', category: 'gear', name: '獣皮の胸当て', max: 5, desc: '被ダメージ軽減（最大60%軽減）' },
    { id: 'acorn', category: 'gear', name: 'ドングリ団子', max: 5, desc: '最大HP+20・HP+20回復・毒解除' },
    { id: 'lava', category: 'weapon', name: '火霊の溶岩弾', max: 5, unlockBossId: 'region_akahoya', desc: '着弾地点に継続ダメージの溶岩だまりを生成（弾数・範囲UP）' },
    { id: 'omiwatari', category: 'weapon', name: '御神渡り', max: 5, unlockBossId: 'region_mishaguji', desc: '周囲へ氷の亀裂が走り貫通ダメージ＋減速（本数UP）' },
    { id: 'trunk', category: 'weapon', name: '太古の鼻払い', max: 5, unlockBossId: 'region_naumann', desc: '前方へ超強ノックバックの冷気衝撃波を放つ（範囲・威力UP）' },
    { id: 'jade_barrier', category: 'gear', name: '翡翠の龍鱗結界', max: 5, unlockBossId: 'region_jade_dragon', desc: '一定間隔で被弾を1回無効化する翡翠バリアを展開（反撃衝撃波）' },
    { id: 'daita_armlet', category: 'gear', name: '巨人の剛腕腕輪', max: 5, unlockBossId: 'region_daita', desc: '会心率 +7% ＆ 会心ダメージ倍率 +15% / Lv' },
    { id: 'purify_bell', category: 'gear', name: '浄化の呪具鈴', max: 5, unlockBossId: 'region_plague_king', desc: '全武器クールダウン -6% / Lv ＋ HP自然回復＆毒時間短縮' }
  ];

  const EVOLUTIONS = [
    { id: 'evo_spear', weapon: 'spear', charm: 'boar_tusk', name: '★超進化：神槍・黒曜雷光', desc: '巨大雷光槍の高速突き＋前方貫通雷撃波！（精霊特効）' },
    { id: 'evo_sword', weapon: 'sword', charm: 'jomon_rope', name: '★超進化：天叢雲・神楽剣', desc: '全方位360度の高速神楽薙ぎ払い＋四方真空斬撃波！（精霊特効）' },
    { id: 'evo_axe', weapon: 'axe', charm: 'boar_tusk', name: '★超進化：轟雷・大石斧嵐', desc: '4連の巨大雷石斧を高頻度投擲し広範囲を粉砕！（精霊特効）' },
    { id: 'evo_sling', weapon: 'sling', charm: 'amber_magatama', name: '★超進化：流星・翡翠弾幕', desc: '5発の翡翠弾を高速扇状連射し敵群を吹き飛ばす！（精霊特効）' },
    { id: 'evo_bow', weapon: 'bow', charm: 'amber_magatama', name: '★超進化：星辰の連弩弓', desc: '敵を自動追尾する3連の聖矢を放つ！（精霊特効）' },
    { id: 'evo_doki', weapon: 'doki', charm: 'dogu_fragment', name: '★超進化：大噴火・火焔結界', desc: '6基の火焔土器が超高速回転し近づく敵を焼却！（精霊特効）' },
    { id: 'evo_dog', weapon: 'dog', charm: 'jomon_rope', name: '★超進化：神狼・白銀の群れ', desc: '4匹の白銀神狼が超高速で敵陣を駆け巡り噛み砕く！（精霊特効）' },
    { id: 'evo_lava', weapon: 'lava', gear: 'jade_barrier', name: '★超進化：鬼界・業火の大カルデラ', desc: '巨大溶岩弾を連下し広範囲溶岩だまり＋着弾火炎波！（精霊特効）' },
    { id: 'evo_omiwatari', weapon: 'omiwatari', gear: 'purify_bell', name: '★超進化：神代・諏訪の神渡り', desc: '全方位へ長大な氷結亀裂が走り敵を貫通＆長時間凍結！（精霊特効）' },
    { id: 'evo_trunk', weapon: 'trunk', gear: 'daita_armlet', name: '★超進化：氷河覇王の轟嵐', desc: '360°全方位へ超強ノックバックの氷風衝撃波を放つ！（精霊特効）' }
  ];

  const defaultSave = {
    shells: 0, totalDeposited: 0,
    discoveredMuras: ['odai'],
    conqueredRegions: [],
    unlockedRegionEquips: [],
    defeatedRegionBosses: [],
    discoveredLandmarks: [],
    unlockedEndings: [],
    onogoroDefeated: false,
    doguLevels: {}, equippedDogu: null,
    upgrades: { atk: 0, hp: 0, spd: 0, mag: 0 },
    rerollLv: 0, banishLv: 0, reviveLv: 0,
    selectedDifficulty: 0,
    firstDefeatBonusGiven: false,
    clearedOnce: false
  };

  let saveData = Object.assign({}, defaultSave, JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'));
  if (!saveData.discoveredMuras || !saveData.discoveredMuras.length) saveData.discoveredMuras = ['odai'];
  if (!Array.isArray(saveData.conqueredRegions)) saveData.conqueredRegions = [];
  if (!Array.isArray(saveData.unlockedRegionEquips)) saveData.unlockedRegionEquips = [];
  if (!Array.isArray(saveData.defeatedRegionBosses)) saveData.defeatedRegionBosses = [];
  if (!Array.isArray(saveData.discoveredLandmarks)) saveData.discoveredLandmarks = [];
  if (!Array.isArray(saveData.unlockedEndings)) saveData.unlockedEndings = [];
  if (typeof saveData.onogoroDefeated !== 'boolean') saveData.onogoroDefeated = false;
  const MAX_DOGU_LV = 5;
  if (!saveData.doguLevels) saveData.doguLevels = {};
  Object.keys(saveData.doguLevels).forEach(k => {
    if (saveData.doguLevels[k] > MAX_DOGU_LV) saveData.doguLevels[k] = MAX_DOGU_LV;
  });
  if (!saveData.upgrades) saveData.upgrades = { atk: 0, hp: 0, spd: 0, mag: 0 };
  if (typeof saveData.rerollLv !== 'number') saveData.rerollLv = 0;
  if (typeof saveData.banishLv !== 'number') saveData.banishLv = 0;
  if (typeof saveData.reviveLv !== 'number') saveData.reviveLv = 0;
  if (typeof saveData.selectedDifficulty !== 'number') saveData.selectedDifficulty = 0;

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData));
  }

  function fnv1aHex(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return (h & 0xffff).toString(16).padStart(4, '0').toUpperCase();
  }

  function idsToBitHex(allIds, ownedIds) {
    const owned = new Set(Array.isArray(ownedIds) ? ownedIds : []);
    let hex = '';
    for (let i = 0; i < allIds.length; i += 4) {
      let nibble = 0;
      for (let b = 0; b < 4; b++) {
        if (i + b < allIds.length && owned.has(allIds[i + b])) nibble |= (1 << b);
      }
      hex += nibble.toString(16);
    }
    return hex.replace(/0+$/, '') || '0';
  }

  function bitHexToIds(allIds, hex) {
    const res = [];
    const s = String(hex || '');
    for (let i = 0; i < s.length; i++) {
      const nibble = parseInt(s[i], 16) || 0;
      for (let b = 0; b < 4; b++) {
        const idx = i * 4 + b;
        if (idx < allIds.length && (nibble & (1 << b))) res.push(allIds[idx]);
      }
    }
    return res;
  }

  function exportSaveCode() {
    const muraIds = MURAS.map(m => m.id);
    const lmIds = NATURAL_LANDMARKS.map(l => l.id);
    const rbIds = REGION_BOSS_DEFS.map(r => r.id);
    const reqIds = REGION_BOSS_DEFS.map(r => r.unlockEquipId).filter(Boolean);
    const endIds = ENDING_DEFS.map(e => e.id);
    const regIds = ['北海道', '東北', '関東', '北陸', '中部', '東海', '近畿', '中国', '四国', '九州', '沖縄'];
    const doguIds = DOGU_DEFS.map(d => d.id);
    const doguArr = doguIds.map(id => Math.min(MAX_DOGU_LV, saveData.doguLevels[id] || 0));
    const eqIdx = saveData.equippedDogu ? doguIds.indexOf(saveData.equippedDogu) : -1;
    const flags = (saveData.firstDefeatBonusGiven ? 1 : 0) | (saveData.clearedOnce ? 2 : 0) | (saveData.onogoroDefeated ? 4 : 0);
    const up = saveData.upgrades || { atk: 0, hp: 0, spd: 0, mag: 0 };
    const packed = [
      1,
      Math.max(0, Math.floor(saveData.shells || 0)),
      Math.max(0, Math.floor(saveData.totalDeposited || 0)),
      [up.atk || 0, up.hp || 0, up.spd || 0, up.mag || 0],
      saveData.rerollLv || 0,
      saveData.banishLv || 0,
      saveData.reviveLv || 0,
      doguArr,
      eqIdx,
      flags,
      idsToBitHex(muraIds, saveData.discoveredMuras),
      idsToBitHex(lmIds, saveData.discoveredLandmarks),
      idsToBitHex(rbIds, saveData.defeatedRegionBosses),
      idsToBitHex(reqIds, saveData.unlockedRegionEquips),
      idsToBitHex(endIds, saveData.unlockedEndings),
      idsToBitHex(regIds, saveData.conqueredRegions)
    ];
    const json = JSON.stringify(packed);
    const b64 = btoa(unescape(encodeURIComponent(json)))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const chk = fnv1aHex(b64);
    return `JM1-${chk}-${b64}`;
  }

  function importSaveCode(rawCode) {
    const cleaned = String(rawCode || '').trim().replace(/\s+/g, '');
    const m = cleaned.match(/^JM1-([0-9A-Fa-f]{4})-([A-Za-z0-9_-]+)$/);
    if (!m) return { ok: false, error: 'セーブコードの形式が正しくありません（JM1-XXXX-...）' };
    const chk = m[1].toUpperCase();
    const b64 = m[2];
    if (fnv1aHex(b64) !== chk) {
      return { ok: false, error: 'セーブコードのチェックサムが一致しません（文字抜け・入力ミスを確認してください）' };
    }
    try {
      const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
      const json = decodeURIComponent(escape(atob(b64.replace(/-/g, '+').replace(/_/g, '/') + pad)));
      const arr = JSON.parse(json);
      if (!Array.isArray(arr) || arr[0] !== 1 || arr.length < 16) {
        return { ok: false, error: '非対応のセーブコードです。' };
      }
      const muraIds = MURAS.map(x => x.id);
      const lmIds = NATURAL_LANDMARKS.map(x => x.id);
      const rbIds = REGION_BOSS_DEFS.map(x => x.id);
      const reqIds = REGION_BOSS_DEFS.map(x => x.unlockEquipId).filter(Boolean);
      const endIds = ENDING_DEFS.map(x => x.id);
      const regIds = ['北海道', '東北', '関東', '北陸', '中部', '東海', '近畿', '中国', '四国', '九州', '沖縄'];
      const doguIds = DOGU_DEFS.map(x => x.id);

      saveData.shells = Math.max(0, Number(arr[1]) || 0);
      saveData.totalDeposited = Math.max(0, Number(arr[2]) || 0);
      const upArr = Array.isArray(arr[3]) ? arr[3] : [0, 0, 0, 0];
      saveData.upgrades = {
        atk: Math.max(0, Number(upArr[0]) || 0),
        hp: Math.max(0, Number(upArr[1]) || 0),
        spd: Math.max(0, Number(upArr[2]) || 0),
        mag: Math.max(0, Number(upArr[3]) || 0)
      };
      saveData.rerollLv = Math.max(0, Number(arr[4]) || 0);
      saveData.banishLv = Math.max(0, Number(arr[5]) || 0);
      saveData.reviveLv = Math.max(0, Number(arr[6]) || 0);

      const dLv = {};
      const doguArr = Array.isArray(arr[7]) ? arr[7] : [];
      doguIds.forEach((id, idx) => {
        const v = Math.min(MAX_DOGU_LV, Math.max(0, Number(doguArr[idx]) || 0));
        if (v > 0) dLv[id] = v;
      });
      saveData.doguLevels = dLv;
      const eqIdx = Number(arr[8]);
      saveData.equippedDogu = (eqIdx >= 0 && eqIdx < doguIds.length && dLv[doguIds[eqIdx]] > 0) ? doguIds[eqIdx] : null;

      const flags = Number(arr[9]) || 0;
      saveData.firstDefeatBonusGiven = !!(flags & 1);
      saveData.clearedOnce = !!(flags & 2);
      saveData.onogoroDefeated = !!(flags & 4);

      const muras = bitHexToIds(muraIds, arr[10]);
      saveData.discoveredMuras = muras.length ? muras : ['odai'];
      saveData.discoveredLandmarks = bitHexToIds(lmIds, arr[11]);
      saveData.defeatedRegionBosses = bitHexToIds(rbIds, arr[12]);
      saveData.unlockedRegionEquips = bitHexToIds(reqIds, arr[13]);
      saveData.unlockedEndings = bitHexToIds(endIds, arr[14]);
      saveData.conqueredRegions = bitHexToIds(regIds, arr[15]);
      save();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: 'セーブコードの復元に失敗しました。' };
    }
  }

  function resetAllSaveData() {
    saveData.shells = 0;
    saveData.totalDeposited = 0;
    saveData.discoveredMuras = ['odai'];
    saveData.conqueredRegions = [];
    saveData.unlockedRegionEquips = [];
    saveData.defeatedRegionBosses = [];
    saveData.discoveredLandmarks = [];
    saveData.unlockedEndings = [];
    saveData.onogoroDefeated = false;
    saveData.doguLevels = {};
    saveData.equippedDogu = null;
    saveData.upgrades = { atk: 0, hp: 0, spd: 0, mag: 0 };
    saveData.rerollLv = 0;
    saveData.banishLv = 0;
    saveData.reviveLv = 0;
    saveData.selectedDifficulty = 0;
    saveData.firstDefeatBonusGiven = false;
    saveData.clearedOnce = false;
    save();
  }

  const KAIZUKA_TIERS = [
    { lv: 1, min: 0, title: '小さな貝だまり' },
    { lv: 2, min: 600, title: '浜辺の貝塚' },
    { lv: 3, min: 850, title: '潮風の小山' },
    { lv: 4, min: 1500, title: '集落の恵み塚' },
    { lv: 5, min: 3000, title: '豊かな白貝の丘' },
    { lv: 6, min: 6500, title: '海幸山幸の大塚' },
    { lv: 7, min: 15000, title: '列島屈指の貝塚' },
    { lv: 8, min: 35000, title: '千年を刻む聖塚' },
    { lv: 9, min: 65000, title: '神話の白亜山' },
    { lv: 10, min: 100000, title: '伝説の大貝塚' }
  ];

  const DIFFICULTY_TIERS = [
    { id: 0, minKaizukaLv: 1, name: '平穏（通常）', desc: '標準（XP×1 / 貝殻×1）', enemyHpMult: 1.0, enemyAtkMult: 1.0, enemySpdMult: 1.0, xpMult: 1.0, shellMult: 1.0 },
    { id: 1, minKaizukaLv: 4, name: '荒ぶる大地', desc: '敵強（XP×1.25 / 貝殻×1.5）', enemyHpMult: 1.35, enemyAtkMult: 1.2, enemySpdMult: 1.08, xpMult: 1.25, shellMult: 1.5 },
    { id: 2, minKaizukaLv: 7, name: '修羅の列島', desc: '敵激強（XP×1.5 / 貝殻×2.5）', enemyHpMult: 1.85, enemyAtkMult: 1.45, enemySpdMult: 1.15, xpMult: 1.5, shellMult: 2.5 },
    { id: 3, minKaizukaLv: 10, name: '神話の試練', desc: '超強い（XP×2.0 / 貝殻×4.0）', enemyHpMult: 2.6, enemyAtkMult: 1.8, enemySpdMult: 1.22, xpMult: 2.0, shellMult: 4.0 },
    { id: -1, minKaizukaLv: 1, isTourMode: true, name: '観光モード（地形探索）', desc: '高速移動・無限丸木船・無敵（※記録は残りません）', enemyHpMult: 1.0, enemyAtkMult: 0, enemySpdMult: 1.0, xpMult: 1.0, shellMult: 0 },
    { id: 99, minKaizukaLv: 1, isOnogoroTest: true, name: '【テスト】オノゴロ決戦', desc: '「許サン…！」演出〜淡路島オノゴロ戦を即座にテスト（※記録は残りません）', enemyHpMult: 1.0, enemyAtkMult: 1.0, enemySpdMult: 1.0, xpMult: 1.0, shellMult: 1.0 }
  ];

  const ONOGORO_DEF = {
    id: 'boss_onogoro',
    name: 'オノゴロの巨人',
    title: '国生みと未来の審判者',
    sprite: 'boss_onogoro',
    nx: 0.4590,
    ny: 0.5768,
    arenaRadius: 680,
    lore: '真・縄文サバイバー到達時に国生みの地・淡路島へ降臨する神話の巨人。縄文一万年の継続によって否定された「未来の三千年」の怨念を束ね、ナギとナミの前に立ち塞がる。',
    introLines: [
      'イザナギ、イザナミヨ…。',
      'オマエタチハ縄文ヲ続ケ\n「ムラ」ヲ「クニ」ヘト生ミ出ス事ヲ拒ムカ！',
      '縄文ノ存続ノタメニ否定サレタ、\n未来三千年ノ怨ミヲ知レ！'
    ],
    defeatLines: [
      '縄文ガ好キ…ソノ気持チガ…未来ヲ消シタノダ…',
      'ソコマデシテ縄文ヲ生キ延ビサセル…\n「縄文サバイバー」か…',
      'ダガ、コノ列島ハイツマデモ\n縄目ノユリカゴデハ居ラレヌ。\nイツカ必ズ…クニハ生マレ、縄文ハ…'
    ]
  };

  function getKaizukaInfo(totalShells = Math.max(saveData.totalDeposited || 0, saveData.shells || 0)) {
    let cur = KAIZUKA_TIERS[0];
    let next = KAIZUKA_TIERS[1];
    for (let i = 0; i < KAIZUKA_TIERS.length; i++) {
      if (totalShells >= KAIZUKA_TIERS[i].min) {
        cur = KAIZUKA_TIERS[i];
        next = KAIZUKA_TIERS[i + 1] || null;
      }
    }
    const progress = next
      ? Math.max(0, Math.min(1, (totalShells - cur.min) / (next.min - cur.min)))
      : 1;
    return { lv: cur.lv, title: cur.title, total: totalShells, nextMin: next ? next.min : null, progress };
  }

  function getActiveDifficultyConfig() {
    const kLv = getKaizukaInfo().lv;
    const reqId = (saveData.selectedDifficulty !== undefined && saveData.selectedDifficulty !== null)
      ? Number(saveData.selectedDifficulty)
      : 0;
    const unlocked = DIFFICULTY_TIERS.filter(d => kLv >= d.minKaizukaLv);
    const chosen = unlocked.find(d => d.id === reqId) || DIFFICULTY_TIERS.find(d => d.id === 0) || DIFFICULTY_TIERS[0];
    return chosen;
  }

  function getElevation(nx, ny) {
    if (typeof window !== 'undefined' && typeof window.getRealJapanElevation === 'function') {
      return window.getRealJapanElevation(nx, ny);
    }
    return 0.20;
  }

  function getSeaLevel(sec) {
    if (sec < 100) return 0.145;
    if (sec < 200) return 0.145 + ((sec - 100) / 100) * 0.042;
    if (sec < 440) return 0.187;
    if (sec < 680) return 0.187 - ((sec - 440) / 240) * 0.022;
    if (sec < 840) return 0.165 - ((sec - 680) / 160) * 0.010;
    return 0.155 - ((sec - 840) / 160) * 0.008;
  }

  function getGimmickAtCell(gx, gy, sec) {
    let h = Math.imul(gx, 374761393) ^ Math.imul(gy, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    const r = ((h >>> 0) % 10000) / 10000;
    const rSub = (((h >>> 16) ^ Math.imul(gx + gy, 2246822519)) >>> 0) % 10000 / 10000;

    const wx = (gx + 0.25 + ((h >>> 4) % 50) / 100) * GIMMICK_CELL;
    const wy = (gy + 0.25 + ((h >>> 10) % 50) / 100) * GIMMICK_CELL;
    if (wx < 500 || wx > WORLD_SIZE - 500 || wy < 500 || wy > WORLD_SIZE - 500) return null;

    const elev = getElevation(wx / WORLD_SIZE, wy / WORLD_SIZE);
    const sea = getSeaLevel(sec);

    if (elev >= sea - 0.035 && elev < sea + 0.055 && rSub < 0.65) {
      return { type: 'canoe', wx, wy, key: `${gx}_${gy}` };
    }

    // クリの木（回復）の出現率を約2倍に引き上げ
    if (elev >= 0.26 && elev < 0.48 && r < 0.072) {
      return { type: 'chestnut', wx, wy, key: `${gx}_${gy}` };
    }

    if (r > 0.145) return null;

    if (elev >= 0.42 && elev < 0.65 && rSub < 0.30) {
      return { type: 'obsidian', wx, wy, key: `${gx}_${gy}` };
    }
    if (elev >= sea + 0.015 && elev < 0.44) {
      return { type: 'pot', wx, wy, key: `${gx}_${gy}` };
    }
    return null;
  }

  function getMuraState(mura, sec, isTourMode = false) {
    if (isTourMode) return 'active';
    const startSec = Math.max(0, (mura.appearSec || 0) - 50);
    if (startSec > 0 && sec >= startSec - 120 && sec < startSec) return 'omen';
    if (sec < startSec) return 'hidden';
    if (mura.endSec && sec >= mura.endSec + 50) return 'ruin';
    return 'active';
  }

  function isMuraActive(mura, sec, isTourMode = false) {
    return getMuraState(mura, sec, isTourMode) === 'active';
  }

  function isRegionConquered(regName) {
    if (!regName) return false;
    if (Array.isArray(saveData.conqueredRegions) && saveData.conqueredRegions.includes(regName)) return true;
    const regMuras = MURAS.filter(m => getMuraGroupRegion(m) === regName);
    return regMuras.length > 0 && regMuras.every(m => saveData.discoveredMuras.includes(m.id));
  }

  function getEquipmentMaxLevel(equipId) {
    const def = UPGRADE_POOL.find(u => u.id === equipId);
    const baseMax = def ? def.max : 5;
    for (const [regName, bonus] of Object.entries(REGION_BONUSES)) {
      if (bonus.equipId === equipId && isRegionConquered(regName)) {
        return baseMax + (bonus.bonusMax || 0);
      }
    }
    return baseMax;
  }

  const REGION_BOSS_DEFS = [
    {
      id: 'region_naumann',
      name: 'ナウマンゾウの霊',
      sprite: 'boss_reg_naumann',
      triggerType: 'landmark',
      triggerId: 'nojiriko',
      triggerName: '野尻湖',
      nx: 0.57929,
      ny: 0.48857,
      appearSec: 0,
      endSec: 200,
      triggerRadius: 170,
      hpBase: 760,
      hpScale: 1.0,
      spd: 72,
      size: 122,
      r: 44,
      xpVal: 50,
      shellBonus: 35,
      unlockEquipId: 'trunk',
      lore: '旧石器〜縄文草創期の記憶を宿す太古の霊獣。野尻湖のほとりに佇む。'
    },
    {
      id: 'region_daita',
      name: 'ダイタ（ダイダラボッチ）',
      sprite: 'boss_reg_daita',
      triggerType: 'mura',
      triggerId: 'ogushi',
      triggerName: '大串貝塚ムラ',
      nx: 0.66081,
      ny: 0.50586,
      appearSec: 200,
      endSec: 840,
      triggerRadius: 170,
      hpBase: 1450,
      hpScale: 1.3,
      spd: 62,
      size: 136,
      r: 48,
      xpVal: 70,
      shellBonus: 45,
      unlockEquipId: 'daita_armlet',
      lore: '大串貝塚の伝承に語られる貝殻を纏った山岳の巨人。'
    },
    {
      id: 'region_akahoya',
      name: 'アカホヤの火霊',
      sprite: 'boss_reg_akahoya',
      triggerType: 'landmark',
      triggerId: 'kikaicaldera',
      triggerName: '鬼界カルデラ',
      nx: 0.29643,
      ny: 0.70357,
      appearSec: 440,
      endSec: 520,
      triggerRadius: 185,
      hpBase: 1700,
      hpScale: 1.5,
      spd: 76,
      size: 128,
      r: 44,
      xpVal: 90,
      shellBonus: 60,
      clearsAkahoya: true,
      unlockEquipId: 'lava',
      lore: '鬼界カルデラの破局噴火から生まれた火霊。討伐すれば火山灰の災厄が即座に晴れる。'
    },
    {
      id: 'region_mishaguji',
      name: 'ミシャグチ',
      sprite: 'boss_reg_mishaguji',
      triggerType: 'landmark',
      triggerId: 'suwako',
      triggerName: '諏訪湖',
      nx: 0.57429,
      ny: 0.51607,
      appearSec: 520,
      endSec: 1000,
      triggerRadius: 170,
      hpBase: 1850,
      hpScale: 1.5,
      spd: 74,
      size: 128,
      r: 42,
      xpVal: 85,
      shellBonus: 55,
      unlockEquipId: 'omiwatari',
      lore: '諏訪の石棒に宿る白蛇の古神。聖域を侵す者に石と霊火の裁きを下す。'
    },
    {
      id: 'region_jade_dragon',
      name: 'ヌナカワの翡翠龍',
      sprite: 'boss_reg_jade_dragon',
      triggerType: 'landmark',
      triggerId: 'itoigawa',
      triggerName: '糸魚川（ヒスイ海岸）',
      nx: 0.56643,
      ny: 0.48071,
      appearSec: 520,
      endSec: 840,
      triggerRadius: 170,
      hpBase: 1950,
      hpScale: 1.5,
      spd: 82,
      size: 132,
      r: 44,
      xpVal: 95,
      shellBonus: 60,
      unlockEquipId: 'jade_barrier',
      lore: '糸魚川〜佐渡海峡のヒスイ交易圏を守護する翡翠の龍神。'
    },
    {
      id: 'region_plague_king',
      name: '病霊の王',
      sprite: 'boss_reg_plague_king',
      triggerType: 'landmark',
      triggerId: 'osorezan',
      triggerName: '恐山',
      nx: 0.68350,
      ny: 0.32800,
      appearSec: 840,
      endSec: 1000,
      triggerRadius: 175,
      hpBase: 2600,
      hpScale: 1.8,
      spd: 78,
      size: 132,
      r: 44,
      xpVal: 130,
      shellBonus: 80,
      clearsPlagueMiasma: true,
      unlockEquipId: 'purify_bell',
      lore: '恐山の霊場に潜み、晩期の寒冷化と疫病の瘴気を統べる災厄の王。倒せば晩期病霊の鈍足瘴気が晴れる。'
    }
  ];

  function isEquipUnlocked(equipId) {
    const def = UPGRADE_POOL.find(u => u.id === equipId);
    if (!def || !def.unlockBossId) return true;
    return Array.isArray(saveData.unlockedRegionEquips) && saveData.unlockedRegionEquips.includes(equipId);
  }

  const ENDING_DEFS = [
    {
      id: 'end_true_jomon',
      category: '1000秒到達',
      badge: '真・縄文サバイバー END',
      title: '一万年の永続 ― 終わらぬ縄文の呼吸',
      sprite: 'story_end_true_jomon',
      unlockHint: '列島の大きな災厄を退け、数多くの地を巡って時を越える',
      story:
        '鬼界カルデラの噴火の火霊を鎮め、晩期の寒冷と疫病の王をも退けたあなたは、列島各地のムラと聖地を結び続けた。\n\n' +
        '緊密な交易と互助の網に支えられた列島では、森と海の恵みが尽きることなく循環し、人々は土地を奪い合う必要を知らなかった。\n' +
        '稲作や金属器に頼らずとも、火焔土器と祈りの心は形を変えながら受け継がれていく。──縄文の世は、終わることなく永遠の呼吸を続けたのである。（真END）'
    },
    {
      id: 'end_kaizuka',
      category: '1000秒到達',
      badge: '貝塚時代 END',
      title: '珊瑚礁の記憶 ― 沖縄・貝塚時代へ',
      sprite: 'story_end_kaizuka',
      unlockHint: '南の島々を巡り、かの地で終着の刻を迎える',
      story:
        '本州や九州に大陸から新たな波が押し寄せ、列島の時代が大きく塗り替わろうとしていた頃──。\n\n' +
        '黒潮に抱かれた南の島々では、珊瑚礁の豊かな海と「貝の道」が人々を養い続けていた。\n' +
        '本土で縄文の名が歴史の奥へ退いたのちも、この南島には狩猟採集と海の祈りを重んじる「貝塚文化」として、縄文の魂が永く息づき続けたのである。（完）'
    },
    {
      id: 'end_zokujomon',
      category: '1000秒到達',
      badge: '続縄文 END',
      title: '北の大地の継承 ― 続縄文時代へ',
      sprite: 'story_end_zokujomon',
      unlockHint: '北の大地を巡り、かの地で終着の刻を迎える',
      story:
        '本州以南が水田と金属器の時代へと移り変わる中、冷涼で雄大な北の大地は異なる道を選んだ。\n\n' +
        'サケの遡る大河と黒曜石の原野、そして海獣が躍る北の海。自然の恵みとともに生きる知恵は、弥生の波に呑まれることなく「続縄文文化」として受け継がれた。\n' +
        '磨製石器と独自の縄文土器を携え、北の民はなおも森と海の詩を紡ぎ続ける。（完）'
    },
    {
      id: 'end_normal',
      category: '1000秒到達',
      badge: '縄文1万年 踏破 ── 新たな時代の夜明け',
      title: '黄金の稲穂が揺れる大地へ',
      sprite: 'story_ending',
      unlockHint: '紀元前1,000年まで生き延びる',
      story:
        '凍てつく晩期の寒さと『病霊』の試練を潜り抜けた紀元前1,000年──。\n' +
        '鉛色の雪雲が割れ、西の海を渡ってきた人々から一握りの『籾（イネの種）』が手渡された。\n\n' +
        '水田に実る黄金色の稲穂は人々を養い、やがて点在していた「ムラ」は束ねられ、いくつもの「クニ」へと姿を変えていく。\n' +
        '自然と寄り添い、貝塚を築き、土偶に祈りを捧げた1万年の記憶を礎に、列島は弥生という新たな時代の夜明けを迎えた……。（完）'
    },
    {
      id: 'end_frontier_korea',
      category: '縄文からの雄飛',
      badge: '縄文からの雄飛 ENDⅠ',
      title: '韓半島の風を越えて',
      sprite: 'story_end_frontier_korea',
      unlockHint: '西の海峡を越え、さらに北を目指す',
      story:
        '朝鮮海峡を越えた釜山の浜辺には、九州の曽畑式土器や腰岳の黒曜石を携えた縄文の旅人たちの痕跡が確かに刻まれていた。\n\n' +
        'しかしそのさらに北、広大な韓半島の奥地には、無文土器と大陸の農耕・金属文化が息づく異なる世界が広がっている。\n' +
        'あなたは海峡の民に見送られながら、縄文の境界を越えて大陸の風の中へと歩き出した。列島の知恵と大陸の文化が交わる、新たな歴史の旅路へ。（完）'
    },
    {
      id: 'end_frontier_north',
      category: '縄文からの雄飛',
      badge: '縄文からの雄飛 ENDⅡ',
      title: 'オホーツクと北方民族の海へ',
      sprite: 'story_end_frontier_north',
      unlockHint: '最北の島々のさらに彼方を目指す',
      story:
        '宗谷海峡の北・樺太や、千島列島の霧深い島々まで広がった北海道系の縄文土器と白滝の黒曜石。\n\n' +
        'だがそのさらに北には、流氷が押し寄せるオホーツクの海と、アザラシやトドを追い、骨角器や革舟を操って極寒を生き抜く北方民族の世界が待っている。\n' +
        'あなたは縄文の丸木舟を北風へと向け、やがてオホーツク文化へと連なる極北の海へと漕ぎ出していった。（完）'
    },
    {
      id: 'end_frontier_primorye',
      category: '縄文からの雄飛',
      badge: '縄文からの雄飛 ENDⅢ',
      title: '蒼き日本海を越え、沿海州へ',
      sprite: 'story_end_frontier_primorye',
      unlockHint: '日本海を越え、北西の大陸沿岸を目指す',
      story:
        '糸魚川の翡翠と佐渡の石器が行き交った日本海は、決して人を隔てる壁ではなかった。\n\n' +
        '対岸の沿海州では、太古の昔からアムール川流域の土器文化や豊かな漁労・狩猟の民が暮らし、対馬暖流とリマン海流が二つの岸を結びつけていたという。\n' +
        '翡翠の勾玉を胸に抱き、あなたは北西の水平線の向こう──まだ見ぬ大陸東岸の民との邂逅を目指して舟を進めた。（完）'
    },
    {
      id: 'end_frontier_south',
      category: '縄文からの雄飛',
      badge: '縄文からの雄飛 ENDⅣ',
      title: 'パイパティローマと黒潮の始源',
      sprite: 'story_end_frontier_south',
      unlockHint: '列島最南端のさらに南の海を目指す',
      story:
        '列島最南端・波照間島のさらに南の水平線の彼方には、苦難を逃れた人々が辿り着いたという南の楽土「パイパティローマ（南波照間）」の伝説が語り継がれている。\n\n' +
        '沖縄の貝塚文化とも響き合いながら、その先には黒潮の源流・台湾の島影、そして南島語族が広大な海へと漕ぎ出した大洋の世界が広がっていた。\n' +
        'あなたは伝説の島を追い求め、南十字星が瞬く熱帯の海へと丸木舟を解き放った。（完）'
    },
    {
      id: 'end_frontier_pacific',
      category: '縄文からの雄飛',
      badge: '縄文からの雄飛 ENDⅤ',
      title: '太平洋の彼方、未知の大陸へ',
      sprite: 'story_end_frontier_pacific',
      unlockHint: '東の離島から果てしない太平洋を目指す',
      story:
        '神津島の黒曜石を求め、黒潮の激流さえ丸木舟で越えて八丈島へ至った縄文の海の民。その南東の水平線の先には、小笠原諸島やマリアナ・ミクロネシアへと連なる南洋の島々と、大海原を渡り歩いた海洋民族の広大な世界が続いていた。\n\n' +
        'そしてさらに太平洋の彼方──遠く南米エクアドルのバルディビア遺跡からは、縄文土器に酷似した文様を持つ古代土器が見つかっている。海流に乗り、縄文人は本当に大洋を渡ったのか。\n' +
        '真相を知る者は風と波のみ。あなたは果てしない太平洋の大海原へと、一葉の丸木舟で旅立っていった。（完）'
    },
    {
      id: 'end_frontier_china',
      category: '縄文からの雄飛',
      badge: '縄文からの雄飛 ENDⅥ',
      title: '東シナ海を越えて ― 長江と稲穂の源流へ',
      sprite: 'story_end_frontier_china',
      unlockHint: '九州西岸から東シナ海を真西へ進む',
      story:
        '朝鮮半島を経由する道だけでなく、九州西岸や五島列島から東シナ海を西へ渡った先──中国大陸・長江下流域には、すでに豊かな稲作と精巧な漆器・玉器を育む大河の文明が息づいていた。\n\n' +
        '東シナ海の季節風と海流を知る縄文の海人たちにとって、西の水平線は決して閉ざされた世界ではなかった。\n' +
        'あなたはまだ見ぬ大河の民との交わりを求め、のちに列島へ稲作をもたらす源流の海へと舟を進めた。（完）'
    },
    {
      id: 'end_frontier_kamchatka',
      category: '縄文からの雄飛',
      badge: '縄文からの雄飛 ENDⅦ',
      title: '千島・カムチャツカ、環北太平洋の海道へ',
      sprite: 'story_end_frontier_kamchatka',
      unlockHint: '千島列島の最果てからさらに北東を目指す',
      story:
        '択捉島を越えて千島列島を北東へ辿れば、霧と火山の弧はカムチャツカ半島へと繋がり、その先にはアリューシャン列島を経て北米大陸へ至る環北太平洋の海道が伸びている。\n\n' +
        'かつて氷河期にマンモスや細石刃を携えて南下した祖先の道を逆走するかのように、北の海獣を追う海洋の民の知恵は遥かな北東へと続いていた。\n' +
        'あなたは千島の霧を抜け、果てしない環北太平洋の大海流へと漕ぎ出していった。（完）'
    }
  ];

  const FRONTIER_ZONES = [
    {
      endingId: 'end_frontier_korea',
      name: '韓半島・朝鮮海峡境界',
      warnText: '⚠ 釜山より北は大陸文化圏です。このまま進むと縄文の旅を終えて新たな旅路へ向かいます。',
      confirmText: '釜山の北には無文土器と大陸文化の世界が広がっています。\nこのまま縄文の範囲を越えて旅立ちますか？',
      inWarn: (nx, ny) => nx <= 0.35 && ny > 0.42 && ny <= 0.505,
      inTrigger: (nx, ny) => (nx <= 0.35 && ny > 0.42 && ny <= 0.49) || (nx <= 0.032 && ny > 0.42 && ny <= 0.50)
    },
    {
      endingId: 'end_frontier_china',
      name: '東シナ海・長江境界',
      warnText: '⚠ 九州西方の東シナ海の先には長江・中国東岸の文明圏があります。このまま進めば旅立ちます。',
      confirmText: '東シナ海を西へ渡り、長江下流域と稲作の源流の地へと漕ぎ出しますか？',
      inWarn: (nx, ny) => nx <= 0.055 && ny > 0.50 && ny <= 0.78,
      inTrigger: (nx, ny) => nx <= 0.032 && ny > 0.50 && ny <= 0.78
    },
    {
      endingId: 'end_frontier_north',
      name: '樺太・オホーツク境界',
      warnText: '⚠ 樺太の北はオホーツクとアムール河口の北方民族の海です。このまま進むと旅立ちます。',
      confirmText: '宗谷・樺太を越え、オホーツクと北方民族の世界へ漕ぎ出しますか？',
      inWarn: (nx, ny) => ny <= 0.125 && nx >= 0.56 && nx < 0.85,
      inTrigger: (nx, ny) => ny <= 0.10 && nx >= 0.56 && nx < 0.85
    },
    {
      endingId: 'end_frontier_kamchatka',
      name: '千島・カムチャツカ境界',
      warnText: '⚠ 千島列島の北東にはカムチャツカと環北太平洋の海道が続いています。このまま進むと旅立ちます。',
      confirmText: '千島の霧を越え、カムチャツカから環北太平洋の彼方へと漕ぎ出しますか？',
      inWarn: (nx, ny) => (ny <= 0.125 && nx >= 0.85) || (nx >= 0.94 && ny <= 0.32),
      inTrigger: (nx, ny) => (ny <= 0.10 && nx >= 0.85) || (nx >= 0.962 && ny <= 0.32)
    },
    {
      endingId: 'end_frontier_primorye',
      name: '日本海・沿海州境界',
      warnText: '⚠ 日本海の北西・沿海州の大陸沿岸に近づいています。このまま進むと新たな旅路へ旅立ちます。',
      confirmText: '日本海を北西へ渡り、対岸の沿海州へと旅立ちますか？',
      inWarn: (nx, ny) => (nx <= 0.50 && ny <= 0.42) || (nx <= 0.58 && ny <= 0.265),
      inTrigger: (nx, ny) => (nx <= 0.465 && ny <= 0.42) || (nx <= 0.56 && ny <= 0.25)
    },
    {
      endingId: 'end_frontier_south',
      name: 'パイパティローマ・台湾境界',
      warnText: '⚠ 列島最南端の先には伝説の島パイパティローマと南の海が広がります。このまま進むと旅立ちます。',
      confirmText: '列島最南端を越え、伝説の南島と黒潮の源流へ向かいますか？',
      inWarn: (nx, ny) => (nx < 0.45 && ny >= 0.955) || (nx <= 0.042 && ny > 0.78),
      inTrigger: (nx, ny) => (nx < 0.45 && ny >= 0.972) || (nx <= 0.025 && ny > 0.78)
    },
    {
      endingId: 'end_frontier_pacific',
      name: '黒潮・太平洋境界',
      warnText: '⚠ 列島の東・南は果てしない太平洋の外洋です。このまま進めば黒潮を越える大航海へ旅立ちます。',
      confirmText: '黒潮の海を越え、果てしない太平洋の彼方へと漕ぎ出しますか？',
      inWarn: (nx, ny) => (nx >= 0.54 && nx <= 0.74 && ny >= 0.65) || (nx >= 0.45 && ny >= 0.955) || (nx >= 0.94 && ny > 0.32),
      inTrigger: (nx, ny) => (nx >= 0.54 && nx <= 0.74 && ny >= 0.685) || (nx >= 0.45 && ny >= 0.972) || (nx >= 0.962 && ny > 0.32)
    }
  ];

  return {
    WORLD_SIZE,
    GIMMICK_CELL,
    ERA_LIMIT_SEC,
    STORAGE_KEY,
    REGION_LORE,
    REGION_BONUSES,
    KAIZUKA_TIERS,
    DIFFICULTY_TIERS,
    getMuraGroupRegion,
    isRegionConquered,
    getEquipmentMaxLevel,
    isEquipUnlocked,
    getKaizukaInfo,
    getActiveDifficultyConfig,
    MURAS,
    NATURAL_LANDMARKS,
    DOGU_DEFS,
    MAX_DOGU_LV,
    REGION_BOSS_DEFS,
    ONOGORO_DEF,
    ENDING_DEFS,
    FRONTIER_ZONES,
    CHARMS,
    UPGRADE_POOL,
    EVOLUTIONS,
    saveData,
    save,
    exportSaveCode,
    importSaveCode,
    resetAllSaveData,
    getElevation,
    getSeaLevel,
    getGimmickAtCell,
    getMuraState,
    isMuraActive
  };
})();

import { CERTIFICATE_TYPES } from '../certificates';
import {
  CREW_NATIONALITY_MODES,
  type CrewNationalityMode,
  getWorkplaceCountry,
  getWorkRegion,
  WORK_REGIONS,
  WORKPLACE_COUNTRIES,
} from '../locations';
import type { CoverNoteQuickTemplate } from '../profile-helpers';
import {
  MARITIME_DEPARTMENTS,
  MARITIME_RANKS,
  type MaritimeDepartment,
  type RouteScope,
} from '../ranks';
import { MARITIME_PORTS, VESSEL_TYPES } from '../vessels';
import type { AppLanguage } from './types';

type LocalizedMap = Record<AppLanguage, string>;
type NonViLanguage = Exclude<AppLanguage, 'vi'>;

const DEPARTMENT_FULL_NAMES: Record<MaritimeDepartment, LocalizedMap> = {
  DECK: {
    vi: MARITIME_DEPARTMENTS.DECK.nameVi,
    en: MARITIME_DEPARTMENTS.DECK.nameEn,
    zh: '甲板部',
    ja: '甲板部',
    ko: '갑판부',
  },
  ENGINE: {
    vi: MARITIME_DEPARTMENTS.ENGINE.nameVi,
    en: MARITIME_DEPARTMENTS.ENGINE.nameEn,
    zh: '轮机部',
    ja: '機関部',
    ko: '기관부',
  },
  ELECTRO: {
    vi: MARITIME_DEPARTMENTS.ELECTRO.nameVi,
    en: MARITIME_DEPARTMENTS.ELECTRO.nameEn,
    zh: '电机电子部',
    ja: '電気電子部',
    ko: '전기전자부',
  },
  GALLEY: {
    vi: MARITIME_DEPARTMENTS.GALLEY.nameVi,
    en: MARITIME_DEPARTMENTS.GALLEY.nameEn,
    zh: '事务餐饮部',
    ja: '司厨部',
    ko: '사주부 (조리)',
  },
};

const DEPARTMENT_FILTER_LABELS: Record<'ALL' | MaritimeDepartment, LocalizedMap> = {
  ALL: {
    vi: 'Tất cả bộ phận',
    en: 'All Departments',
    zh: '全部部门',
    ja: '全部門',
    ko: '전체 부서',
  },
  DECK: {
    vi: 'Boong (Deck)',
    en: 'Deck',
    zh: '甲板部 (Deck)',
    ja: '甲板部 (Deck)',
    ko: '갑판부 (Deck)',
  },
  ENGINE: {
    vi: 'Máy (Engine)',
    en: 'Engine',
    zh: '轮机部 (Engine)',
    ja: '機関部 (Engine)',
    ko: '기관부 (Engine)',
  },
  ELECTRO: {
    vi: 'Điện (ETO)',
    en: 'Electro (ETO)',
    zh: '电机 (ETO)',
    ja: '電気 (ETO)',
    ko: '전기 (ETO)',
  },
  GALLEY: {
    vi: 'Phục vụ (Galley)',
    en: 'Galley & Catering',
    zh: '餐饮部 (Galley)',
    ja: '司厨部 (Galley)',
    ko: '사주부 (Galley)',
  },
};

const RANK_EXTRA_NAMES: Record<string, { zh: string; ja: string; ko: string }> = {
  MASTER: { zh: '船长', ja: '船長', ko: '선장' },
  CHIEF_OFFICER: { zh: '大副', ja: '一等航海士', ko: '1등항해사' },
  SECOND_OFFICER: { zh: '二副', ja: '二等航海士', ko: '2등항해사' },
  THIRD_OFFICER: { zh: '三副', ja: '三等航海士', ko: '3등항해사' },
  DPO: { zh: '动力定位船员 (DPO)', ja: 'ダイナミックポジショニング士官 (DPO)', ko: '동적위치제어사관 (DPO)' },
  BOSUN: { zh: '水手长', ja: '甲板長 (ボースン)', ko: '갑판장 (보슨)' },
  PUMPMAN: { zh: '泵匠 (油轮/化学品船)', ja: 'ポンプマン', ko: '펌프맨' },
  ABLE_SEAMAN: { zh: '高级水手 (AB)', ja: '甲板手 (AB)', ko: '숙련갑판원 (AB)' },
  ORDINARY_SEAMAN: { zh: '普通水手 (OS)', ja: '甲板員 (OS)', ko: '보통갑판원 (OS)' },
  DECK_CADET: { zh: '甲板实习生', ja: '航海実習生', ko: '항해실습생' },
  CHIEF_ENGINEER: { zh: '轮机长', ja: '機関長', ko: '기관장' },
  SECOND_ENGINEER: { zh: '大管轮', ja: '一等機関士', ko: '1등기관사' },
  THIRD_ENGINEER: { zh: '二管轮', ja: '二等機関士', ko: '2등기관사' },
  FOURTH_ENGINEER: { zh: '三管轮', ja: '三等機関士', ko: '3등기관사' },
  CARGO_ENGINEER: { zh: '货物工程师 / 燃气工程师', ja: 'カーゴ・ガスエンジニア', ko: '카고 / 가스 엔지니어' },
  REEFER_ENGINEER: { zh: '冷藏工程师 / 冷藏工', ja: 'リーファーエンジニア', ko: '리퍼 엔지니어 (냉동기)' },
  FITTER: { zh: '机工长 / 铜匠焊工', ja: '操機長 / フィッター', ko: '조기장 / 용접사' },
  OILER: { zh: '值班机工 (Oiler)', ja: '操機手 (オイラー)', ko: '조기수 (오일러)' },
  WIPER: { zh: '见习机工 (Wiper)', ja: '機関員 (ワイパー)', ko: '기관원 (와이퍼)' },
  ENGINE_CADET: { zh: '轮机实习生', ja: '機関実習生', ko: '기관실습생' },
  ETO: { zh: '电子电气员 (ETO)', ja: '電子電気士官 (ETO)', ko: '전자전기사관 (ETO)' },
  ETR: { zh: '电机员 (ETR)', ja: '電気部員 (ETR)', ko: '전기원 (ETR)' },
  ELECTRO_CADET: { zh: '电机实习生', ja: '電気電子実習生', ko: '전자전기실습생' },
  CHIEF_COOK: { zh: '大厨 (船舶厨师长)', ja: '司厨長 (チーフコック)', ko: '조리장' },
  SECOND_COOK: { zh: '二厨 / 船上厨师', ja: '調理師 (セカンドコック)', ko: '조리사 (세컨드쿡)' },
  MESSMAN: { zh: '服务员', ja: '司厨員 (メスマン)', ko: '조리원 (메스맨)' },
};

const VESSEL_EXTRA_NAMES: Record<string, { zh: string; ja: string; ko: string }> = {
  BULK_CARRIER: { zh: '散货船', ja: 'ばら積み船 (バルク)', ko: '벌크선 (산적화물선)' },
  CONTAINER: { zh: '集装箱船', ja: 'コンテナ船', ko: '컨테이너선' },
  GENERAL_CARGO: { zh: '杂货船 / 多用途船', ja: '一般貨物船', ko: '일반화물선' },
  OIL_TANKER: { zh: '油轮', ja: '原油・石油タンカー', ko: '유조선 (오일탱커)' },
  CHEMICAL_TANKER: { zh: '化学品船', ja: 'ケミカルタンカー', ko: '케미컬 탱커' },
  LPG_LNG_CARRIER: { zh: '液化气船 (LPG/LNG)', ja: 'LPG / LNG ガス運搬船', ko: 'LPG / LNG 가스운반선' },
  OFFSHORE_VESSEL: { zh: '海工辅助船 (AHTS/PSV)', ja: 'オフショア支援船 (AHTS/PSV)', ko: '해양플랜트 지원선 (AHTS/PSV)' },
  RO_RO_CAR_CARRIER: { zh: '滚装船 / 汽车运输船 (PCC/PCTC)', ja: '自動車運搬船 / Ro-Ro船 (PCC/PCTC)', ko: '자동차운반선 / 로로선 (PCC/PCTC)' },
  REEFER_VESSEL: { zh: '冷藏运输船 (Reefer)', ja: '冷凍・冷蔵運搬船 (リーファー)', ko: '냉동운반선 (리퍼선)' },
  PASSENGER_CRUISE: { zh: '客轮 / 邮轮', ja: '旅客船・クルーズ船', ko: '여객선 / 크루즈선' },
  VRSB_COASTAL: { zh: '江海直达沿海船 (VR-SB)', ja: '河川・沿海兼用船 (VR-SB)', ko: '연안·하천 겸용선 (VR-SB)' },
  DREDGER_CONSTRUCTION: { zh: '工程船 / 挖泥船', ja: '浚渫船・海洋作業船', ko: '준설선 / 해양공사선' },
  TUG_BARGE: { zh: '拖轮 / 自航驳船', ja: 'タグボート / 自航バージ', ko: '예인선 / 자항바지선' },
};

const PORT_EXTRA_NAMES: Record<string, { zh: string; ja: string; ko: string }> = {
  VN_HPH: { zh: '海防港 / 沥县港', ja: 'ハイフォン港 / ラックフエン', ko: '하이퐁항 / 락후옌' },
  VN_QNI: { zh: '广宁港 / 盖麟港', ja: 'クアンニン港 / カイラン', ko: '꽝닌항 / 까이란' },
  VN_NSN: { zh: '宜山港 (清化)', ja: 'ギソン港 (タインホア)', ko: '응이선항 (탄호아)' },
  VN_DAD: { zh: '岘港仙沙港', ja: 'ダナン港 (ティエンサ)', ko: '다낭항 (티엔사)' },
  VN_DQT: { zh: '容橘港 (广义)', ja: 'ズンクワット港 (クアンガイ)', ko: '중꿧항 (꽝응아이)' },
  VN_QNH: { zh: '归仁港', ja: 'クイニョン港', ko: '꾸이년항' },
  VN_SGN: { zh: '胡志明市港 (吉莱)', ja: 'ホーチミン港 (カットライ)', ko: '호치민항 (깟라이)' },
  VN_CMT: { zh: '盖梅-市布 / 头顿港', ja: 'カイメップ・ブンタウ港', ko: '까이멥·붕따우항' },
  VN_VCA: { zh: '芹苴港 (湄公河三角洲)', ja: 'カントー港', ko: '껀터항' },
  SG_SIN: { zh: '新加坡港 (国际登船)', ja: 'シンガポール港', ko: '싱가포르항' },
  HK_HKG: { zh: '香港港', ja: '香港港', ko: '홍콩항' },
  KR_PUS: { zh: '釜山港 (韩国)', ja: '釜山港 (韓国)', ko: '부산항 (대한민국)' },
  KR_USN: { zh: '蔚山 / 仁川港 (韩国)', ja: '蔚山・仁川港 (韓国)', ko: '울산 / 인천항 (대한민국)' },
  JP_TYO: { zh: '东京 / 横滨港 (日本)', ja: '東京・横浜港 (日本)', ko: '도쿄 / 요코하마항 (일본)' },
  JP_UKB: { zh: '神户 / 大阪港 (日本)', ja: '神戸・大阪港 (日本)', ko: '고베 / 오사카항 (일본)' },
  AE_FJR: { zh: '富查伊拉 / 杰贝阿里港 (阿联酋)', ja: 'フジャイラ・ジェベルアリ港 (UAE)', ko: '푸자이라 / 제벨알리항 (UAE)' },
  QA_RLF: { zh: '拉斯拉凡 LNG 港 (卡塔尔)', ja: 'ラスラファン LNG 港 (カタール)', ko: '라스라판 LNG항 (카타르)' },
  NL_RTM: { zh: '鹿特丹港 (荷兰)', ja: 'ロッテルダム港 (オランダ)', ko: '로테르담항 (네덜란드)' },
  DE_HAM: { zh: '汉堡港 (德国)', ja: 'ハンブルク港 (ドイツ)', ko: '함부르크항 (독일)' },
  NO_SVG: { zh: '斯塔万格海工基地 (挪威)', ja: 'スタヴァンゲル海洋基地 (ノルウェー)', ko: '스타방에르 오프쇼어 기지 (노르웨이)' },
  AU_PHE: { zh: '黑德兰港 / 丹皮尔 (澳大利亚)', ja: 'ポートヘッドランド港 (オーストラリア)', ko: '포트헤들랜드 / 댐피어항 (호주)' },
  PA_BLB: { zh: '巴尔博亚 / 科隆港 (巴拿马)', ja: 'バルボア・コロン港 (パナマ)', ko: '발보아 / 콜론항 (파나마)' },
  US_HOU: { zh: '休斯顿 / 墨西哥湾港 (美国)', ja: 'ヒューストン港 (アメリカ)', ko: '휴스턴 / 걸프코스트항 (미국)' },
};

const CERT_EXTRA_NAMES: Record<string, { zh: string; ja: string; ko: string }> = {
  SEAMAN_BOOK: { zh: '海员证 / 船员服务簿 (Seaman Book)', ja: '船員手帳 (Seaman Book)', ko: '선원수첩 (Seaman Book)' },
  PASSPORT: { zh: '普通护照 (Passport)', ja: 'パスポート (旅券)', ko: '여권 (Passport)' },
  NATIONAL_ID: { zh: '公民身份证 (ID Card)', ja: '国民身分証明書 (ID)', ko: '주민등록증 / 신분증' },
  US_VISA_C1D: { zh: '美国船员过境签证 (US Visa C1/D)', ja: '米国船員ビザ (US Visa C1/D)', ko: '미국 선원 비자 (US Visa C1/D)' },
  SCHENGEN_MCV_VISA: { zh: '申根船员签证 / 澳大利亚海员签证 (MCV)', ja: 'シェンゲン船員ビザ / 豪州MCVビザ', ko: '솅겐 선원비자 / 호주 MCV 비자' },
  FLAG_STATE_ENDORSEMENT: { zh: '船旗国签注认可证书 (Flag Endorsement)', ja: '旗国承認状 (Flag Endorsement / COR)', ko: '기국 면허인정서 (Flag Endorsement)' },
  COC_STCW_OFFICER: { zh: '海船高级船员适任证书 (STCW CoC)', ja: '海技免状 (STCW 士官 CoC)', ko: '해기사 면허증 (STCW 사관 CoC)' },
  COC_DECK_MGMT_3000GT: { zh: '甲板管理级适任证书 (>= 3,000 GT)', ja: '船長・一等航海士免状 (>= 3,000 GT)', ko: '선장/1항사 해기사면허 (>= 3,000 GT)' },
  COC_DECK_MGMT_500_3000GT: { zh: '甲板管理级适任证书 (500-3,000 GT)', ja: '船長・一等航海士免状 (500-3,000 GT)', ko: '선장/1항사 해기사면허 (500-3,000 GT)' },
  COC_DECK_OPER_500GT: { zh: '甲板值班驾驶员适任证书 (>= 500 GT)', ja: '航海当直士官免状 (STCW II/1)', ko: '항해당직사관 면허 (STCW II/1)' },
  COC_ENGINE_MGMT_3000KW: { zh: '轮机管理级适任证书 (>= 3,000 kW)', ja: '機関長・一等機関士免状 (>= 3,000 kW)', ko: '기관장/1기사 해기사면허 (>= 3,000 kW)' },
  COC_ENGINE_MGMT_750_3000KW: { zh: '轮机管理级适任证书 (750-3,000 kW)', ja: '機関長・一等機関士免状 (750-3,000 kW)', ko: '기관장/1기사 해기사면허 (750-3,000 kW)' },
  COC_ENGINE_OPER_750KW: { zh: '轮机值班轮机员适任证书 (>= 750 kW)', ja: '機関当直士官免状 (STCW III/1)', ko: '기관당직사관 면허 (STCW III/1)' },
  COC_ETO_III6: { zh: '电子电气员适任证书 (STCW III/6)', ja: '電子電気士官適任証書 (STCW III/6)', ko: '전자전기사관 면허 (STCW III/6)' },
  COP_STCW_RATING: { zh: '值班水手 / 值班机工适任证书 (CoP)', ja: '当直部員・熟練部員証明書 (CoP)', ko: '당직부원 / 숙련부원 자격증 (CoP)' },
  COP_ABLE_SEAFARER_DECK_II5: { zh: '高级值班水手适任证书 (STCW II/5)', ja: '有能甲板部員証明書 (STCW II/5)', ko: '숙련갑판원 자격증 (STCW II/5)' },
  COP_ABLE_SEAFARER_ENGINE_III5: { zh: '高级值班机工适任证书 (STCW III/5)', ja: '有能機関部員証明書 (STCW III/5)', ko: '숙련기관원 자격증 (STCW III/5)' },
  COC_DOMESTIC_VRSB: { zh: '内河 / 沿海江海船适任证书 (VR-SB)', ja: '内航・VR-SB 海技免状', ko: '내항 / 연안 VR-SB 해기사 면허' },
  MLC_SHIPS_COOK: { zh: '海船船员厨师资格证书 (MLC 3.2)', ja: '船舶料理士資格証明書 (MLC 3.2)', ko: '선박조리사 자격증 (MLC 3.2)' },
  STCW_BST: { zh: '基本安全培训合格证 (BST)', ja: '基本訓練証明書 (BST)', ko: '기초안전교육 이수증 (BST)' },
  STCW_PSCRB: { zh: '精通救生艇筏和救助艇 (PSCRB)', ja: '救命艇手適任証書 (PSCRB)', ko: '구명정수 자격증 (PSCRB)' },
  STCW_AFF: { zh: '高级消防培训合格证 (AFF)', ja: '上級消火訓練証明書 (AFF)', ko: '상급소화교육 이수증 (AFF)' },
  STCW_MFA_MC: { zh: '精通船上急救 / 船上医护 (MFA / MC)', ja: '応急医療・船舶医療証明書 (MFA/MC)', ko: '응급처치 / 의료관리자 자격증 (MFA/MC)' },
  STCW_SECURITY_SDSD_SSO: { zh: '保安职责 / 船舶保安员证书 (SDSD / SSO)', ja: '保安業務 / 船舶保安職員 (SDSD/SSO)', ko: '선박보안직무 / 보안책임자 (SDSD/SSO)' },
  STCW_ECDIS: { zh: '电子海图显示与信息系统 (ECDIS)', ja: '電子海図情報表示装置 (ECDIS)', ko: '전자해도표시시스템 (ECDIS)' },
  STCW_GMDSS: { zh: '全球海上遇险与安全系统通用操作员 (GMDSS)', ja: 'GMDSS 一般無線通信士 (GOC)', ko: 'GMDSS 일반무선통신사 (GOC)' },
  STCW_TANKER_BASIC: { zh: '油船/化学品船/液化气船基本培训 (Basic Tanker)', ja: 'タンカー基本訓練 (Basic Tanker)', ko: '탱커 기초교육 (Basic Tanker)' },
  STCW_TANKER_ADVANCED: { zh: '油船/化学品船/液化气船高级培训 (Advanced Tanker)', ja: 'タンカー上級訓練 (Advanced Tanker)', ko: '탱커 상급교육 (Advanced Tanker)' },
  STCW_IGF_DUAL_FUEL: { zh: '使用气体或低闪点燃料船舶培训 (IGF Code)', ja: 'IGFコード低引火点燃料船訓練', ko: 'IGF 코드 가스연료추진선 교육' },
  STCW_HIGH_VOLTAGE: { zh: '船舶高压电操作与安全证书 (>1000V)', ja: '船舶高電圧安全操作訓練 (>1000V)', ko: '선박 고전압 안전운용 자격 (>1000V)' },
  DP_NI_CERTIFICATE: { zh: '英国航海学会动力定位证书 (NI DP)', ja: 'NI ダイナミックポジショニング証書 (DP)', ko: 'NI 동적위치제어 자격증 (DP)' },
  OFFSHORE_BOSIET_HUET: { zh: '海上石油平台救生及直升机水下逃生 (BOSIET)', ja: 'オフショア安全・ヘリ脱出訓練 (BOSIET)', ko: '해양플랜트 기초안전 및 헬기탈출 (BOSIET)' },
  MEDICAL_FITNESS_MLC: { zh: '海员健康证明 (MLC 2006)', ja: '船員健康証明書 (MLC 2006)', ko: '선원 건강진단서 (MLC 2006)' },
  PEME_PI_CLUB: { zh: '保赔协会指定上船前体检 (P&I PEME)', ja: 'P&Iクラブ指定乗船前健康診断 (PEME)', ko: 'P&I 클럽 지정 승선전 건강검진 (PEME)' },
  YELLOW_FEVER_VACCINE: { zh: '国际预防接种证书 (黄热病)', ja: '国際予防接種証明書 (黄熱病)', ko: '국제예방접종증명서 (황열병)' },
  MARLINS_ENGLISH: { zh: '海事英语证书 (Marlins / CES)', ja: '海事英語検定 (Marlins / CES)', ko: '해사영어 자격증 (Marlins / CES)' },
};

const WORK_REGION_NAMES: Record<string, { full: LocalizedMap; short: LocalizedMap }> = {
  ALL: {
    full: { vi: 'Tất cả khu vực', en: 'All Regions', zh: '全部区域', ja: '全地域', ko: '전체 권역' },
    short: { vi: 'Toàn cầu', en: 'Global', zh: '全球', ja: 'グローバル', ko: '글로벌' },
  },
  VIETNAM: {
    full: { vi: 'Việt Nam', en: 'Vietnam', zh: '越南', ja: 'ベトナム', ko: '베트남' },
    short: { vi: 'Việt Nam', en: 'Vietnam', zh: '越南', ja: 'ベトナム', ko: '베트남' },
  },
  SOUTHEAST_ASIA: {
    full: { vi: 'Đông Nam Á', en: 'Southeast Asia', zh: '东南亚', ja: '東南アジア', ko: '동남아시아' },
    short: { vi: 'Đông Nam Á', en: 'SE Asia', zh: '东南亚', ja: '東南アジア', ko: '동남아' },
  },
  EAST_ASIA: {
    full: { vi: 'Đông Bắc Á', en: 'East Asia', zh: '东北亚', ja: '東アジア', ko: '동북아시아' },
    short: { vi: 'Đông Bắc Á', en: 'East Asia', zh: '东北亚', ja: '東アジア', ko: '동북아' },
  },
  MIDDLE_EAST: {
    full: { vi: 'Trung Đông', en: 'Middle East', zh: '中东地区', ja: '中東', ko: '중동' },
    short: { vi: 'Trung Đông', en: 'Middle East', zh: '中东', ja: '中東', ko: '중동' },
  },
  EUROPE: {
    full: { vi: 'Châu Âu', en: 'Europe', zh: '欧洲', ja: 'ヨーロッパ', ko: '유럽' },
    short: { vi: 'Châu Âu', en: 'Europe', zh: '欧洲', ja: '欧州', ko: '유럽' },
  },
  AMERICAS_OCEANIA: {
    full: {
      vi: 'Châu Mỹ & Châu Úc',
      en: 'Americas & Oceania',
      zh: '美洲与大洋洲',
      ja: '米州・オセアニア',
      ko: '미주 & 오세아니아',
    },
    short: {
      vi: 'Úc & Châu Mỹ',
      en: 'AU & Americas',
      zh: '澳美航区',
      ja: '豪州・米州',
      ko: '호주·미주',
    },
  },
};

const COUNTRY_EXTRA_NAMES: Record<
  string,
  { zh: string; ja: string; ko: string; hub: Record<NonViLanguage, string> }
> = {
  VN: {
    zh: '越南',
    ja: 'ベトナム',
    ko: '베트남',
    hub: {
      en: 'Hai Phong, Cai Mep - Vung Tau, HCMC, Da Nang',
      zh: '海防、盖梅-头顿、胡志明市、岘港',
      ja: 'ハイフォン、カイメップ・ブンタウ、ホーチミン、ダナン',
      ko: '하이퐁, 까이멥-붕따우, 호치민, 다낭',
    },
  },
  SG: {
    zh: '新加坡',
    ja: 'シンガポール',
    ko: '싱가포르',
    hub: {
      en: 'Port of Singapore, Jurong, Tuas Mega Port',
      zh: '新加坡港、裕廊港、大士超级港',
      ja: 'シンガポール港、ジュロン、トゥアス・メガポート',
      ko: '싱가포르항, 주롱, 투아스 메가포트',
    },
  },
  JP: {
    zh: '日本',
    ja: '日本',
    ko: '일본',
    hub: {
      en: 'Tokyo / Yokohama, Kobe, Osaka',
      zh: '东京 / 横滨、神户、大阪',
      ja: '東京・横浜、神戸、大阪',
      ko: '도쿄 / 요코하마, 고베, 오사카',
    },
  },
  KR: {
    zh: '韩国',
    ja: '韓国',
    ko: '대한민국',
    hub: {
      en: 'Busan, Ulsan, Incheon',
      zh: '釜山、蔚山、仁川',
      ja: '釜山、蔚山、仁川',
      ko: '부산, 울산, 인천',
    },
  },
  HK: {
    zh: '中国香港',
    ja: '香港',
    ko: '홍콩',
    hub: {
      en: 'Kwai Tsing, Victoria Harbour',
      zh: '葵青货柜码头、维多利亚港',
      ja: '葵青コンテナターミナル、ビクトリア港',
      ko: '콰이칭 터미널, 빅토리아항',
    },
  },
  AE: {
    zh: '阿联酋 (迪拜)',
    ja: 'UAE (ドバイ)',
    ko: 'UAE (두바이)',
    hub: {
      en: 'Fujairah, Jebel Ali, Abu Dhabi Offshore',
      zh: '富查伊拉、杰贝阿里、阿布扎比海工基地',
      ja: 'フジャイラ、ジェベルアリ、アブダビ沖',
      ko: '푸자이라, 제벨알리, 아부다비 오프쇼어',
    },
  },
  QA: {
    zh: '卡塔尔',
    ja: 'カタール',
    ko: '카타르',
    hub: {
      en: 'Ras Laffan LNG, Doha',
      zh: '拉斯拉凡 LNG 港、多哈',
      ja: 'ラスラファン LNG、ドーハ',
      ko: '라스라판 LNG, 도하',
    },
  },
  NL: {
    zh: '荷兰',
    ja: 'オランダ',
    ko: '네덜란드',
    hub: {
      en: 'Rotterdam Europort, Amsterdam',
      zh: '鹿特丹欧洲港、阿姆斯特丹',
      ja: 'ロッテルダム・ユーロポート、アムステルダム',
      ko: '로테르담 유로포트, 암스테르담',
    },
  },
  DE: {
    zh: '德国',
    ja: 'ドイツ',
    ko: '독일',
    hub: {
      en: 'Hamburg, Bremerhaven',
      zh: '汉堡、不来梅哈芬',
      ja: 'ハンブルク、ブレーマーハーフェン',
      ko: '함부르크, 브레머하펜',
    },
  },
  NO: {
    zh: '挪威',
    ja: 'ノルウェー',
    ko: '노르웨이',
    hub: {
      en: 'Stavanger, Bergen (North Sea Offshore)',
      zh: '斯塔万格、卑尔根（北海海工）',
      ja: 'スタヴァンゲル、ベルゲン（北海オフショア）',
      ko: '스타방에르, 베르겐 (북해 오프쇼어)',
    },
  },
  AU: {
    zh: '澳大利亚',
    ja: 'オーストラリア',
    ko: '호주',
    hub: {
      en: 'Port Hedland, Dampier, Melbourne',
      zh: '黑德兰港、丹皮尔、墨尔本',
      ja: 'ポートヘッドランド、ダンピア、メルボルン',
      ko: '포트헤들랜드, 댐피어, 멜버른',
    },
  },
  PA: {
    zh: '巴拿马',
    ja: 'パナマ',
    ko: '파나마',
    hub: {
      en: 'Balboa, Colón (Panama Canal)',
      zh: '巴尔博亚、科隆（巴拿马运河）',
      ja: 'バルボア、コロン（パナマ運河）',
      ko: '발보아, 콜론 (파나마 운하)',
    },
  },
  US: {
    zh: '美国',
    ja: 'アメリカ',
    ko: '미국',
    hub: {
      en: 'Houston, US Gulf Coast',
      zh: '休斯顿、美国墨西哥湾沿岸',
      ja: 'ヒューストン、米国メキシコ湾岸',
      ko: '휴스턴, 미국 걸프코스트',
    },
  },
};

const CREW_NATIONALITY_TRANSLATIONS: Record<
  CrewNationalityMode,
  { label: LocalizedMap; badge: LocalizedMap }
> = {
  OPEN_GLOBAL: {
    label: {
      vi: CREW_NATIONALITY_MODES.OPEN_GLOBAL.labelVi,
      en: CREW_NATIONALITY_MODES.OPEN_GLOBAL.labelEn,
      zh: '面向多国籍船员开放',
      ja: '多国籍クルー応募可',
      ko: '다국적 선원 지원 가능',
    },
    badge: {
      vi: CREW_NATIONALITY_MODES.OPEN_GLOBAL.badgeVi,
      en: '🌏 Open Multi-Nat',
      zh: '🌏 开放多国籍',
      ja: '🌏 多国籍可',
      ko: '🌏 다국적 오픈',
    },
  },
  MIXED_INTERNATIONAL: {
    label: {
      vi: CREW_NATIONALITY_MODES.MIXED_INTERNATIONAL.labelVi,
      en: CREW_NATIONALITY_MODES.MIXED_INTERNATIONAL.labelEn,
      zh: '国际混派船员',
      ja: '国際混乗クルー',
      ko: '국제 혼승 선원',
    },
    badge: {
      vi: CREW_NATIONALITY_MODES.MIXED_INTERNATIONAL.badgeVi,
      en: '🌐 Mixed Intl Crew',
      zh: '🌐 国际混派',
      ja: '🌐 国際混乗',
      ko: '🌐 국제 혼승',
    },
  },
  VIETNAM_CREW: {
    label: {
      vi: CREW_NATIONALITY_MODES.VIETNAM_CREW.labelVi,
      en: CREW_NATIONALITY_MODES.VIETNAM_CREW.labelEn,
      zh: '全套越南籍船员',
      ja: 'ベトナム人クルー',
      ko: '베트남 선원 구성',
    },
    badge: {
      vi: CREW_NATIONALITY_MODES.VIETNAM_CREW.badgeVi,
      en: '🇻🇳 Vietnamese Crew',
      zh: '🇻🇳 越南船员',
      ja: '🇻🇳 ベトナム船員',
      ko: '🇻🇳 베트남 선원',
    },
  },
};


const COVER_NOTE_TEMPLATE_TRANSLATIONS: Record<
  string,
  Record<NonViLanguage, { label: string; content: string }>
> = {
  'ready-urgent': {
    en: {
      label: 'Ready for urgent relief',
      content:
        'All my STCW certificates, Seaman Book, and MLC medical fitness certificate are valid with long validity. I can report at the port immediately for urgent crew change.',
    },
    zh: {
      label: '随时可急招换班',
      content:
        '本人全套 STCW 证书、海员证与 MLC 健康证均在有效期内，可随时前往港口配合公司紧急换班登船。',
    },
    ja: {
      label: '緊急交代・即日乗船可',
      content:
        'STCW証書・船員手帳・MLC健康証明書すべて有効期限に余裕があり、貴社スケジュールに合わせて直ちに乗船手続きが可能です。',
    },
    ko: {
      label: '긴급 교대 즉시 승선 가능',
      content:
        'STCW 증서, 선원수첩 및 MLC 건강진단서 모두 충분한 유효기간을 보유하고 있으며, 회사 일정에 맞춰 즉시 항구 승선 수속이 가능합니다.',
    },
  },
  'experienced-same-vessel': {
    en: {
      label: 'Matching rank & vessel experience',
      content:
        'I have hands-on experience in this exact rank on vessels of comparable tonnage and main engine type, familiar with PSC/ISM audits and ready for technical interview.',
    },
    zh: {
      label: '证书与同类船型资历齐全',
      content:
        '本人具备同职务、同吨位及同型号主机船舶的实际工作经验，熟悉 PSC/ISM 检查流程，随时可参加专业面试。',
    },
    ja: {
      label: '同職位・同等船型の実績あり',
      content:
        '同等トン数・主機の船舶にて同職位の実務経験があり、PSC/ISM検査対応にも精通しています。専門面接にすぐ対応可能です。',
    },
    ko: {
      label: '동일 직책 & 동급 선박 경력 보유',
      content:
        '동급 톤수 및 주기관 선박에서 동일 직책 실무 경력을 보유하고 있으며, PSC/ISM 검사 절차에 익숙해 즉시 기술 면접이 가능합니다.',
    },
  },
  'long-term-commitment': {
    en: {
      label: 'Seeking long-term re-joining',
      content:
        'I am looking for a reputable shipowner or crewing partner for long-term repeat contracts, bringing strong discipline and strict adherence to onboard safety.',
    },
    zh: {
      label: '期望长期稳定合作',
      content:
        '期望与信誉良好的船东/管理公司建立长期续签合作关系，工作严谨自律，严格执行船上安全管理规范。',
    },
    ja: {
      label: '長期継続乗船を希望',
      content:
        '信頼できる船主・配乗会社様との長期的な再乗船を希望しており、規律ある行動と船上安全基準の厳守を徹底します。',
    },
    ko: {
      label: '장기 재승선 근무 희망',
      content:
        '신뢰할 수 있는 선주사 및 선원관리사와 장기 재승선 계약을 희망하며, 투철한 규율과 선박 안전 규정을 철저히 준수합니다.',
    },
  },
  'cadet-promotion': {
    en: {
      label: 'Cadet / Ready for promotion',
      content:
        'I hold all required STCW competency and basic safety certificates, am eager to learn onboard operations quickly, and am ready to join immediately.',
    },
    zh: {
      label: '实习生 / 申请晋升职务',
      content:
        '本人已考齐 STCW 专业及基本安全培训证书，虚心好学、吃苦耐劳，随时准备登船履职。',
    },
    ja: {
      label: '実習生・昇進希望',
      content:
        'STCW専門および基本安全訓練証書を取得済みで、船上実務を積極的に吸収し即座に任務へ取り組む意欲があります。',
    },
    ko: {
      label: '실습생 / 직책 승진 지원',
      content:
        'STCW 전문 및 기초안전 증서를 모두 취득했으며, 성실한 자세로 선상 실무를 빠르게 익혀 즉시 임무를 수행할 준비가 되어 있습니다.',
    },
  },
};

const ROUTE_SCOPE_CHIP: Record<RouteScope, LocalizedMap> = {
  DOMESTIC_VRSB: {
    vi: 'Nội địa / VR-SB',
    en: 'Domestic / VR-SB',
    zh: '国内沿海 / VR-SB',
    ja: '内航 / VR-SB',
    ko: '내항 / VR-SB',
  },
  INTERNATIONAL: {
    vi: 'Viễn dương (STCW)',
    en: 'International (STCW)',
    zh: '远洋国际 (STCW)',
    ja: '外航 (STCW)',
    ko: '외항 원양 (STCW)',
  },
  BOTH: {
    vi: 'Nội địa & Viễn dương',
    en: 'Domestic & International',
    zh: '国内与国际航线',
    ja: '内航・外航',
    ko: '내항 및 외항',
  },
};

const ROUTE_SCOPE_HERO: Record<RouteScope, LocalizedMap> = {
  DOMESTIC_VRSB: {
    vi: 'TUYẾN NỘI ĐỊA / VR-SB',
    en: 'DOMESTIC / VR-SB ROUTE',
    zh: '国内沿海 / VR-SB 航线',
    ja: '内航 / VR-SB 航路',
    ko: '내항 / VR-SB 항로',
  },
  INTERNATIONAL: {
    vi: 'TUYẾN VIỄN DƯƠNG (STCW)',
    en: 'INTERNATIONAL ROUTE (STCW)',
    zh: '国际远洋航线 (STCW)',
    ja: '外航ルート (STCW)',
    ko: '외항 원양 항로 (STCW)',
  },
  BOTH: {
    vi: 'NỘI ĐỊA & VIỄN DƯƠNG (STCW)',
    en: 'DOMESTIC & INTERNATIONAL (STCW)',
    zh: '国内及远洋航线 (STCW)',
    ja: '内航・外航 (STCW)',
    ko: '내항 및 외항 (STCW)',
  },
};

const COMPANY_TYPE_LABELS: Record<'SHIPOWNER' | 'MANNING_AGENCY', LocalizedMap> = {
  SHIPOWNER: {
    vi: 'Chủ tàu trực tiếp',
    en: 'Direct Shipowner',
    zh: '直接船东',
    ja: '直営船主',
    ko: '직접 선주사',
  },
  MANNING_AGENCY: {
    vi: 'Manning Agency',
    en: 'Manning Agency',
    zh: '船员派遣机构',
    ja: '船員配乗会社 (Manning)',
    ko: '선원관리사 (Manning)',
  },
};

const VERIFY_STATUS_LABELS: Record<string, LocalizedMap> = {
  VERIFIED: {
    vi: 'Đã xác thực',
    en: 'Verified',
    zh: '已认证',
    ja: '認証済み',
    ko: '인증 완료',
  },
  PENDING: {
    vi: 'Chờ duyệt KYC',
    en: 'Pending KYC',
    zh: '待KYC审核',
    ja: 'KYC審査待ち',
    ko: 'KYC 심사 대기',
  },
  REJECTED: {
    vi: 'Đã từ chối',
    en: 'Rejected',
    zh: '已拒绝',
    ja: '却下',
    ko: '반려됨',
  },
  UNVERIFIED: {
    vi: 'Chưa xác thực',
    en: 'Unverified',
    zh: '未认证',
    ja: '未認証',
    ko: '미인증',
  },
};

const APPLICATION_STAGE_LABELS: Record<string, { numbered: LocalizedMap; plain: LocalizedMap }> = {
  APPLIED: {
    numbered: { vi: '1. Đã nộp', en: '1. Applied', zh: '1. 已投递', ja: '1. 応募済', ko: '1. 지원 완료' },
    plain: { vi: 'Đã nộp', en: 'Applied', zh: '已投递', ja: '応募済', ko: '지원 완료' },
  },
  SHORTLISTED: {
    numbered: { vi: '2. Sơ loại', en: '2. Shortlisted', zh: '2. 初筛通过', ja: '2. 書類通過', ko: '2. 서류 통과' },
    plain: { vi: 'Sơ loại', en: 'Shortlisted', zh: '初筛通过', ja: '書類通過', ko: '서류 통과' },
  },
  INTERVIEW: {
    numbered: { vi: '3. Phỏng vấn', en: '3. Interview', zh: '3. 面试安排', ja: '3. 面接', ko: '3. 면접' },
    plain: { vi: 'Hẹn phỏng vấn', en: 'Interview', zh: '面试', ja: '面接予定', ko: '면접 예정' },
  },
  OFFERED: {
    numbered: { vi: '4. Chờ xuống tàu', en: '4. Offered', zh: '4. 待上船', ja: '4. 乗船内定', ko: '4. 승선 대기' },
    plain: { vi: 'Chốt chờ tàu', en: 'Offer / Standby', zh: '录用待派', ja: '乗船内定', ko: '승선 확정' },
  },
  SIGNED_ON: {
    numbered: { vi: '5. Đã nhập tàu', en: '5. Signed On', zh: '5. 已登船', ja: '5. 乗船完了', ko: '5. 승선 완료' },
    plain: { vi: 'Đã nhập tàu', en: 'Signed On', zh: '已登船', ja: '乗船完了', ko: '승선 완료' },
  },
  REJECTED: {
    numbered: { vi: 'Từ chối', en: 'Rejected', zh: '未录用', ja: '不採用', ko: '불합격' },
    plain: { vi: 'Từ chối', en: 'Reject', zh: '拒绝', ja: '不採用', ko: '거절' },
  },
  WITHDRAWN: {
    numbered: { vi: 'Đã rút đơn', en: 'Withdrawn', zh: '已撤回', ja: '取下げ', ko: '지원 철회' },
    plain: { vi: 'Đã rút đơn', en: 'Withdrawn', zh: '已撤回', ja: '取下げ', ko: '지원 철회' },
  },
};

const JOB_STATUS_LABELS: Record<string, LocalizedMap> = {
  DRAFT: { vi: 'Bản nháp', en: 'Draft', zh: '草稿', ja: '下書き', ko: '임시저장' },
  PENDING_KYC: { vi: 'Chờ duyệt KYC', en: 'Pending KYC', zh: '待KYC审核', ja: 'KYC審査待ち', ko: 'KYC 심사 대기' },
  ACTIVE: { vi: 'Đang tuyển', en: 'Active', zh: '招聘中', ja: '募集中', ko: '모집 중' },
  PAUSED: { vi: 'Tạm dừng', en: 'Paused', zh: '已暂停', ja: '一時停止', ko: '일시 중지' },
  CLOSED: { vi: 'Đã đóng', en: 'Closed', zh: '已关闭', ja: '募集終了', ko: '마감' },
};

const COMPANY_MEMBER_ROLE_LABELS: Record<string, LocalizedMap> = {
  OWNER: { vi: 'Chủ sở hữu (Owner)', en: 'Owner', zh: '所有者', ja: 'オーナー', ko: '소유자' },
  RECRUITER: { vi: 'Chuyên viên Crewing', en: 'Recruiter', zh: '招聘专员', ja: '採用担当者', ko: '채용 담당자' },
  VIEWER: { vi: 'Chỉ xem (Viewer)', en: 'Viewer', zh: '只读成员', ja: '閲覧者', ko: '열람자' },
};

const INVITATION_STATUS_LABELS: Record<string, LocalizedMap> = {
  PENDING: { vi: 'Chờ phản hồi', en: 'Pending', zh: '待回复', ja: '回答待ち', ko: '응답 대기' },
  ACCEPTED: { vi: 'Đã chấp nhận', en: 'Accepted', zh: '已接受', ja: '承諾済み', ko: '수락함' },
  DECLINED: { vi: 'Đã từ chối', en: 'Declined', zh: '已拒绝', ja: '辞退', ko: '거절함' },
  EXPIRED: { vi: 'Đã hết hạn', en: 'Expired', zh: '已过期', ja: '期限切れ', ko: '만료됨' },
};

const INTERVIEW_CONFIRMATION_LABELS: Record<string, LocalizedMap> = {
  PENDING: { vi: 'Chờ xác nhận', en: 'Pending', zh: '待确认', ja: '確認待ち', ko: '확인 대기' },
  CONFIRMED: { vi: 'Đã xác nhận', en: 'Confirmed', zh: '已确认', ja: '確定済み', ko: '확정됨' },
  DECLINED: { vi: 'Không tham gia', en: 'Declined', zh: '已拒绝', ja: '辞退', ko: '불참' },
};

const OFFER_STATUS_LABELS: Record<string, LocalizedMap> = {
  PENDING: { vi: 'Chờ thuyền viên xác nhận', en: 'Pending Seafarer', zh: '待船员确认', ja: '船員確認待ち', ko: '선원 확인 대기' },
  ACCEPTED: { vi: 'Đã chấp nhận Offer', en: 'Accepted', zh: '已接受录用', ja: '内定承諾', ko: '오퍼 수락' },
  DECLINED: { vi: 'Đã từ chối Offer', en: 'Declined', zh: '已拒绝录用', ja: '内定辞退', ko: '오퍼 거절' },
  SUPERSEDED: { vi: 'Đã thay bằng bản mới', en: 'Superseded by newer version', zh: '已被新版本替代', ja: '新版に更新済', ko: '새 버전으로 대체됨' },
};

const ENDORSEMENT_STATUS_LABELS: Record<string, LocalizedMap> = {
  UNVERIFIED: { vi: 'Chưa xác nhận', en: 'Unverified', zh: '未背书', ja: '未確認', ko: '미확인' },
  ENDORSED: { vi: 'Đã xác nhận thâm niên', en: 'Endorsed', zh: '已确认资历', ja: '乗船証明済', ko: '승선 경력 인증' },
  REJECTED: { vi: 'Từ chối xác nhận', en: 'Rejected', zh: '已驳回', ja: '却下', ko: '반려됨' },
};

const MLC_REPORT_REASON_LABELS: Record<string, LocalizedMap> = {
  ILLEGAL_BROKER_FEE: { vi: 'Thu phí môi giới trái chuẩn MLC', en: 'Illegal Brokerage Fee', zh: '违规收取中介费', ja: '違法な紹介手数料請求', ko: '불법 알선 수수료 요구' },
  FAKE_JOB: { vi: 'Tin tuyển dụng giả mạo', en: 'Fake Vacancy', zh: '虚假招聘信息', ja: '虚偽の求人', ko: '허위 채용 공고' },
  MISLEADING_TERMS: { vi: 'Sai lệch điều khoản hợp đồng', en: 'Misleading Contract Terms', zh: '合同条款误导', ja: '契約条件の虚偽表示', ko: '계약 조건 오도' },
  HARASSMENT: { vi: 'Quấy rối / Giao tiếp thiếu chuẩn mực', en: 'Harassment', zh: '骚扰行为', ja: 'ハラスメント', ko: '괴롭힘' },
  OTHER: { vi: 'Vi phạm khác', en: 'Other Violation', zh: '其他违规', ja: 'その他', ko: '기타 위반' },
};

const MLC_REPORT_STATUS_LABELS: Record<string, LocalizedMap> = {
  OPEN: { vi: 'Mới tiếp nhận', en: 'Open', zh: '待处理', ja: '受付中', ko: '접수됨' },
  INVESTIGATING: { vi: 'Đang xác minh', en: 'Investigating', zh: '核查中', ja: '調査中', ko: '조사 중' },
  RESOLVED: { vi: 'Đã xử lý', en: 'Resolved', zh: '已处理', ja: '解決済み', ko: '처리 완료' },
  DISMISSED: { vi: 'Đã bác bỏ', en: 'Dismissed', zh: '已驳回', ja: '却下', ko: '기각됨' },
};

const FLAG_STATE_MAP: Record<string, LocalizedMap> = {
  'việt nam': { vi: 'Việt Nam', en: 'Vietnam', zh: '越南', ja: 'ベトナム', ko: '베트남' },
  vietnam: { vi: 'Việt Nam', en: 'Vietnam', zh: '越南', ja: 'ベトナム', ko: '베트남' },
  panama: { vi: 'Panama', en: 'Panama', zh: '巴拿马', ja: 'パナマ', ko: '파나마' },
  singapore: { vi: 'Singapore', en: 'Singapore', zh: '新加坡', ja: 'シンガポール', ko: '싱가포르' },
  'marshall islands': {
    vi: 'Quần đảo Marshall',
    en: 'Marshall Islands',
    zh: '马绍尔群岛',
    ja: 'マーシャル諸島',
    ko: '마셜 제도',
  },
  japan: { vi: 'Nhật Bản', en: 'Japan', zh: '日本', ja: '日本', ko: '일본' },
  netherlands: { vi: 'Hà Lan', en: 'Netherlands', zh: '荷兰', ja: 'オランダ', ko: '네덜란드' },
  norway: { vi: 'Na Uy', en: 'Norway', zh: '挪威', ja: 'ノルウェー', ko: '노르웨이' },
  australia: { vi: 'Úc', en: 'Australia', zh: '澳大利亚', ja: 'オーストラリア', ko: '호주' },
  'united states': { vi: 'Hoa Kỳ', en: 'United States', zh: '美国', ja: 'アメリカ', ko: '미국' },
};

export function getDepartmentName(code: MaritimeDepartment, lang: AppLanguage): string {
  return DEPARTMENT_FULL_NAMES[code]?.[lang] ?? MARITIME_DEPARTMENTS[code]?.nameEn ?? code;
}

export function getDepartmentFilterLabel(
  code: 'ALL' | MaritimeDepartment,
  lang: AppLanguage,
): string {
  return DEPARTMENT_FILTER_LABELS[code]?.[lang] ?? code;
}

export function getRankName(
  code: string,
  lang: AppLanguage,
  options?: { withShortCode?: boolean },
): string {
  const rank = MARITIME_RANKS.find((r) => r.code === code);
  if (!rank) return code;

  let base: string;
  if (lang === 'vi') {
    base = rank.nameVi;
  } else if (lang === 'en') {
    base = rank.nameEn;
  } else {
    base = RANK_EXTRA_NAMES[code]?.[lang] ?? rank.nameEn;
  }

  if (options?.withShortCode && !base.includes(`(${rank.shortCode})`)) {
    return `${base} (${rank.shortCode})`;
  }
  return base;
}

export function getVesselTypeName(
  code: string,
  lang: AppLanguage,
  options?: { short?: boolean },
): string {
  const vessel = VESSEL_TYPES.find((v) => v.code === code);
  if (!vessel) return code;

  let name: string;
  if (lang === 'vi') {
    name = options?.short ? vessel.nameVi.split(' (')[0] ?? vessel.nameVi : vessel.nameVi;
  } else if (lang === 'en') {
    name = options?.short ? vessel.nameEn.split(' /')[0] ?? vessel.nameEn : vessel.nameEn;
  } else {
    const translated = VESSEL_EXTRA_NAMES[code]?.[lang] ?? vessel.nameEn;
    name = options?.short ? translated.split(' (')[0] ?? translated : translated;
  }
  return name;
}

export function getPortName(
  code: string,
  lang: AppLanguage,
  options?: { short?: boolean },
): string {
  const port = MARITIME_PORTS.find((p) => p.code === code);
  if (!port) return code;

  if (lang === 'vi') {
    return options?.short ? port.nameVi.replace(/^Cảng\s+/i, '') : port.nameVi;
  }
  if (lang === 'en') {
    return options?.short ? port.nameEn.replace(/^Port of\s+/i, '') : port.nameEn;
  }
  const translated = PORT_EXTRA_NAMES[code]?.[lang] ?? port.nameEn;
  return options?.short ? translated.split(' (')[0] ?? translated : translated;
}

export function getCertificateName(code: string, lang: AppLanguage): string {
  const cert = CERTIFICATE_TYPES.find((c) => c.code === code);
  if (!cert) return code;
  if (lang === 'vi') return cert.nameVi;
  if (lang === 'en') return cert.nameEn;
  return CERT_EXTRA_NAMES[code]?.[lang] ?? cert.nameEn;
}

export function getWorkRegionName(
  code: string,
  lang: AppLanguage,
  short = false,
): string {
  const entry = WORK_REGION_NAMES[code.toUpperCase()];
  if (entry) {
    return short ? entry.short[lang] : entry.full[lang];
  }
  const fallback = getWorkRegion(code) ?? WORK_REGIONS.find((r) => r.code === code);
  return fallback ? (lang === 'vi' ? fallback.nameVi : fallback.nameEn) : code;
}

export function getCountryName(code: string, lang: AppLanguage): string {
  const upper = code.toUpperCase();
  const country = getWorkplaceCountry(upper) ?? WORKPLACE_COUNTRIES.find((c) => c.code === upper);
  if (!country) return code;
  if (lang === 'vi') return country.nameVi;
  if (lang === 'en') return country.nameEn;
  return COUNTRY_EXTRA_NAMES[upper]?.[lang] ?? country.nameEn;
}

export function getCountryHubSummary(code: string, lang: AppLanguage): string {
  const upper = code.toUpperCase();
  const country = getWorkplaceCountry(upper);
  if (!country) return '';
  if (lang === 'vi') return country.hubSummaryVi;
  return COUNTRY_EXTRA_NAMES[upper]?.hub[lang] ?? country.hubSummaryVi;
}

export function getCrewNationalityLabel(
  mode: CrewNationalityMode,
  lang: AppLanguage,
  badge = false,
): string {
  const entry = CREW_NATIONALITY_TRANSLATIONS[mode];
  if (!entry) return mode;
  return badge ? entry.badge[lang] : entry.label[lang];
}

export function localizeCoverNoteQuickTemplate(
  tpl: CoverNoteQuickTemplate,
  lang: AppLanguage,
): { label: string; content: string } {
  if (lang === 'vi') {
    return { label: tpl.labelVi, content: tpl.contentVi };
  }
  const translated = COVER_NOTE_TEMPLATE_TRANSLATIONS[tpl.id]?.[lang];
  if (translated) return translated;
  return { label: tpl.labelVi, content: tpl.contentVi };
}

export function getRouteScopeLabel(
  scope: RouteScope,
  lang: AppLanguage,
  variant: 'chip' | 'hero' = 'chip',
): string {
  const source = variant === 'hero' ? ROUTE_SCOPE_HERO : ROUTE_SCOPE_CHIP;
  return source[scope]?.[lang] ?? scope;
}

export function getCompanyTypeLabel(
  type: 'SHIPOWNER' | 'MANNING_AGENCY',
  lang: AppLanguage,
): string {
  return COMPANY_TYPE_LABELS[type]?.[lang] ?? type;
}

export function getVerifyStatusLabel(status: string, lang: AppLanguage): string {
  return VERIFY_STATUS_LABELS[status]?.[lang] ?? status;
}

export function getApplicationStageLabel(
  stage: string,
  lang: AppLanguage,
  numbered = false,
): string {
  const entry = APPLICATION_STAGE_LABELS[stage];
  if (!entry) return stage;
  return numbered ? entry.numbered[lang] : entry.plain[lang];
}

export function localizeFlagState(
  flagState: string | null | undefined,
  lang: AppLanguage,
): string {
  const raw = (flagState ?? 'Việt Nam').trim();
  const key = raw.toLowerCase();
  return FLAG_STATE_MAP[key]?.[lang] ?? raw;
}

export function getJobStatusLabel(status: string, lang: AppLanguage): string {
  return JOB_STATUS_LABELS[status]?.[lang] ?? status;
}

export function getCompanyMemberRoleLabel(role: string, lang: AppLanguage): string {
  return COMPANY_MEMBER_ROLE_LABELS[role]?.[lang] ?? role;
}

export function getInvitationStatusLabel(status: string, lang: AppLanguage): string {
  return INVITATION_STATUS_LABELS[status]?.[lang] ?? status;
}

export function getInterviewConfirmationLabel(status: string, lang: AppLanguage): string {
  return INTERVIEW_CONFIRMATION_LABELS[status]?.[lang] ?? status;
}

export function getOfferStatusLabel(status: string, lang: AppLanguage): string {
  return OFFER_STATUS_LABELS[status]?.[lang] ?? status;
}

export function getEndorsementStatusLabel(status: string, lang: AppLanguage): string {
  return ENDORSEMENT_STATUS_LABELS[status]?.[lang] ?? status;
}

export function getMlcReportReasonLabel(reason: string, lang: AppLanguage): string {
  return MLC_REPORT_REASON_LABELS[reason]?.[lang] ?? reason;
}

export function getMlcReportStatusLabel(status: string, lang: AppLanguage): string {
  return MLC_REPORT_STATUS_LABELS[status]?.[lang] ?? status;
}

export type VisaRequirementMode =
  | 'NONE'
  | 'US_C1D_REQUIRED'
  | 'US_C1D_PREFERRED'
  | 'SCHENGEN_SUPPORTED'
  | 'MCV_AUSTRALIA_SUPPORTED';

export type OnboardInternetMode =
  | 'STARLINK_FREE'
  | 'LIMITED_QUOTA'
  | 'PORT_4G_COASTAL'
  | 'NO_WIFI';

const VISA_REQUIREMENT_LABELS: Record<VisaRequirementMode, { full: LocalizedMap; short: LocalizedMap }> = {
  NONE: {
    full: {
      vi: 'Không yêu cầu Visa có sẵn',
      en: 'No pre-existing visa required',
      zh: '无需预先持有签证',
      ja: '事前ビザ不要',
      ko: '사전 비자 불필요',
    },
    short: {
      vi: 'Không yêu cầu Visa',
      en: 'No Visa Req.',
      zh: '无需签证',
      ja: 'ビザ不要',
      ko: '비자 불필요',
    },
  },
  US_C1D_REQUIRED: {
    full: {
      vi: 'Bắt buộc có sẵn US Visa C1/D còn hạn',
      en: 'Valid US Visa C1/D mandatory',
      zh: '必须持有有效美国船员签证 C1/D',
      ja: '有効な米国ビザ C1/D 必須',
      ko: '유효한 미국 비자 C1/D 필수',
    },
    short: {
      vi: 'Bắt buộc US C1/D',
      en: 'US C1/D Req.',
      zh: '需美签 C1/D',
      ja: '米国C1/D必須',
      ko: '미국 C1/D 필수',
    },
  },
  US_C1D_PREFERRED: {
    full: {
      vi: 'Ưu tiên có US Visa C1/D (Công ty hỗ trợ gia hạn)',
      en: 'US Visa C1/D preferred (renewal supported)',
      zh: '优先考虑持有美签 C1/D（公司协助办理）',
      ja: '米国C1/D優遇（取得支援あり）',
      ko: '미국 C1/D 우대 (발급 지원)',
    },
    short: {
      vi: 'Ưu tiên US C1/D',
      en: 'US C1/D Pref.',
      zh: '美签 C1/D 优先',
      ja: 'C1/D優遇',
      ko: 'C1/D 우대',
    },
  },
  SCHENGEN_SUPPORTED: {
    full: {
      vi: 'Hỗ trợ trọn gói thư mời & thủ tục Visa Schengen Châu Âu',
      en: 'Full Schengen seafarer visa sponsorship provided',
      zh: '公司全额协助办理欧洲申根船员签证',
      ja: 'シェンゲン船員ビザ取得フルサポート',
      ko: '유럽 솅겐 선원비자 전액 지원',
    },
    short: {
      vi: 'Hỗ trợ Visa Schengen',
      en: 'Schengen Visa Sponsored',
      zh: '协助申根签证',
      ja: 'シェンゲン支援',
      ko: '솅겐비자 지원',
    },
  },
  MCV_AUSTRALIA_SUPPORTED: {
    full: {
      vi: 'Hỗ trợ 100% thủ tục Visa Thuyền viên Úc (MCV 988)',
      en: '100% Australia Maritime Crew Visa (MCV 988) sponsorship',
      zh: '100% 协助办理澳大利亚海员签证 (MCV 988)',
      ja: '豪州船員ビザ (MCV 988) 手続100%支援',
      ko: '호주 선원비자 (MCV 988) 100% 지원',
    },
    short: {
      vi: 'Hỗ trợ Visa MCV Úc',
      en: 'AU MCV Sponsored',
      zh: '协助澳洲MCV',
      ja: '豪州MCV支援',
      ko: '호주 MCV 지원',
    },
  },
};

const ONBOARD_INTERNET_LABELS: Record<OnboardInternetMode, { full: LocalizedMap; short: LocalizedMap }> = {
  STARLINK_FREE: {
    full: {
      vi: 'Wi-Fi vệ tinh Starlink miễn phí tốc độ cao',
      en: 'Free high-speed Starlink satellite Wi-Fi',
      zh: '免费高速 Starlink 卫星 Wi-Fi',
      ja: '無料高速 Starlink 衛星Wi-Fi完備',
      ko: '무료 고속 Starlink 위성 Wi-Fi 제공',
    },
    short: {
      vi: 'Wi-Fi Starlink',
      en: 'Free Starlink',
      zh: '免费 Starlink',
      ja: '無料Starlink',
      ko: '무료 Starlink',
    },
  },
  LIMITED_QUOTA: {
    full: {
      vi: 'Internet vệ tinh cấp định mức dung lượng hàng tháng',
      en: 'Satellite Wi-Fi with monthly crew data allowance',
      zh: '提供每月定量卫星网络流量',
      ja: '月間データ枠付き衛星インターネット',
      ko: '월간 데이터 제공 위성 인터넷',
    },
    short: {
      vi: 'Wi-Fi vệ tinh định mức',
      en: 'Satellite Wi-Fi',
      zh: '定量卫星Wi-Fi',
      ja: '衛星Wi-Fiあり',
      ko: '위성 Wi-Fi',
    },
  },
  PORT_4G_COASTAL: {
    full: {
      vi: 'Tuyến ven bờ / nội địa luôn có sóng 4G/5G ổn định',
      en: 'Coastal / domestic route with continuous 4G/5G coverage',
      zh: '沿海/内贸航线全程稳定 4G/5G 信号',
      ja: '沿岸・内航ルート（常時4G/5G圏内）',
      ko: '연안/내항 항로 상시 4G/5G 수신',
    },
    short: {
      vi: 'Sóng 4G/5G ven bờ',
      en: 'Coastal 4G/5G',
      zh: '沿海4G/5G',
      ja: '沿岸4G/5G',
      ko: '연안 4G/5G',
    },
  },
  NO_WIFI: {
    full: {
      vi: 'Liên lạc email vệ tinh chung (chưa lắp Wi-Fi cá nhân)',
      en: 'Shared satellite email only (no personal Wi-Fi)',
      zh: '仅提供船上公共卫星邮件（无个人Wi-Fi）',
      ja: '共有衛星メールのみ（個人Wi-Fiなし）',
      ko: '공용 위성 이메일만 제공',
    },
    short: {
      vi: 'Email vệ tinh',
      en: 'Sat Email Only',
      zh: '卫星邮件',
      ja: '衛星メール',
      ko: '위성 이메일',
    },
  },
};

export function getVisaRequirementLabel(
  mode: string | null | undefined,
  lang: AppLanguage,
  short = false,
): string {
  const key = (mode ?? 'NONE') as VisaRequirementMode;
  const entry = VISA_REQUIREMENT_LABELS[key] ?? VISA_REQUIREMENT_LABELS.NONE;
  return short ? entry.short[lang] : entry.full[lang];
}

export function getOnboardInternetLabel(
  mode: string | null | undefined,
  lang: AppLanguage,
  short = false,
): string {
  const key = (mode ?? 'LIMITED_QUOTA') as OnboardInternetMode;
  const entry = ONBOARD_INTERNET_LABELS[key] ?? ONBOARD_INTERNET_LABELS.LIMITED_QUOTA;
  return short ? entry.short[lang] : entry.full[lang];
}

export type VictuallingModeCode = 'ONBOARD_CATERING' | 'CASH_ALLOWANCE';
export type SeafarerSeaStatusCode = 'ONBOARD' | 'SHORE_LEAVE' | 'READY_TO_JOIN';

const VICTUALLING_MODE_LABELS: Record<VictuallingModeCode, LocalizedMap> = {
  ONBOARD_CATERING: {
    vi: 'Định mức ăn trên tàu',
    en: 'Onboard catering',
    zh: '船上伙食标准',
    ja: '船内食費基準',
    ko: '선내 부식비 기준',
  },
  CASH_ALLOWANCE: {
    vi: 'Phụ cấp ăn trả tiền mặt',
    en: 'Cash meal allowance',
    zh: '伙食补贴发放到手',
    ja: '食費手当（現金支給）',
    ko: '식대 현금 지급',
  },
};

const SEAFARER_SEA_STATUS_LABELS: Record<SeafarerSeaStatusCode, LocalizedMap> = {
  ONBOARD: {
    vi: 'Đang đi tàu',
    en: 'Currently Onboard',
    zh: '在船服务中',
    ja: '乗船中',
    ko: '승선 중',
  },
  SHORE_LEAVE: {
    vi: 'Đang nghỉ bờ',
    en: 'On Shore Leave',
    zh: '休假在岸',
    ja: '下船休暇中',
    ko: '하선 휴가 중',
  },
  READY_TO_JOIN: {
    vi: 'Sẵn sàng nhận tàu',
    en: 'Ready to Join',
    zh: '随时可登船',
    ja: '乗船準備完了',
    ko: '승선 준비 완료',
  },
};

export function getVictuallingModeLabel(
  mode: string | null | undefined,
  lang: AppLanguage = 'vi',
): string {
  const key: VictuallingModeCode =
    mode === 'CASH_ALLOWANCE' ? 'CASH_ALLOWANCE' : 'ONBOARD_CATERING';
  return VICTUALLING_MODE_LABELS[key][lang];
}

export function getSeafarerSeaStatusLabel(
  status: string | null | undefined,
  lang: AppLanguage = 'vi',
): string {
  const key: SeafarerSeaStatusCode =
    status === 'ONBOARD' || status === 'SHORE_LEAVE' ? status : 'READY_TO_JOIN';
  return SEAFARER_SEA_STATUS_LABELS[key][lang];
}


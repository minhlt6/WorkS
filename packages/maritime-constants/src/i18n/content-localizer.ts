import { formatContractDuration, formatVictuallingAllowance } from '../formatters';
import { getWorkplaceCountry, getWorkRegion } from '../locations';
import type { QualificationMatchResult } from '../matching';
import type { MaritimeDepartment } from '../ranks';
import {
  getCountryName,
  getDepartmentName,
  getPortName,
  getRankName,
  getVesselTypeName,
  getWorkRegionName,
} from './domain-terms';
import { SUPPORTED_LANGUAGES, type AppLanguage } from './types';

type NonViLanguage = Exclude<AppLanguage, 'vi'>;

interface SeedCompanyOverlay {
  name: string;
  location: string;
}

interface SeedJobOverlay {
  title?: string;
  routeLabel: string;
  englishRequirement: string;
  contractTolerance?: string;
  highlights: string[];
  description: string;
  welfare: string[];
}

interface SeedTalentOverlay {
  certificateGrade: string;
  homeCity: string;
  englishLevel: string;
}

const SEED_COMPANY_TRANSLATIONS: Record<string, Record<NonViLanguage, SeedCompanyOverlay>> = {
  'comp-donghai': {
    en: { name: 'Dong Hai Shipping JSC', location: 'Ngo Quyen, Hai Phong, Vietnam' },
    zh: { name: '东海海运股份公司', location: '越南海防市吴权郡' },
    ja: { name: 'ドンハイ海運株式会社', location: 'ベトナム・ハイフォン市ゴークエン区' },
    ko: { name: '동하이 해운 주식회사', location: '베트남 하이퐁시 응오꾸옌구' },
  },
  'comp-pacific-manning': {
    en: {
      name: 'Pacific Marine Manning Vietnam (PMM)',
      location: 'District 1, Ho Chi Minh City, Vietnam',
    },
    zh: { name: '太平洋海事船员管理越南公司 (PMM)', location: '越南胡志明市第一郡' },
    ja: { name: 'パシフィック・マリン・マニング・ベトナム (PMM)', location: 'ベトナム・ホーチミン市1区' },
    ko: { name: '퍼시픽 마린 매닝 베트남 (PMM)', location: '베트남 호치민시 1군' },
  },
  'comp-eastern-star-sg': {
    en: {
      name: 'Eastern Star Shipmanagement Pte. Ltd.',
      location: 'Marina Bay, Singapore • Tokyo Representative Office',
    },
    zh: {
      name: '东方之星船舶管理有限公司 (Singapore)',
      location: '新加坡滨海湾 • 东京代表处',
    },
    ja: {
      name: 'イースタン・スター船舶管理 (シンガポール)',
      location: 'シンガポール・マリーナベイ • 東京駐在員事務所',
    },
    ko: {
      name: '이스턴 스타 선박관리 (싱가포르)',
      location: '싱가포르 마리나베이 • 도쿄 대표사무소',
    },
  },
  'comp-nordic-offshore': {
    en: {
      name: 'Nordic Offshore & LNG Crewing AS',
      location: 'Stavanger, Norway & Rotterdam, Netherlands',
    },
    zh: {
      name: '北欧海工与 LNG 船员管理公司 (Nordic)',
      location: '挪威斯塔万格 & 荷兰鹿特丹',
    },
    ja: {
      name: 'ノルディック・オフショア＆LNG クルーイング AS',
      location: 'ノルウェー・スタヴァンゲル & オランダ・ロッテルダム',
    },
    ko: {
      name: '노르딕 오프쇼어 & LNG 크루잉 AS',
      location: '노르웨이 스타방에르 & 네덜란드 로테르담',
    },
  },
  'comp-vietpetro-offshore': {
    en: {
      name: 'VietPetro Offshore & Tanker Fleet',
      location: 'Vung Tau, Ba Ria - Vung Tau, Vietnam',
    },
    zh: { name: '越南石油海工与油轮船队', location: '越南巴地-头顿省头顿市' },
    ja: { name: 'ベトペトロ・オフショア＆タンカー船隊', location: 'ベトナム・バリア・ブンタウ省' },
    ko: { name: '비엣페트로 오프쇼어 & 탱커 선대', location: '베트남 바리아붕따우성 붕따우시' },
  },
  'comp-namviet-coastal': {
    en: { name: 'Nam Viet Coastal Transport Co., Ltd.', location: 'Hai An, Hai Phong, Vietnam' },
    zh: { name: '南越水陆运输有限公司', location: '越南海防市海安郡' },
    ja: { name: 'ナムベト水陸運輸有限会社', location: 'ベトナム・ハイフォン市ハイアン区' },
    ko: { name: '남비엣 연안해운 유한회사', location: '베트남 하이퐁시 하이안구' },
  },
};

const SEED_JOB_TRANSLATIONS: Record<string, Record<NonViLanguage, SeedJobOverlay>> = {
  'job-co-bulk-38k': {
    en: {
      routeLabel: 'Northeast Asia (Vietnam - Japan - South Korea)',
      englishRequirement: 'Good maritime English & PSC inspection communication',
      highlights: [
        'Built in 2018, equipped with free Starlink Wi-Fi for all crew',
        'Open multi-nationality ASEAN crew, punctual USD payment on the 5th monthly',
        'Convenient sign-on directly at Hai Phong / Lach Huyen Port',
      ],
      description:
        'Responsible for bulk cargo operations (steel coils, clinker, grain), Stowage Plan preparation, deck maintenance, and safe navigational watchkeeping under ISM/ISPS standards.',
      welfare: [
        'Comprehensive international P&I insurance for all crew members',
        '100% coverage of MLC medical exam and document renewal fees before joining',
        'Re-joining bonus of 300 USD/month',
      ],
    },
    zh: {
      routeLabel: '东北亚航线 (越南 - 日本 - 韩国)',
      englishRequirement: '具备良好海事英语及PSC检查沟通能力',
      highlights: [
        '2018年建造，全船配备免费 Starlink 卫星高速 Wi-Fi',
        '面向东南亚多国籍船员开放，每月5日准时发放美元工资',
        '直接在海防港 / 沥县港便捷登船',
      ],
      description:
        '负责散货装卸作业（钢卷、熟料、谷物）、编制积载图（Stowage Plan）、甲板维护保养以及按 ISM/ISPS 标准值航行班。',
      welfare: [
        '全员享有最高标准国际 P&I 保赔保险',
        '登船前100%报销 MLC 体检费及证书更新费',
        '续签返船奖金 (Re-joining bonus) 300 美元/月',
      ],
    },
    ja: {
      routeLabel: '北東アジア航路 (ベトナム - 日本 - 韓国)',
      englishRequirement: '海事英語での業務およびPSC検査対応が可能',
      highlights: [
        '2018年建造、乗組員向け無料Starlink高速Wi-Fi完備',
        '東南アジア多国籍クルー歓迎、毎月5日にUSD給与を確実支給',
        'ハイフォン / ラックフエン港でスムーズに乗船可能',
      ],
      description:
        'ばら積み貨物（鋼材コイル、クリンカー、穀物）の荷役管理、積付計画（Stowage Plan）の作成、甲板保守、ISM/ISPS基準に基づく航海当直を担当。',
      welfare: [
        '全乗組員に最高水準の国際P&I保険を付保',
        '乗船前のMLC健康診断および証書更新費用を100%会社負担',
        '再乗船ボーナス（Re-joining bonus）300 USD/月',
      ],
    },
    ko: {
      routeLabel: '동북아 항로 (베트남 - 일본 - 한국)',
      englishRequirement: '해사 영어 소통 및 PSC 검사 대응 우수',
      highlights: [
        '2018년 건조, 전 선원 무료 Starlink 고속 Wi-Fi 제공',
        '동남아 다국적 선원 지원 가능, 매월 5일 USD 급여 정시 지급',
        '하이퐁 / 락후옌항에서 편리하게 승선',
      ],
      description:
        '벌크 화물(철강 코일, 클링커, 곡물) 하역 관리, 적부계획(Stowage Plan) 수립, 갑판 정비 및 ISM/ISPS 기준 항해 당직 수행.',
      welfare: [
        '전 선원 최고 수준 국제 P&I 보험 가입',
        '승선 전 MLC 건강검진 및 서류 갱신 비용 100% 지원',
        '재승선 보너스 (Re-joining bonus) 월 300 USD',
      ],
    },
  },
  'job-2e-tanker-20k': {
    en: {
      routeLabel: 'Singapore - Southeast Asia - Middle East - India',
      englishRequirement: 'Fluent English (Marlins >= 80%, multinational crew)',
      highlights: [
        'Reputable Singapore shipowner, 2020-built Stainless Steel Chemical Tanker',
        'Full round-trip airfare & transit hotel covered for joining in Singapore',
        'Short 6-month (±1) contract with zero-observation SIRE 2.0 bonus',
      ],
      description:
        'Manage operation and Planned Maintenance System (PMS) for electronic main engine MAN B&W 6S35ME-B9, auxiliary generators, and Framo cargo pumping system.',
      welfare: [
        'Private officer cabin with 24/7 high-speed internet',
        'SIRE / CDI inspection completion bonus of 400 - 600 USD',
        'Family health insurance coverage for long-term contracts',
      ],
    },
    zh: {
      routeLabel: '新加坡 - 东南亚 - 中东 - 印度航线',
      englishRequirement: '英语流利 (Marlins >= 80%，混派船员)',
      highlights: [
        '新加坡知名船东，2020年建造不锈钢化学品船',
        '全额承担往返机票及新加坡登船中转酒店费用',
        '6个月(±1)短合同，SIRE 2.0 零缺陷检查奖金丰厚',
      ],
      description:
        '负责电喷主机 MAN B&W 6S35ME-B9、副机及化学品船 Framo 货泵系统的运行与 PMS 计划维护管理。',
      welfare: [
        '高级船员独立单间配备24小时高速网络',
        '通过 SIRE / CDI 检查奖励 400 - 600 美元',
        '长期签约享有船员家属医疗保险',
      ],
    },
    ja: {
      routeLabel: 'シンガポール - 東南アジア - 中東 - インド航路',
      englishRequirement: '流暢な英語力 (Marlins 80%以上、多国籍クルー)',
      highlights: [
        'シンガポール有力船主、2020年建造ステンレス製ケミカル船',
        '往復航空券およびシンガポール乗船時のホテル費用を全額支給',
        '6ヶ月(±1)短期契約、SIRE 2.0無指摘ボーナスあり',
      ],
      description:
        '電子制御主機 MAN B&W 6S35ME-B9、発電機、およびケミカル船用Framoカーゴポンプの運転とPMS計画保守を統括。',
      welfare: [
        '24時間高速インターネット付きの士官専用個室',
        'SIRE / CDI検査クリア報奨金 400〜600 USD',
        '長期契約時の家族向け医療保険制度',
      ],
    },
    ko: {
      routeLabel: '싱가포르 - 동남아 - 중동 - 인도 항로',
      englishRequirement: '유창한 영어 (Marlins 80% 이상, 다국적 선원)',
      highlights: [
        '신뢰도 높은 싱가포르 선주, 2020년 건조 스테인리스 케미컬 탱커',
        '싱가포르 승선 왕복 항공권 및 경유 호텔 비용 전액 지원',
        '6개월(±1) 단기 계약, SIRE 2.0 무결점 검사 보너스 지급',
      ],
      description:
        '전자제어 주기 MAN B&W 6S35ME-B9, 발전기 및 케미컬 탱커 Framo 화물펌프 운전 및 PMS 계획 정비 관리.',
      welfare: [
        '24시간 고속 인터넷 구비 사관 전용 1인실',
        'SIRE / CDI 검사 통과 보너스 400 - 600 USD',
        '장기 계약 시 가족 건강보험 지원',
      ],
    },
  },
  'job-ce-aframax-uae': {
    en: {
      title: 'Chief Engineer (C/E) — Aframax Oil Tanker 105,400 DWT',
      routeLabel: 'Persian Gulf (UAE) - Mediterranean - Asia',
      englishRequirement: 'Fluent Maritime English (Marlins >= 85%)',
      highlights: [
        'Short 4-month (±1) contract, international flight covered to Fujairah / Dubai',
        'Open to all nationalities holding unlimited STCW III/2 CoC',
        'Top-market salary plus fuel-efficiency performance bonus',
      ],
      description:
        'Lead entire engine department on a 105,400 DWT Aframax Oil Tanker, managing MAN B&W ME-C electronic main engine, auxiliary boilers, and Oil Major / SIRE inspections.',
      welfare: [
        'Standby & leave pay scheme for long-term senior management officers',
        'Dubai Airport (DXB) transfer and 4-star hotel accommodation before joining',
      ],
    },
    zh: {
      title: '轮机长 (C/E) — 阿芙拉型油轮 105,400 DWT',
      routeLabel: '波斯湾 (阿联酋) - 地中海 - 亚洲',
      englishRequirement: '熟练海事英语 (Marlins >= 85%)',
      highlights: [
        '4个月(±1)短合同，全额报销前往富查伊拉 / 迪拜的国际机票',
        '面向全球持有无限功率 STCW III/2 证书船员开放',
        '行业顶尖薪资，另含燃油节能绩效奖金',
      ],
      description:
        '全面掌管 105,400 DWT 阿芙拉型油轮机舱，负责 MAN B&W ME-C 电喷主机、辅锅炉及石油公司 SIRE 检查工作。',
      welfare: [
        '长期签约管理级高级船员享待派休假补贴 (Standby / Leave Pay)',
        '提供迪拜国际机场 (DXB) 接送及登船前四星级酒店住宿',
      ],
    },
    ja: {
      title: '機関長 (C/E) — アフラマックス油槽船 105,400 DWT',
      routeLabel: 'ペルシャ湾 (UAE) - 地中海 - アジア',
      englishRequirement: '流暢な海事英語 (Marlins 85%以上)',
      highlights: [
        '4ヶ月(±1)短期契約、フジャイラ / ドバイ行き国際航空券全額負担',
        '出力無制限 STCW III/2 免状保有の多国籍クルー応募可',
        '業界最高水準の給与に加え燃費効率ボーナスを支給',
      ],
      description:
        '105,400 DWTアフラマックス油槽船の機関部を統括し、MAN B&W ME-C電子制御主機、補助ボイラー、オイルメジャーSIRE検査を担当。',
      welfare: [
        '長期契約の管理級士官向け待機・休暇給与制度',
        'ドバイ空港(DXB)送迎および乗船前4つ星ホテル宿泊手配',
      ],
    },
    ko: {
      title: '기관장 (C/E) — 아프라막스 유조선 105,400 DWT',
      routeLabel: '페르시아만 (UAE) - 지중해 - 아시아',
      englishRequirement: '유창한 해사 영어 (Marlins 85% 이상)',
      highlights: [
        '4개월(±1) 단기 계약, 푸자이라 / 두바이 승선 국제선 항공권 전액 지원',
        '출력 무제한 STCW III/2 면허 보유 다국적 선원 지원 가능',
        '업계 최상위 급여 및 연료 절감 성과 보너스 지급',
      ],
      description:
        '105,400 DWT 아프라막스 유조선 기관부 총괄, MAN B&W ME-C 전자제어 주기관, 보조보일러 및 오일메이저 SIRE 검사 관리.',
      welfare: [
        '장기 계약 관리급 사관 대기/휴가 급여(Standby / Leave Pay) 제공',
        '두바이 공항(DXB) 픽업 및 승선 전 4성급 호텔 숙박 지원',
      ],
    },
  },
  'job-co-feeder-nl': {
    en: {
      title: 'Chief Officer (C/O) — European Container Feeder 18,200 DWT',
      routeLabel: 'Northern Europe (Rotterdam - Hamburg - Antwerp - Felixstowe)',
      englishRequirement: 'Fluent English; Schengen Visa invitation letter provided',
      contractTolerance: '4 mo on / 2 mo off',
      highlights: [
        'Sign-on at Port of Rotterdam (Netherlands) with full Schengen Visa support',
        'Eco-friendly 2021-built LNG Dual-Fuel vessel',
        'Open to Asian & European officers, unlimited Starlink Wi-Fi on board',
      ],
      description:
        'Supervise precise container stowage across Northern European ports, manage IMDG dangerous cargo, stability calculations, and ISM safety compliance.',
      welfare: [
        'European 4-month (±1) rotation with international round-trip airfare',
        'Internet allowance and global Allianz Care medical insurance',
      ],
    },
    zh: {
      title: '大副 (C/O) — 欧洲支线集装箱船 18,200 DWT',
      routeLabel: '北欧航线 (鹿特丹 - 汉堡 - 安特卫普 - 费利克斯托)',
      englishRequirement: '英语流利，公司提供申根登船签证邀请函',
      contractTolerance: '在船4个月 / 休假2个月',
      highlights: [
        '荷兰鹿特丹港登船，公司全程协助办理申根船员签证',
        '2021年新造 LNG 双燃料环保集装箱船',
        '面向亚洲及欧洲多国籍高级船员开放，无限流量 Starlink Wi-Fi',
      ],
      description:
        '负责北欧各港口集装箱精准配载装卸、IMDG 危险品管控、稳性计算及欧洲支线船舶 ISM 安全运行。',
      welfare: [
        '欧洲标准4个月(±1)短合同，国际往返机票全额承担',
        '网络补贴及 Allianz Care 全球高端医疗保险',
      ],
    },
    ja: {
      title: '一等航海士 (C/O) — 欧州コンテナフィーダー船 18,200 DWT',
      routeLabel: '北欧航路 (ロッテルダム - ハンブルク - アントワープ - フェリクストウ)',
      englishRequirement: '流暢な英語力・シェンゲンビザ招聘状を会社手配',
      contractTolerance: '4ヶ月乗船 / 2ヶ月休暇',
      highlights: [
        'オランダ・ロッテルダム港で乗船、シェンゲンビザ手続き全面支援',
        '2021年建造の環境配慮型LNGデュアルフューエル船',
        'アジア・欧州多国籍士官歓迎、無制限Starlink Wi-Fi完備',
      ],
      description:
        '北欧主要港でのコンテナ荷役・IMDG危険物管理・復原性計算およびISM安全運航体制を統括。',
      welfare: [
        '欧州基準4ヶ月(±1)短期契約・国際往復航空券支給',
        '通信手当およびAllianz Careグローバル医療保険完備',
      ],
    },
    ko: {
      title: '1등항해사 (C/O) — 유럽 컨테이너 피더선 18,200 DWT',
      routeLabel: '북유럽 항로 (로테르담 - 함부르크 - 앤트워프 - 펠릭스토우)',
      englishRequirement: '유창한 영어, 승선용 솅겐 비자 초청장 전액 지원',
      contractTolerance: '4개월 승선 / 2개월 휴가',
      highlights: [
        '네덜란드 로테르담항 승선, 선사에서 솅겐 비자 초청장 일괄 지원',
        '2021년 건조 친환경 LNG 이중연료(Dual-Fuel) 컨테이너선',
        '아시아·유럽 다국적 사관 모집, 무제한 Starlink Wi-Fi 제공',
      ],
      description:
        '북유럽 항구 정밀 컨테이너 적양하 관리, IMDG 위험물 통제, 선박 복원성 계산 및 ISM 안전 관리 총괄.',
      welfare: [
        '유럽 표준 4개월(±1) 단기 계약 및 국제선 왕복 항공권 제공',
        '인터넷 수당 및 Allianz Care 글로벌 의료보험 가입',
      ],
    },
  },
  'job-eto-container-24k': {
    en: {
      routeLabel: 'Intra-Asia Liner (Busan - Yokohama - Hong Kong - Hai Phong)',
      englishRequirement: 'Good technical English (Marlins >= 75%)',
      highlights: [
        'Modern 2021-built Container Ship with advanced automation systems',
        'Joining at Port of Busan (South Korea), calling major Asian ports',
        'Attractive Reefer container monitoring bonus',
      ],
      description:
        'Maintain HV/LV electrical systems, Unattended Machinery Space (UMS) automation, bridge electronics, and 300 reefer container sockets on board.',
      welfare: [
        'Additional Reefer container allowance per voyage (avg. 350 - 500 USD/month)',
        'Flight ticket covered for sign-on at Port of Busan (South Korea)',
      ],
    },
    zh: {
      routeLabel: '亚洲近洋班轮 (釜山 - 横滨 - 香港 - 海防)',
      englishRequirement: '良好技术英语能力 (Marlins >= 75%)',
      highlights: [
        '2021年新造现代集装箱船，自动化控制系统先进',
        '在韩国釜山港登船，亚洲近洋定班航线挂靠多个主要港口',
        '冷藏箱 (Reefer) 监控津贴丰厚',
      ],
      description:
        '负责全船高低压配电系统、无人值班机舱 (UMS) 自动化、驾驶台电子设备及300个冷藏集装箱插座的维护保养。',
      welfare: [
        '按航次另计冷藏箱津贴（平均 350 - 500 美元/月）',
        '全额承担前往韩国釜山港登船的机票费用',
      ],
    },
    ja: {
      routeLabel: 'アジア域内定期航路 (釜山 - 横浜 - 香港 - ハイフォン)',
      englishRequirement: '技術英語が良好 (Marlins 75%以上)',
      highlights: [
        '2021年建造の最新コンテナ船、高度な自動化システム搭載',
        '韓国・釜山港乗船、主要アジア港を結ぶ域内定期航路',
        '魅力的なリーファーコンテナ管理手当（Reefer Bonus）',
      ],
      description:
        '船内高圧・低圧電気設備、機関室無人化(UMS)制御、船橋電子機器および300基のリーファーコンテナ電源設備の保守を担当。',
      welfare: [
        '航海ごとのリーファー手当（平均 350〜500 USD/月）',
        '韓国・釜山港での乗船航空券を会社全額負担',
      ],
    },
    ko: {
      routeLabel: '아시아 역내 정기선 (부산 - 요코하마 - 홍콩 - 하이퐁)',
      englishRequirement: '기술 영어 우수 (Marlins 75% 이상)',
      highlights: [
        '2021년 신조 컨테이너선, 최신 자동화 제어 시스템 탑재',
        '대한민국 부산항 승선, 주요 아시아 항구 정기 기항 노선',
        '냉동 컨테이너(Reefer) 관리 수당 별도 지급',
      ],
      description:
        '선박 고압/저압 전기설비, 무인기관실(UMS) 자동화, 선교 전자장비 및 300개 냉동 컨테이너 소켓 유지보수 총괄.',
      welfare: [
        '항차별 냉동 컨테이너 수당 추가 지급 (평균 월 350 - 500 USD)',
        '한국 부산항 승선 항공권 전액 지원',
      ],
    },
  },
  'job-2o-lpg-japan': {
    en: {
      routeLabel: 'Japan (Yokohama / Kobe) - Middle East - Singapore',
      englishRequirement: 'Strong Maritime English (Japanese fleet experience preferred)',
      highlights: [
        '2022-built Japanese-owned Gas Carrier, direct sign-on at Yokohama',
        'Structured promotion path to Chief Officer (C/O) for international crew',
        'High-safety culture with next-gen JRC / Furuno navigation suite',
      ],
      description:
        'Keep 00-04 / 12-16 bridge watches, prepare ECDIS Passage Plans, update ENC charts, and maintain Life-Saving & Fire-Fighting Appliances (LSA/FFA).',
      welfare: [
        'Seniority bonus & sponsored Gas Tanker Advanced training in Singapore / Japan',
        'Round-trip flights and Japan Shore Pass formalities handled',
      ],
    },
    zh: {
      routeLabel: '日本 (横滨 / 神户) - 中东 - 新加坡',
      englishRequirement: '优秀海事英语（有日本船东资历者优先）',
      highlights: [
        '日本船东2022年新造气体船，在横滨港登船',
        '面向国际船员提供清晰的大副 (C/O) 晋升培养路径',
        '安全管理标准严明，配备新一代 JRC / Furuno 导航设备',
      ],
      description:
        '负责 00-04 / 12-16 驾驶台航行值班、ECDIS 航线计划编制、电子海图 ENC 更新以及救生消防设备 LSA/FFA 维护。',
      welfare: [
        '资历奖金及免费资助在新加坡 / 日本参加高级气体船培训',
        '报销往返机票并协助办理日本登岸通行证 (Shore Pass)',
      ],
    },
    ja: {
      routeLabel: '日本 (横浜 / 神戸) - 中東 - シンガポール',
      englishRequirement: '良好な海事英語（日本船社での経験者優遇）',
      highlights: [
        '日本船主保有2022年建造ガス運搬船、横浜港で乗船',
        '多国籍士官向けの一等航海士(C/O)昇進育成プログラム完備',
        '高い安全文化と最新世代 JRC / Furuno 航海機器を搭載',
      ],
      description:
        '00-04/12-16船橋当直、ECDIS航海計画作成、ENC電子海図更新、救命・消火設備(LSA/FFA)の点検保守を担当。',
      welfare: [
        '勤続報奨金およびシンガポール/日本での上級ガスタンカー講習費支援',
        '往復航空券および日本での上陸許可手続きサポート',
      ],
    },
    ko: {
      routeLabel: '일본 (요코하마 / 고베) - 중동 - 싱가포르',
      englishRequirement: '우수한 해사 영어 (일본 선사 승선 경력자 우대)',
      highlights: [
        '일본 선주 2022년 신조 가스운반선, 요코하마항 승선',
        '국제 선원 대상 체계적인 1등항해사(C/O) 승진 교육 트랙 제공',
        '높은 안전 기준 및 최신 JRC / Furuno 항해 장비 탑재',
      ],
      description:
        '00-04 / 12-16 선교 당직, ECDIS 항해계획(Passage Plan) 수립, ENC 전자해도 업데이트 및 구명·소화 설비(LSA/FFA) 관리.',
      welfare: [
        '근속 보너스 및 싱가포르/일본 고급 가스탱커 교육 과정 지원',
        '왕복 항공권 및 일본 상륙허가(Shore Pass) 수속 지원',
      ],
    },
  },
  'job-eto-dp2-norway': {
    en: {
      title: 'DP2 Electro-Technical Officer (ETO) — North Sea Offshore PSV / Subsea',
      routeLabel: 'North Sea (Stavanger, Norway - Aberdeen, UK)',
      englishRequirement: 'Fluent English (direct coordination with Kongsberg / Norwegian engineers)',
      contractTolerance: '6 wks on / 6 wks off',
      highlights: [
        'European Offshore 6 weeks on / 6 weeks off rotation, open to all nationalities',
        'Operate advanced Kongsberg DP2 & Diesel-Electric propulsion in the North Sea',
        'Full Norway entry formalities & BOSIET safety training supported',
      ],
      description:
        'Maintain and troubleshoot Kongsberg DP2 dynamic positioning, 6.6kV MV switchboards, Azimuth thruster drives, and ROV offshore electrical systems.',
      welfare: [
        '100% international travel coverage & premium Offshore insurance',
        'Nordic-standard single cabin, onboard gym & high-speed satellite internet',
      ],
    },
    zh: {
      title: 'DP2 电子电气员 (ETO) — 北海海工 PSV / 水下作业船',
      routeLabel: '北海航区 (挪威斯塔万格 - 英国阿伯丁)',
      englishRequirement: '流利英语（直接与 Kongsberg / 挪威工程师协作）',
      contractTolerance: '6周在船 / 6周休假轮班',
      highlights: [
        '欧洲海工 6周在船 / 6周居家休假轮班，不限国籍',
        '操作北海最先进的 Kongsberg DP2 与柴电推进系统',
        '全包挪威入境手续及 BOSIET 海上求生培训',
      ],
      description:
        '负责 Kongsberg DP2 动力定位系统、6.6kV 中压配电板、全回转推进变频器及水下机器人 ROV 电力系统维护与排障。',
      welfare: [
        '100%承担国际差旅费用及顶级海工保险',
        '北欧标准单人舱室、健身房及高速卫星宽带',
      ],
    },
    ja: {
      title: 'DP2 電子電気士官 (ETO) — 北海オフショア PSV / サブシー船',
      routeLabel: '北海 (ノルウェー・スタヴァンゲル - 英国アバディーン)',
      englishRequirement: '流暢な英語力（Kongsberg / ノルウェー技術者との直接連携）',
      contractTolerance: '6週間乗船 / 6週間休暇',
      highlights: [
        '欧州オフショア6週乗船/6週休暇ローテーション・国籍不問',
        '北海最新鋭のKongsberg DP2およびディーゼル電気推進を運用',
        'ノルウェー入国手続きおよびBOSIET訓練を全面支援',
      ],
      description:
        'Kongsberg DP2自動船位保持装置、6.6kV高圧配電盤、アジマススラスター駆動およびROV向け電源設備の保守を担当。',
      welfare: [
        '国際渡航費100%支給およびプレミアムオフショア保険付保',
        '北欧基準の完全個室・ジム・高速衛星インターネット完備',
      ],
    },
    ko: {
      title: 'DP2 전자전기사관 (ETO) — 북해 오프쇼어 PSV / 해저작업선',
      routeLabel: '북해 (노르웨이 스타방에르 - 영국 애버딘)',
      englishRequirement: '유창한 영어 (Kongsberg / 노르웨이 엔지니어 직접 협업)',
      contractTolerance: '6주 승선 / 6주 휴가 교대',
      highlights: [
        '유럽 오프쇼어 6주 승선 / 6주 휴가 교대 근무, 국적 제한 없음',
        '북해 최신 Kongsberg DP2 및 디젤-전기 추진 시스템 운용',
        '노르웨이 입국 수속 및 BOSIET 해상안전 교육 전액 지원',
      ],
      description:
        'Kongsberg DP2 동적위치제어, 6.6kV 고압 배전반, 아지무스 스러스터 인버터 및 ROV 지원 전기시스템 정비 담당.',
      welfare: [
        '국제 이동 경비 100% 지원 및 프리미엄 오프쇼어 보험 가입',
        '북유럽 기준 1인 선실, 헬스장 및 고속 위성 인터넷 완비',
      ],
    },
  },
  'job-3e-lng-qatar': {
    en: {
      title: 'Third Engineer (3/E) — LNG Carrier 174,000 m³ (Qatar)',
      routeLabel: 'Ras Laffan (Qatar) - Europe - Northeast Asia',
      englishRequirement: 'Good technical English (Marlins >= 75%)',
      highlights: [
        'Welcomes junior tanker/cargo engineers transitioning to 2023-built LNG fleet',
        'Sign-on at Ras Laffan energy hub (Qatar), open to multiple nationalities',
        'Stable USD salary with LNG gas allowance & fast-track promotion to 2/E',
      ],
      description:
        'Keep engine watches with senior engineers, manage auxiliary generators, air compressors, purifiers, and assist on WinGD X-DF Dual-Fuel LNG engines.',
      welfare: [
        'Sponsored IGF / Advanced LNG certification for high-potential candidates',
        'Round-trip airfare via Hamad International Airport (Doha)',
      ],
    },
    zh: {
      title: '二管轮 (3/E) — 174,000 m³ LNG 液化天然气船 (卡塔尔)',
      routeLabel: '卡塔尔拉斯拉凡 - 欧洲 - 东北亚',
      englishRequirement: '良好技术英语 (Marlins >= 75%)',
      highlights: [
        '欢迎有油化/货船资历的年轻轮机员转型2023年新一代 LNG 船队',
        '在卡塔尔拉斯拉凡能源港登船，向多国籍船员开放',
        '稳定美元薪资加 LNG 专项津贴，快速晋升大管轮通道',
      ],
      description:
        '协助高级轮机员值机舱班，管理副机、空压机、分油机并参与 WinGD X-DF 双燃料 LNG 主机保养。',
      welfare: [
        '为潜力船员免费提供 IGF / LNG 高级培训认证',
        '全额承担经多哈哈马德国际机场的往返机票',
      ],
    },
    ja: {
      title: '二等機関士 (3/E) — LNG運搬船 174,000 m³ (カタール)',
      routeLabel: 'ラスラファン (カタール) - 欧州 - 北東アジア',
      englishRequirement: '良好な技術英語 (Marlins 75%以上)',
      highlights: [
        'タンカー/貨物船からの2023年建造最新LNG船へのキャリアチェンジ歓迎',
        'カタール・ラスラファン港乗船、多国籍クルー募集中',
        '安定したUSD給与＋LNG手当、一等機関士への早期昇進ルート',
      ],
      description:
        '上級機関士との機関当直、発電機・空気圧縮機・清浄機の管理およびWinGD X-DF二元燃料LNG主機の保守補佐。',
      welfare: [
        '有望候補者へのIGF / LNG上級資格取得費用を無償支援',
        'ドーハ・ハマド国際空港経由の往復航空券を全額支給',
      ],
    },
    ko: {
      title: '2등기관사 (3/E) — LNG 운반선 174,000 m³ (카타르)',
      routeLabel: '라스라판 (카타르) - 유럽 - 동북아',
      englishRequirement: '기술 영어 우수 (Marlins 75% 이상)',
      highlights: [
        '탱커/화물선 경력 젊은 기관사의 2023년 신조 LNG 선대 전환 환영',
        '카타르 라스라판 에너지항 승선, 다국적 선원 모집',
        '안정적 USD 급여 + LNG 수당 및 1등기관사 빠른 승진 트랙',
      ],
      description:
        '상급 기관사와 기관실 당직, 보조발전기·공기압축기·청정기 관리 및 WinGD X-DF 이중연료 LNG 주기관 정비 보조.',
      welfare: [
        '우수 지원자 대상 IGF / 고급 LNG 자격 교육 무상 지원',
        '도하 하마드 국제공항 경유 왕복 항공권 전액 제공',
      ],
    },
  },
  'job-bosun-cape-australia': {
    en: {
      title: 'Bosun / Boatswain (BSN) — Capesize Bulk Carrier 180,500 DWT (Australia)',
      routeLabel: 'Port Hedland (Australia) - Japan - Singapore',
      englishRequirement: 'Good deck English; Australia Maritime Crew Visa (MCV) assisted',
      highlights: [
        'Stable iron ore route between Australia, Japan, and Singapore',
        '100% support for Australia Maritime Crew Visa (MCV 988) & round-trip flights',
        'High Hold Cleaning bonus paid transparently on board',
      ],
      description:
        'Lead AB/OS deck crew in deck maintenance, cargo hold painting, mooring winch operations at Port Hedland iron ore berths, and AMSA inspection readiness.',
      welfare: [
        'Base wage + Fixed Overtime + 300 USD/voyage hold cleaning bonus',
        'Strict compliance with MLC 2006 & AMSA Australia safety standards',
      ],
    },
    zh: {
      title: '水手长 (BSN) — 好望角型散货船 180,500 DWT (澳大利亚)',
      routeLabel: '澳大利亚黑德兰港 - 日本 - 新加坡',
      englishRequirement: '良好甲板英语沟通，协助办理澳大利亚海员签证 (MCV)',
      highlights: [
        '澳-日-新稳定铁矿石专线，航线规律不繁杂',
        '100%协助办理澳大利亚海员签证 (MCV 988) 及往返机票',
        '高额扫舱奖金 (Hold Cleaning) 船上公开透明发放',
      ],
      description:
        '带领 AB/OS 水手团队负责甲板保养、货舱油漆、黑德兰港矿石码头靠泊带缆及澳大利亚 AMSA 检查迎检准备。',
      welfare: [
        '基本工资 + 固定加班费 + 每航次 300 美元清舱奖金',
        '严格遵守 MLC 2006 公约与澳大利亚 AMSA 安全标准',
      ],
    },
    ja: {
      title: '甲板長 (BSN) — ケープサイズばら積み船 180,500 DWT (豪州)',
      routeLabel: 'ポートヘッドランド (豪州) - 日本 - シンガポール',
      englishRequirement: '甲板業務の英語会話良好・豪州船員ビザ(MCV)支援',
      highlights: [
        '豪州・日本・シンガポール間の安定した鉄鉱石専用航路',
        '豪州船員ビザ(MCV 988)取得および往復航空券を100%サポート',
        '高額な船倉清掃ボーナスを船上で透明支給',
      ],
      description:
        'AB/OS甲板員を指揮し、甲板保守・貨物倉塗装・ポートヘッドランド港での係留作業および豪州AMSA検査対応を担当。',
      welfare: [
        '基本給＋固定残業手当＋貨物倉清掃ボーナス 300 USD/航海',
        'MLC 2006および豪州AMSA安全基準に厳格準拠',
      ],
    },
    ko: {
      title: '갑판장 (BSN) — 케이프사이즈 벌크선 180,500 DWT (호주)',
      routeLabel: '포트헤들랜드 (호주) - 일본 - 싱가포르',
      englishRequirement: '갑판 업무 영어 소통 원활, 호주 선원 비자(MCV) 지원',
      highlights: [
        '호주-일본-싱가포르 안정적인 철광석 정기 항로',
        '호주 선원 비자(MCV 988) 수속 및 왕복 항공권 100% 지원',
        '높은 화물창 청소 보너스(Hold Cleaning) 선상 투명 지급',
      ],
      description:
        'AB/OS 갑판원 지휘, 갑판 정비·화물창 도장, 포트헤들랜드 철광석 부두 계류 작업 및 호주 AMSA 검사 대비 수행.',
      welfare: [
        '기본급 + 고정 시간외수당 + 항차당 300 USD 화물창 청소 보너스',
        'MLC 2006 및 호주 AMSA 안전 규정 철저 준수',
      ],
    },
  },
  'job-master-ahts-offshore': {
    en: {
      title: 'Master / Captain (CAPT) — Offshore Supply / AHTS 8,000 kW',
      routeLabel: 'Bach Ho / Nam Con Son Oilfields (Vung Tau Base, Vietnam)',
      englishRequirement: 'Fluent Offshore & Oil/Gas Maritime English',
      contractTolerance: '2 mo on / 1 mo paid off',
      highlights: [
        'Short Offshore rotation (2 months on board / 1 month paid leave at home)',
        'High-tier social/health insurance & 24/7 offshore accident coverage',
        'Direct sign-on at Vung Tau Oil & Gas Supply Base',
      ],
      description:
        'Command DP2 AHTS offshore supply vessel supporting offshore rigs on Vietnam continental shelf, handling anchor operations and rig supply safely.',
      welfare: [
        'Standby & leave base pay according to corporate offshore policy',
        'Shuttle transport or domestic flight to Vung Tau covered',
      ],
    },
    zh: {
      title: '船长 (CAPT) — 海工辅助船 AHTS 8,000 kW',
      routeLabel: '白虎油田 / 南昆山油气田 (越南头顿基地)',
      englishRequirement: '流利海工及油气行业海事英语',
      contractTolerance: '在船2个月 / 带薪休假1个月',
      highlights: [
        '短周期海工倒班（海上工作2个月 / 居家带薪休假1个月）',
        '高标准社保医保及24小时海上油气意外险',
        '在头顿石油服务港直接登船',
      ],
      description:
        '指挥 DP2 AHTS 海工三用工作船服务越南大陆架海上钻井平台，安全执行起抛锚及平台补给作业。',
      welfare: [
        '按集团制度享受待船及休假基本工资',
        '报销前往头顿港的国内机票或接送交通费',
      ],
    },
    ja: {
      title: '船長 (CAPT) — オフショア支援船 AHTS 8,000 kW',
      routeLabel: 'バクホー / ナムコンソン油田 (ベトナム・ブンタウ基地)',
      englishRequirement: 'オフショア・石油ガス向け流暢な海事英語',
      contractTolerance: '2ヶ月乗船 / 1ヶ月有給休暇',
      highlights: [
        '短期オフショアローテーション（2ヶ月乗船 / 1ヶ月有給休暇）',
        '高水準の社会・医療保険および24時間オフショア傷害保険完備',
        'ブンタウ石油基地港で直接乗船',
      ],
      description:
        'ベトナム大陸棚の海洋掘削リグを支援するDP2 AHTS船を指揮し、アンカーハンドリングおよび補給作業を安全に遂行。',
      welfare: [
        'グループ規定に基づく待機・休暇中の基本給支給',
        'ブンタウまでの国内航空券または送迎交通費を支援',
      ],
    },
    ko: {
      title: '선장 (CAPT) — 해양플랜트 지원선 AHTS 8,000 kW',
      routeLabel: '백호 / 남꼰선 해상유전 (베트남 붕따우 기지)',
      englishRequirement: '유창한 해양플랜트·오일가스 해사 영어',
      contractTolerance: '2개월 승선 / 1개월 유급휴가',
      highlights: [
        '단기 오프쇼어 교대 근무 (2개월 승선 / 1개월 자택 유급휴가)',
        '고급 사회·건강보험 및 24시간 해양플랜트 상해보험 가입',
        '붕따우 석유서비스항에서 즉시 승선',
      ],
      description:
        '베트남 대륙붕 해상 시추선 지원 DP2 AHTS 선박 지휘, 앵커 핸들링 및 시추선 보급 작업 안전 수행.',
      welfare: [
        '그룹 규정에 따른 대기 및 휴가 기간 기본급 지급',
        '붕따우 이동 국내선 항공권 또는 셔틀 교통비 지원',
      ],
    },
  },
  'job-oiler-vrsb-5k': {
    en: {
      routeLabel: 'Domestic Coastal Hai Phong - Nghi Son - Cai Mep - Can Tho',
      englishRequirement: 'No foreign language required',
      highlights: [
        '2020-built coastal vessel with smooth, reliable Hanshin main engine',
        'Weekly calls at Vietnamese ports with continuous 4G cellular coverage',
        'Welcomes newly promoted oilers or recent engine cadets',
      ],
      description:
        'Keep engine room watch with Engineer Officers, monitor Hanshin LH36L main engine temperature/pressure, auxiliary machinery, and routine maintenance.',
      welfare: [
        'Full social insurance, holiday bonuses, and 13th-month salary',
        '100% travel expenses covered from hometown to Cai Mep Port',
      ],
    },
    zh: {
      routeLabel: '越南南北沿海航线 (海防 - 宜山 - 盖梅 - 芹苴)',
      englishRequirement: '不要求外语',
      highlights: [
        '2020年新造船舶，配备平稳可靠的 Hanshin 主机',
        '每周频繁挂靠越南港口，全程4G网络信号稳定',
        '欢迎新晋机工或刚结束实习的机舱学员',
      ],
      description:
        '随轮机员值机舱班，监测 Hanshin LH36L 主机及辅机温度压力参数，协助日常清洁与定期保养。',
      welfare: [
        '全额缴纳社会保险，享有节日奖金及第13个月年终薪资',
        '100%报销从家乡前往盖梅港登船的交通费用',
      ],
    },
    ja: {
      routeLabel: 'ベトナム南北内航 (ハイフォン - ギソン - カイメップ - カントー)',
      englishRequirement: '外国語不問',
      highlights: [
        '2020年建造、静粛で安定した阪神(Hanshin)製主機搭載',
        '毎週ベトナム国内港へ寄港し、安定した4G電波環境',
        '初任操機手や実習修了直後の機関員も歓迎',
      ],
      description:
        '機関士と共に機関室当直を行い、Hanshin LH36L主機・補機の温度圧力監視および定期保守・清掃をサポート。',
      welfare: [
        '社会保険完備、祝祭日賞与および13ヶ月目給与あり',
        '出身地からカイメップ港までの交通費を100%支給',
      ],
    },
    ko: {
      routeLabel: '베트남 남북 연안 (하이퐁 - 응이선 - 까이멥 - 껀터)',
      englishRequirement: '외국어 불필요',
      highlights: [
        '2020년 건조 신조선, 안정적인 한신(Hanshin) 주기관 탑재',
        '매주 베트남 항구 기항, 안정적인 4G 통신 환경 유지',
        '초임 조기수 및 실습 수료 신입 지원 가능',
      ],
      description:
        '기관사와 함께 기관실 당직 근무, Hanshin LH36L 주기관·보조기기 온도/압력 점검 및 정기 정비 보조.',
      welfare: [
        '사회보험 완비, 명절 상여금 및 13개월차 급여 지급',
        '자택에서 까이멥항 승선까지 교통비 100% 지원',
      ],
    },
  },
  'job-ab-bulk-intl': {
    en: {
      routeLabel: 'Southeast Asia - Northeast Asia',
      englishRequirement: 'Basic English steering & bridge commands',
      highlights: [
        'Competitive USD salary plus Fixed Overtime and Hold Cleaning bonuses',
        'Friendly Vietnamese Master & Officers supporting first-time ocean crew',
        'Direct sign-on at Hai Phong Port',
      ],
      description:
        'Perform helm watchkeeping, bridge lookout, mooring/unmooring operations, cargo hold cleaning (paid per voyage), and deck chipping/painting maintenance.',
      welfare: [
        'Hold cleaning bonus of 150 - 250 USD/voyage distributed directly on board',
        'Zero recruitment fees (100% MLC 2006 compliant)',
      ],
    },
    zh: {
      routeLabel: '东南亚 - 东北亚航线',
      englishRequirement: '能听懂基本英语舵令',
      highlights: [
        '极具竞争力的美元薪资，另含固定加班费及扫舱奖金',
        '越南籍船长与高级船员友善互助，适合首次跑远洋船员',
        '直接在海防港登船',
      ],
      description:
        '负责操舵值班、驾驶台瞭望、靠离泊带缆、货舱清扫（每航次另发奖金）以及甲板除锈油漆保养。',
      welfare: [
        '每次航次清舱奖金 150 - 250 美元直接在船发放',
        '免收100%船员中介费（严格遵守 MLC 2006 公约）',
      ],
    },
    ja: {
      routeLabel: '東南アジア - 北東アジア航路',
      englishRequirement: '基本的な英語操舵号令の理解',
      highlights: [
        '競争力あるUSD給与に加え、固定残業手当・船倉清掃ボーナス支給',
        '親しみやすいベトナム人船長・士官で外航初挑戦も安心サポート',
        'ハイフォン港で直接乗船',
      ],
      description:
        '操舵当直、船橋見張り、離着桟係留作業、貨物倉清掃（航海毎の特別手当あり）、甲板の塗装・保守作業を担当。',
      welfare: [
        '貨物倉清掃ボーナス 150〜250 USD/航海を船上で直接支給',
        '仲介手数料完全無料（MLC 2006条約100%準拠）',
      ],
    },
    ko: {
      routeLabel: '동남아 - 동북아 항로',
      englishRequirement: '기본 영어 조타 명령 청취 가능',
      highlights: [
        '경쟁력 있는 USD 급여 + 고정 시간외수당 및 화물창 청소 보너스',
        '친절한 베트남 선장·사관진, 첫 외항 승선자 적극 지원',
        '하이퐁항에서 직접 승선',
      ],
      description:
        '조타 당직, 선교 견시, 입출항 계류 작업, 화물창 청소(항차별 보너스 별도) 및 갑판 도장·정비 수행.',
      welfare: [
        '화물창 청소 보너스 항차당 150 - 250 USD 선상 직접 분배',
        '선원 중개수수료 100% 무료 (MLC 2006 협약 준수)',
      ],
    },
  },
  'job-cook-container': {
    en: {
      routeLabel: 'HCMC - Singapore - South Korea - Japan',
      englishRequirement: 'Basic English for ordering provisions at foreign ports',
      highlights: [
        'Friendly 20-member Asian crew, spacious 2021-built modern galley',
        'Direct sign-on at Cat Lai Port (HCMC), zero agency fees',
        'End-of-contract bonus for excellent galley hygiene audits',
      ],
      description:
        'Plan daily nutritious menus for 20 crew members, manage dry/cold provision stores under MLC 2006 hygiene standards, and prepare port provision orders.',
      welfare: [
        'Zero agency or placement fees',
        'End-of-contract bonus for excellent galley hygiene audits',
      ],
    },
    zh: {
      routeLabel: '胡志明市 - 新加坡 - 韩国 - 日本航线',
      englishRequirement: '基础英语沟通，用于在国外港口接收伙食补给 (Provision)',
      highlights: [
        '20人友善亚洲船员团队，2021年新船宽敞现代厨房',
        '直接在胡志明市吉莱港登船，免收任何中介费用',
        '合同结束时厨房卫生评优发放额外奖金',
      ],
      description:
        '为20名船员制定每日营养菜单，按 MLC 2006 卫生标准管理干货与冷库食材，并编制港口补给计划。',
      welfare: [
        '不收取任何中介或服务费用',
        '合同结束时厨房卫生评优发放额外奖金',
      ],
    },
    ja: {
      routeLabel: 'ホーチミン - シンガポール - 韓国 - 日本航路',
      englishRequirement: '外国港での食料品(Provision)受領に必要な基礎英語',
      highlights: [
        '親しみやすい20名のアジアクルー、2021年建造の広い最新ギャレー',
        'ホーチミン市カットライ港で直接乗船・仲介手数料一切無料',
        '契約満了時の厨房衛生優良評価ボーナスあり',
      ],
      description:
        '20名の乗組員向け栄養バランスの良い日々の献立作成、MLC 2006衛生基準に基づく冷凍・乾燥食材庫管理および寄港地での食料発注を担当。',
      welfare: [
        '紹介手数料は一切不要',
        '契約満了時の厨房衛生優良評価ボーナスあり',
      ],
    },
    ko: {
      routeLabel: '호치민 - 싱가포르 - 한국 - 일본 항로',
      englishRequirement: '외국 항구 식자재(Provision) 수령용 기초 영어',
      highlights: [
        '친화적인 20명 아시아 선원, 2021년 신조 넓은 최신 조리실',
        '호치민 깟라이항 직접 승선, 중개수수료 100% 무료',
        '계약 종료 시 조리실 위생 우수 평가 보너스 지급',
      ],
      description:
        '선원 20명 대상 일일 영양 식단 구성, MLC 2006 위생 기준에 따른 식자재 창고 관리 및 항구 보급 발주 담당.',
      welfare: [
        '어떠한 중개 수수료도 받지 않음',
        '계약 종료 시 조리실 위생 우수 평가 보너스 지급',
      ],
    },
  },
};

const SEED_TALENT_TRANSLATIONS: Record<string, Record<NonViLanguage, SeedTalentOverlay>> = {
  'tal-01': {
    en: {
      certificateGrade: 'Chief Mate CoC >= 3,000 GT (STCW II/2)',
      homeCity: 'Hai Phong, Vietnam',
      englishLevel: 'Marlins 86% • Japanese & Singapore shipowner experience',
    },
    zh: {
      certificateGrade: '大副适任证书 >= 3,000 GT (STCW II/2)',
      homeCity: '越南海防市',
      englishLevel: 'Marlins 86% • 日本与新加坡船东工作经验',
    },
    ja: {
      certificateGrade: '一等航海士海技免状 3,000GT以上 (STCW II/2)',
      homeCity: 'ベトナム・ハイフォン',
      englishLevel: 'Marlins 86% • 日本・シンガポール船主での乗船経験',
    },
    ko: {
      certificateGrade: '1등항해사 면허 3,000GT 이상 (STCW II/2)',
      homeCity: '베트남 하이퐁',
      englishLevel: 'Marlins 86% • 일본 및 싱가포르 선주사 경력',
    },
  },
  'tal-02': {
    en: {
      certificateGrade: 'Second Engineer CoC >= 3,000 kW (STCW III/2)',
      homeCity: 'Ba Ria - Vung Tau, Vietnam',
      englishLevel: 'Marlins 89% • European & Middle East mixed crew',
    },
    zh: {
      certificateGrade: '大管轮适任证书 >= 3,000 kW (STCW III/2)',
      homeCity: '越南巴地-头顿',
      englishLevel: 'Marlins 89% • 欧洲与中东混派船员经验',
    },
    ja: {
      certificateGrade: '一等機関士海技免状 3,000kW以上 (STCW III/2)',
      homeCity: 'ベトナム・バリア・ブンタウ',
      englishLevel: 'Marlins 89% • 欧州・中東混乗クルー経験',
    },
    ko: {
      certificateGrade: '1등기관사 면허 3,000kW 이상 (STCW III/2)',
      homeCity: '베트남 바리아붕따우',
      englishLevel: 'Marlins 89% • 유럽 및 중동 혼승 선원 경력',
    },
  },
  'tal-03': {
    en: {
      certificateGrade: 'Engine Watchkeeping Rating (STCW III/4 & III/5)',
      homeCity: 'Thai Binh, Vietnam',
      englishLevel: 'Basic maritime communication',
    },
    zh: {
      certificateGrade: '机舱值班机工证书 (STCW III/4 & III/5)',
      homeCity: '越南太平省',
      englishLevel: '基础沟通',
    },
    ja: {
      certificateGrade: '機関部当直部員証明書 (STCW III/4・III/5)',
      homeCity: 'ベトナム・タイビン省',
      englishLevel: '基礎会話レベル',
    },
    ko: {
      certificateGrade: '기관실 당직부원 자격증 (STCW III/4 & III/5)',
      homeCity: '베트남 타이빈성',
      englishLevel: '기초 회화 가능',
    },
  },
  'tal-04': {
    en: {
      certificateGrade: 'Electro-Technical Officer CoC (STCW III/6 • High Voltage)',
      homeCity: 'Ho Chi Minh City, Vietnam',
      englishLevel: 'Marlins 84% • Specialist in Reefer, DP2 & High Voltage',
    },
    zh: {
      certificateGrade: '电子电气员适任证书 (STCW III/6 • 高压电)',
      homeCity: '越南胡志明市',
      englishLevel: 'Marlins 84% • 专精冷藏箱、DP2 及高压电系统',
    },
    ja: {
      certificateGrade: '電子電気士官免状 (STCW III/6・高圧電気)',
      homeCity: 'ベトナム・ホーチミン市',
      englishLevel: 'Marlins 84% • リーファー・DP2・高圧電気専門',
    },
    ko: {
      certificateGrade: '전자전기사관 면허 (STCW III/6 • 고압전기)',
      homeCity: '베트남 호치민시',
      englishLevel: 'Marlins 84% • 냉동컨테이너, DP2 및 고압전기 전문',
    },
  },
  'tal-05': {
    en: {
      certificateGrade: 'Deck Watchkeeping Officer CoC (STCW II/1 • Gas Tanker)',
      homeCity: 'Da Nang, Vietnam',
      englishLevel: 'Marlins 88% • Japanese Gas Carrier experience',
    },
    zh: {
      certificateGrade: '甲板值班高级船员适任证 (STCW II/1 • 气体船)',
      homeCity: '越南岘港市',
      englishLevel: 'Marlins 88% • 具备日本液化气船资历',
    },
    ja: {
      certificateGrade: '甲板当直士官海技免状 (STCW II/1・ガスタンカー)',
      homeCity: 'ベトナム・ダナン市',
      englishLevel: 'Marlins 88% • 日本ガス運搬船での経験あり',
    },
    ko: {
      certificateGrade: '갑판 당직사관 면허 (STCW II/1 • 가스탱커)',
      homeCity: '베트남 다낭시',
      englishLevel: 'Marlins 88% • 일본 가스선 승선 경력 보유',
    },
  },
  'tal-06': {
    en: {
      certificateGrade: 'Bosun / Able Seafarer (STCW II/5 • Capesize Bulk)',
      homeCity: 'Nghe An, Vietnam',
      englishLevel: 'Good deck English • Holds Australia MCV Visa',
    },
    zh: {
      certificateGrade: '水手长 / 高级水手 (STCW II/5 • 好望角型散货船)',
      homeCity: '越南义安省',
      englishLevel: '甲板英语沟通良好 • 已持澳大利亚 MCV 签证',
    },
    ja: {
      certificateGrade: '甲板長 / 熟練甲板手 (STCW II/5・ケープサイズ)',
      homeCity: 'ベトナム・ゲアン省',
      englishLevel: '甲板英語良好 • 豪州MCVビザ保有済み',
    },
    ko: {
      certificateGrade: '갑판장 / 숙련갑판원 (STCW II/5 • 케이프사이즈 벌크)',
      homeCity: '베트남 응에안성',
      englishLevel: '갑판 영어 원활 • 호주 MCV 비자 보유',
    },
  },
};

const DEMO_APPLICATION_COVER_NOTE: Record<NonViLanguage, string> = {
  en: 'Just completed a 9-month contract on a 35,000 DWT Bulk Carrier on the Japan–Korea route; all STCW certificates are valid and ready to join at Hai Phong.',
  zh: '刚完成日韩航线 35,000 DWT 散货船9个月合同，全套 STCW 证书有效，随时可在海防港登船。',
  ja: '日韓航路の35,000 DWTばら積み船での9ヶ月契約を満了したばかりで、全証書有効・ハイフォン港での即日乗船が可能です。',
  ko: '한일 항로 35,000 DWT 벌크선 9개월 계약을 막 완료했으며, 모든 STCW 증서가 유효해 하이퐁항 즉시 승선 가능합니다.',
};

const SELF_PUBLISHED_TALENT_DEFAULTS: Record<NonViLanguage, SeedTalentOverlay> = {
  en: {
    certificateGrade: 'STCW CoC & CrewLink Digital STCW Vault',
    homeCity: 'Hai Phong',
    englishLevel: 'Maritime English / STCW Vault Verified',
  },
  zh: {
    certificateGrade: 'STCW 适任证书 & CrewLink 电子证书库',
    homeCity: '海防市',
    englishLevel: '海事英语交流 / STCW 证书库已验证',
  },
  ja: {
    certificateGrade: 'STCW海技免状 & CrewLink デジタル証書ウォレット',
    homeCity: 'ハイフォン',
    englishLevel: '海事英語対応 / STCWウォレット認証済み',
  },
  ko: {
    certificateGrade: 'STCW 해기사 면허 & CrewLink STCW 지갑',
    homeCity: '하이퐁',
    englishLevel: '해사 영어 소통 / STCW 지갑 인증됨',
  },
};

export interface LocalizableCompanyInput {
  id: string;
  name: string;
  locationVi: string;
}

export function localizeCompany(
  company: LocalizableCompanyInput,
  lang: AppLanguage,
): { name: string; location: string } {
  if (lang === 'vi') {
    return { name: company.name, location: company.locationVi };
  }
  const overlay = SEED_COMPANY_TRANSLATIONS[company.id]?.[lang];
  if (overlay) return overlay;

  const location =
    company.locationVi === 'Hải Phòng / TP.HCM'
      ? lang === 'en'
        ? 'Hai Phong / HCMC'
        : lang === 'zh'
          ? '海防 / 胡志明市'
          : lang === 'ja'
            ? 'ハイフォン / ホーチミン'
            : '하이퐁 / 호치민'
      : company.locationVi;

  return { name: company.name, location };
}

export interface LocalizableJobInput {
  id: string;
  title: string;
  rankCode: string;
  vesselTypeCode: string;
  routeLabelVi: string;
  contractMonths: number;
  contractToleranceText: string;
  victuallingAllowanceText: string;
  minDwt: number | null;
  englishRequirementVi: string;
  highlightsVi: string[];
  descriptionVi: string;
  welfareVi: string[];
  company: LocalizableCompanyInput;
  vessel: { dwt: number; engineKw: number } | null;
}

export interface LocalizedJobContent {
  title: string;
  companyName: string;
  companyLocation: string;
  routeLabel: string;
  englishRequirement: string;
  contractTolerance: string;
  victuallingAllowance: string;
  highlights: string[];
  description: string;
  welfare: string[];
}

export function buildLocalizedJobTitle(
  rankCode: string,
  vesselTypeCode: string,
  dwt: number | null | undefined,
  lang: AppLanguage,
): string {
  const rankLabel = getRankName(rankCode, lang, { withShortCode: true });
  const vesselLabel = getVesselTypeName(vesselTypeCode, lang, { short: true });
  const dwtSuffix = dwt && dwt > 0 ? ` ${dwt.toLocaleString('en-US')} DWT` : '';
  return `${rankLabel} — ${vesselLabel}${dwtSuffix}`;
}

export function localizeJobContent(
  job: LocalizableJobInput,
  lang: AppLanguage,
): LocalizedJobContent {
  const company = localizeCompany(job.company, lang);

  if (lang === 'vi') {
    return {
      title: job.title,
      companyName: company.name,
      companyLocation: company.location,
      routeLabel: job.routeLabelVi,
      englishRequirement: job.englishRequirementVi,
      contractTolerance: job.contractToleranceText,
      victuallingAllowance: job.victuallingAllowanceText,
      highlights: job.highlightsVi,
      description: job.descriptionVi,
      welfare: job.welfareVi,
    };
  }

  const overlay = SEED_JOB_TRANSLATIONS[job.id]?.[lang];
  const dwt = job.vessel?.dwt ?? job.minDwt;
  const generatedTitle = buildLocalizedJobTitle(job.rankCode, job.vesselTypeCode, dwt, lang);

  return {
    title: overlay?.title ?? generatedTitle,
    companyName: company.name,
    companyLocation: company.location,
    routeLabel: overlay?.routeLabel ?? job.routeLabelVi,
    englishRequirement: overlay?.englishRequirement ?? job.englishRequirementVi,
    contractTolerance:
      overlay?.contractTolerance ??
      formatContractDuration(job.contractMonths, job.contractToleranceText, lang),
    victuallingAllowance: formatVictuallingAllowance(job.victuallingAllowanceText, lang),
    highlights: overlay?.highlights ?? job.highlightsVi,
    description: overlay?.description ?? job.descriptionVi,
    welfare: overlay?.welfare ?? job.welfareVi,
  };
}

export interface LocalizableTalentInput {
  id: string;
  certificateGradeVi: string;
  homeCityVi: string;
  englishLevelVi: string;
}

export function localizeTalentContent(
  talent: LocalizableTalentInput,
  lang: AppLanguage,
): { certificateGrade: string; homeCity: string; englishLevel: string } {
  if (lang === 'vi') {
    return {
      certificateGrade: talent.certificateGradeVi,
      homeCity: talent.homeCityVi,
      englishLevel: talent.englishLevelVi,
    };
  }

  const overlay = SEED_TALENT_TRANSLATIONS[talent.id]?.[lang];
  if (overlay) return overlay;

  const defaults = SELF_PUBLISHED_TALENT_DEFAULTS[lang];
  return {
    certificateGrade:
      talent.certificateGradeVi === 'GCNKNCM & Hồ sơ Ví STCW CrewLink'
        ? defaults.certificateGrade
        : talent.certificateGradeVi,
    homeCity: talent.homeCityVi === 'Hải Phòng' ? defaults.homeCity : talent.homeCityVi,
    englishLevel:
      talent.englishLevelVi === 'Giao tiếp Hàng hải / Đã xác thực Ví STCW'
        ? defaults.englishLevel
        : talent.englishLevelVi,
  };
}

export interface LocalizableApplicationInput {
  id: string;
  jobId: string;
  jobTitle: string;
  companyName: string;
  rankCode: string;
  vesselTypeCode: string;
  currentRankCode: string;
  coverNote: string | null;
  matchResult: QualificationMatchResult;
}

export function localizeMatchWarnings(
  matchResult: QualificationMatchResult,
  jobRankCode: string,
  candidateRankCode: string,
  lang: AppLanguage,
): string[] {
  if (lang === 'vi') {
    return matchResult.warningsVi;
  }

  const warnings: string[] = [];
  const candRankName = getRankName(candidateRankCode, lang);
  const jobRankName = getRankName(jobRankCode, lang);

  if (matchResult.rankScore === 15) {
    const map: Record<NonViLanguage, string> = {
      en: `Current rank (${candRankName}) is in the same department but differs from target rank (${jobRankName}).`,
      zh: `当前职务 (${candRankName}) 同属一个部门，但与招聘职位 (${jobRankName}) 不同。`,
      ja: `現在の職位 (${candRankName}) は同部門ですが、募集職位 (${jobRankName}) と異なります。`,
      ko: `현재 직책 (${candRankName})은 같은 부서이나 모집 직책 (${jobRankName})과 다릅니다.`,
    };
    warnings.push(map[lang]);
  } else if (matchResult.rankScore === 0) {
    const map: Record<NonViLanguage, string> = {
      en: `Profile rank (${candRankName}) does not match the advertised position (${jobRankName}).`,
      zh: `简历当前职务 (${candRankName}) 与招聘职位 (${jobRankName}) 不匹配。`,
      ja: `プロフィールの職位 (${candRankName}) が募集職位 (${jobRankName}) と一致していません。`,
      ko: `프로필 직책 (${candRankName})이 모집 직책 (${jobRankName})과 일치하지 않습니다.`,
    };
    warnings.push(map[lang]);
  }

  if (matchResult.missingOrExpiredCertCodes.length > 0) {
    const count = matchResult.missingOrExpiredCertCodes.length;
    const codes = matchResult.missingOrExpiredCertCodes.join(', ');
    const map: Record<NonViLanguage, string> = {
      en: `Missing or expired ${count} required certificate(s): ${codes}.`,
      zh: `缺少或已过期 ${count} 项必需证书：${codes}。`,
      ja: `必須証書 ${count} 件が未登録または期限切れです (${codes})。`,
      ko: `필수 증서 ${count}건이 누락되었거나 만료되었습니다 (${codes}).`,
    };
    warnings.push(map[lang]);
  }

  if ((matchResult.needsVerificationCertCodes?.length ?? 0) > 0) {
    const list = matchResult.needsVerificationCertCodes ?? [];
    const count = list.length;
    const codes = list.join(', ');
    const map: Record<NonViLanguage, string> = {
      en: `${count} generic certificate(s) require GT/kW tier verification: ${codes}.`,
      zh: `有 ${count} 项通用适任证书需核验吨位/功率等级限制：${codes}。`,
      ja: `${count} 件の汎用海技免状についてトン数・出力限定の追加確認が必要です (${codes})。`,
      ko: `${count}건의 범용 해기면허에 대해 톤수/출력 등급 추가 확인이 필요합니다 (${codes}).`,
    };
    warnings.push(map[lang]);
  }

  if (matchResult.expiringCertCodes.length > 0) {
    const count = matchResult.expiringCertCodes.length;
    const codes = matchResult.expiringCertCodes.join(', ');
    const map: Record<NonViLanguage, string> = {
      en: `${count} certificate(s) expiring within 90 days: ${codes}.`,
      zh: `有 ${count} 项证书将在90天内到期：${codes}。`,
      ja: `${count} 件の証書が90日以内に期限切れとなります (${codes})。`,
      ko: `${count}건의 증서가 90일 이내 만료 예정입니다 (${codes}).`,
    };
    warnings.push(map[lang]);
  }

  if (matchResult.experienceScore === 0) {
    const map: Record<NonViLanguage, string> = {
      en: 'No sea service logged on an equivalent vessel type or tonnage yet.',
      zh: '尚未记录同等船型或吨位的海上服务资历。',
      ja: '同等船種・トン数での乗船履歴がまだ登録されていません。',
      ko: '동급 선종 또는 톤수의 승선 경력이 아직 등록되지 않았습니다.',
    };
    warnings.push(map[lang]);
  } else if (matchResult.experienceScore < 20) {
    const map: Record<NonViLanguage, string> = {
      en: 'Rank-specific or vessel-type sea service experience is below the full requirement.',
      zh: '同职务或同船型海上资历尚未达到全部要求月数。',
      ja: '該当職位または同等船種での乗船経験月数が基準を下回っています。',
      ko: '해당 직책 또는 동급 선종 승선 경력이 기준 개월 수에 미달합니다.',
    };
    warnings.push(map[lang]);
  }

  if (matchResult.availabilityScore > 0 && matchResult.availabilityScore <= 2) {
    const map: Record<NonViLanguage, string> = {
      en: 'Ready-to-join date is more than 14 days after the estimated sign-on date.',
      zh: '可登船日期晚于预计登船日期超过14天。',
      ja: '乗船可能日が予定乗船日より14日以上遅くなっています。',
      ko: '승선 가능일이 예정 승선일보다 14일 이상 늦습니다.',
    };
    warnings.push(map[lang]);
  } else if (matchResult.availabilityScore > 2 && matchResult.availabilityScore < 10) {
    const map: Record<NonViLanguage, string> = {
      en: 'Ready-to-join date is slightly later than the estimated sign-on schedule.',
      zh: '可登船日期略晚于预计换班登船时间，需协商衔接。',
      ja: '乗船可能日が予定乗船日よりやや遅いため日程調整が必要です。',
      ko: '승선 가능일이 예정 교대일보다 다소 늦어 일정 조율이 필요합니다.',
    };
    warnings.push(map[lang]);
  } else if (matchResult.availabilityScore === 0) {
    const map: Record<NonViLanguage, string> = {
      en: 'Profile has "Ready to Join" availability turned off (or exceeds urgent relief window).',
      zh: '简历当前关闭了"可随时登船"状态（或超出紧急换班窗口）。',
      ja: 'プロフィールの「乗船可能」ステータスがオフ（または緊急交代期限超過）です。',
      ko: '프로필의 "승선 가능" 상태가 꺼져 있거나 긴급 교대 기한을 초과했습니다.',
    };
    warnings.push(map[lang]);
  }

  return warnings;
}

export function localizeApplicationContent(
  app: LocalizableApplicationInput,
  lang: AppLanguage,
): { jobTitle: string; companyName: string; coverNote: string | null; warnings: string[] } {
  const warnings = localizeMatchWarnings(app.matchResult, app.rankCode, app.currentRankCode, lang);
  if (lang === 'vi') {
    return {
      jobTitle: app.jobTitle,
      companyName: app.companyName,
      coverNote: app.coverNote,
      warnings,
    };
  }

  const jobOverlay = SEED_JOB_TRANSLATIONS[app.jobId]?.[lang];
  const dwtMatch = app.jobTitle.match(/([\d,]+)\s*DWT/i);
  const parsedDwt = dwtMatch ? parseInt(dwtMatch[1]!.replace(/,/g, ''), 10) : null;
  const localizedJobTitle =
    jobOverlay?.title ??
    buildLocalizedJobTitle(app.rankCode, app.vesselTypeCode, parsedDwt, lang);

  let localizedCompanyName = app.companyName;
  if (app.companyName === 'Công ty Cổ phần Vận tải Biển Đông Hải') {
    localizedCompanyName = SEED_COMPANY_TRANSLATIONS['comp-donghai']![lang].name;
  } else if (app.companyName === 'Công ty TNHH Vận tải Thủy bộ Nam Việt') {
    localizedCompanyName = SEED_COMPANY_TRANSLATIONS['comp-namviet-coastal']![lang].name;
  } else {
    const matchedCompEntry = Object.entries(SEED_COMPANY_TRANSLATIONS).find(
      ([, langs]) => langs.en.name === app.companyName,
    );
    if (matchedCompEntry) {
      localizedCompanyName = matchedCompEntry[1][lang].name;
    }
  }

  const localizedCoverNote =
    app.id === 'app-demo-01' ? DEMO_APPLICATION_COVER_NOTE[lang] : app.coverNote;

  return {
    jobTitle: localizedJobTitle,
    companyName: localizedCompanyName,
    coverNote: localizedCoverNote,
    warnings,
  };
}

export interface LocalizableRecentSearchInput {
  keyword: string;
  department: string;
  rankCode: string;
  vesselTypeCode: string;
  workRegion: string;
  workCountry: string;
  joiningPortCode: string;
  locationQuery: string;
  label: string;
  locationSummary: string;
}

export function localizeRecentSearchItem(
  item: LocalizableRecentSearchInput,
  lang: AppLanguage,
): { label: string; locationSummary: string } {
  const posParts: string[] = [];
  if (item.keyword.trim()) {
    posParts.push(item.keyword.trim());
  }
  if (item.rankCode !== 'ALL') {
    posParts.push(getRankName(item.rankCode, lang, { withShortCode: true }));
  } else if (item.department !== 'ALL' && !item.keyword.trim()) {
    posParts.push(getDepartmentName(item.department as MaritimeDepartment, lang));
  }
  if (item.vesselTypeCode !== 'ALL') {
    posParts.push(getVesselTypeName(item.vesselTypeCode, lang, { short: true }));
  }

  let locationSummary = '';
  if (item.joiningPortCode !== 'ALL') {
    const country = getWorkplaceCountry(item.workCountry);
    const portShort = getPortName(item.joiningPortCode, lang, { short: true });
    locationSummary = country ? `${country.flag} ${portShort}` : portShort;
  } else if (item.workCountry !== 'ALL') {
    const country = getWorkplaceCountry(item.workCountry);
    const countryName = getCountryName(item.workCountry, lang);
    locationSummary = country ? `${country.flag} ${countryName}` : countryName;
  } else if (item.workRegion !== 'ALL') {
    const reg = getWorkRegion(item.workRegion);
    const regName = getWorkRegionName(item.workRegion, lang);
    locationSummary = reg ? `${reg.icon} ${regName}` : regName;
  } else if (item.locationQuery.trim()) {
    locationSummary = `📍 ${item.locationQuery.trim()}`;
  }

  const label = [posParts.join(' • '), locationSummary].filter(Boolean).join(' • ') || item.label;
  return {
    label,
    locationSummary: locationSummary || item.locationSummary,
  };
}

export function getMultilingualJobSearchTokens(job: {
  id: string;
  rankCode: string;
  vesselTypeCode: string;
  joiningPortCode: string;
  workCountryCode?: string;
  workRegionCode?: string;
  company: LocalizableCompanyInput;
}): string[] {
  const tokens: string[] = [];

  for (const opt of SUPPORTED_LANGUAGES) {
    const lang = opt.code;
    tokens.push(getRankName(job.rankCode, lang));
    tokens.push(getVesselTypeName(job.vesselTypeCode, lang));
    tokens.push(getPortName(job.joiningPortCode, lang));
    if (job.workCountryCode) {
      tokens.push(getCountryName(job.workCountryCode, lang));
    }
    if (job.workRegionCode) {
      tokens.push(getWorkRegionName(job.workRegionCode, lang));
    }
    const comp = localizeCompany(job.company, lang);
    tokens.push(comp.name, comp.location);

    if (lang !== 'vi') {
      const overlay = SEED_JOB_TRANSLATIONS[job.id]?.[lang];
      if (overlay) {
        if (overlay.title) tokens.push(overlay.title);
        tokens.push(overlay.routeLabel, ...overlay.highlights);
      }
    }
  }

  return tokens;
}

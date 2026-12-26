import type { RouteScope } from './ranks';

export interface VesselTypeDefinition {
  code: string;
  nameVi: string;
  nameEn: string;
  requiresTankerEndorsement: boolean;
  typicalRoute: RouteScope;
}

export interface MaritimePortDefinition {
  code: string;
  nameVi: string;
  nameEn: string;
  countryCode: string;
  isDomesticVn: boolean;
}

export const VESSEL_TYPES: readonly VesselTypeDefinition[] = [
  {
    code: 'BULK_CARRIER',
    nameVi: 'Tàu hàng rời (Bulk Carrier)',
    nameEn: 'Bulk Carrier',
    requiresTankerEndorsement: false,
    typicalRoute: 'BOTH',
  },
  {
    code: 'CONTAINER',
    nameVi: 'Tàu Container',
    nameEn: 'Container Ship',
    requiresTankerEndorsement: false,
    typicalRoute: 'BOTH',
  },
  {
    code: 'GENERAL_CARGO',
    nameVi: 'Tàu hàng bách hóa / Tổng hợp',
    nameEn: 'General Cargo Vessel',
    requiresTankerEndorsement: false,
    typicalRoute: 'BOTH',
  },
  {
    code: 'OIL_TANKER',
    nameVi: 'Tàu chở dầu (Oil Tanker)',
    nameEn: 'Oil Tanker',
    requiresTankerEndorsement: true,
    typicalRoute: 'BOTH',
  },
  {
    code: 'CHEMICAL_TANKER',
    nameVi: 'Tàu chở hóa chất (Chemical Tanker)',
    nameEn: 'Chemical Tanker',
    requiresTankerEndorsement: true,
    typicalRoute: 'BOTH',
  },
  {
    code: 'LPG_LNG_CARRIER',
    nameVi: 'Tàu chở khí hóa lỏng (LPG / LNG)',
    nameEn: 'LPG / LNG Gas Carrier',
    requiresTankerEndorsement: true,
    typicalRoute: 'INTERNATIONAL',
  },
  {
    code: 'OFFSHORE_VESSEL',
    nameVi: 'Tàu dịch vụ dầu khí & công trình biển (AHTS / PSV)',
    nameEn: 'Offshore Supply / AHTS / PSV',
    requiresTankerEndorsement: false,
    typicalRoute: 'BOTH',
  },
  {
    code: 'RO_RO_CAR_CARRIER',
    nameVi: 'Tàu Ro-Ro / Chở ô tô (PCC / PCTC)',
    nameEn: 'Ro-Ro / Car Carrier (PCC/PCTC)',
    requiresTankerEndorsement: false,
    typicalRoute: 'INTERNATIONAL',
  },
  {
    code: 'REEFER_VESSEL',
    nameVi: 'Tàu hàng đông lạnh (Reefer Vessel)',
    nameEn: 'Refrigerated Cargo / Reefer Vessel',
    requiresTankerEndorsement: false,
    typicalRoute: 'INTERNATIONAL',
  },
  {
    code: 'PASSENGER_CRUISE',
    nameVi: 'Tàu khách / Tàu du lịch biển',
    nameEn: 'Passenger / Cruise Vessel',
    requiresTankerEndorsement: false,
    typicalRoute: 'BOTH',
  },
  {
    code: 'VRSB_COASTAL',
    nameVi: 'Tàu pha sông biển (VR-SB)',
    nameEn: 'River-Sea Coastal Vessel (VR-SB)',
    requiresTankerEndorsement: false,
    typicalRoute: 'DOMESTIC_VRSB',
  },
  {
    code: 'DREDGER_CONSTRUCTION',
    nameVi: 'Tàu công trình / Tàu nạo vét',
    nameEn: 'Dredger / Marine Construction Vessel',
    requiresTankerEndorsement: false,
    typicalRoute: 'BOTH',
  },
  {
    code: 'TUG_BARGE',
    nameVi: 'Tàu lai dắt / Sà lan tự hành',
    nameEn: 'Tugboat / Self-Propelled Barge',
    requiresTankerEndorsement: false,
    typicalRoute: 'DOMESTIC_VRSB',
  },
] as const;

export const MARITIME_PORTS: readonly MaritimePortDefinition[] = [
  { code: 'VN_HPH', nameVi: 'Cảng Hải Phòng / Lạch Huyện', nameEn: 'Hai Phong Port', countryCode: 'VN', isDomesticVn: true },
  { code: 'VN_QNI', nameVi: 'Cảng Cái Lân / Cẩm Phả (Quảng Ninh)', nameEn: 'Quang Ninh Port', countryCode: 'VN', isDomesticVn: true },
  { code: 'VN_NSN', nameVi: 'Cảng Nghi Sơn (Thanh Hóa)', nameEn: 'Nghi Son Port', countryCode: 'VN', isDomesticVn: true },
  { code: 'VN_DAD', nameVi: 'Cảng Tiên Sa (Đà Nẵng)', nameEn: 'Da Nang Port', countryCode: 'VN', isDomesticVn: true },
  { code: 'VN_DQT', nameVi: 'Cảng Dung Quất (Quảng Ngãi)', nameEn: 'Dung Quat Port', countryCode: 'VN', isDomesticVn: true },
  { code: 'VN_QNH', nameVi: 'Cảng Quy Nhơn', nameEn: 'Quy Nhon Port', countryCode: 'VN', isDomesticVn: true },
  { code: 'VN_SGN', nameVi: 'Cảng Cát Lái / Hiệp Phước (TP.HCM)', nameEn: 'Ho Chi Minh City Port', countryCode: 'VN', isDomesticVn: true },
  { code: 'VN_CMT', nameVi: 'Cảng Cái Mép - Thị Vải / Vũng Tàu', nameEn: 'Cai Mep - Vung Tau Port', countryCode: 'VN', isDomesticVn: true },
  { code: 'VN_VCA', nameVi: 'Cảng Cần Thơ / ĐBSCL', nameEn: 'Can Tho Port', countryCode: 'VN', isDomesticVn: true },
  { code: 'SG_SIN', nameVi: 'Cảng Singapore (Nhập tàu quốc tế)', nameEn: 'Port of Singapore', countryCode: 'SG', isDomesticVn: false },
  { code: 'HK_HKG', nameVi: 'Cảng Hồng Kông', nameEn: 'Port of Hong Kong', countryCode: 'HK', isDomesticVn: false },
  { code: 'KR_PUS', nameVi: 'Cảng Busan (Hàn Quốc)', nameEn: 'Port of Busan', countryCode: 'KR', isDomesticVn: false },
  { code: 'KR_USN', nameVi: 'Cảng Ulsan / Incheon (Hàn Quốc)', nameEn: 'Port of Ulsan', countryCode: 'KR', isDomesticVn: false },
  { code: 'JP_TYO', nameVi: 'Cảng Tokyo / Yokohama (Nhật Bản)', nameEn: 'Port of Yokohama', countryCode: 'JP', isDomesticVn: false },
  { code: 'JP_UKB', nameVi: 'Cảng Kobe / Osaka (Nhật Bản)', nameEn: 'Port of Kobe', countryCode: 'JP', isDomesticVn: false },
  { code: 'AE_FJR', nameVi: 'Cảng Fujairah / Jebel Ali (UAE)', nameEn: 'Port of Fujairah / Dubai', countryCode: 'AE', isDomesticVn: false },
  { code: 'QA_RLF', nameVi: 'Cảng Ras Laffan LNG (Qatar)', nameEn: 'Ras Laffan Port', countryCode: 'QA', isDomesticVn: false },
  { code: 'NL_RTM', nameVi: 'Cảng Rotterdam (Hà Lan)', nameEn: 'Port of Rotterdam', countryCode: 'NL', isDomesticVn: false },
  { code: 'DE_HAM', nameVi: 'Cảng Hamburg (Đức)', nameEn: 'Port of Hamburg', countryCode: 'DE', isDomesticVn: false },
  { code: 'NO_SVG', nameVi: 'Căn cứ Offshore Stavanger (Na Uy)', nameEn: 'Port of Stavanger', countryCode: 'NO', isDomesticVn: false },
  { code: 'AU_PHE', nameVi: 'Cảng Port Hedland / Dampier (Úc)', nameEn: 'Port Hedland', countryCode: 'AU', isDomesticVn: false },
  { code: 'PA_BLB', nameVi: 'Cảng Balboa / Colón (Panama)', nameEn: 'Port of Balboa', countryCode: 'PA', isDomesticVn: false },
  { code: 'US_HOU', nameVi: 'Cảng Houston / Gulf Coast (Hoa Kỳ)', nameEn: 'Port of Houston', countryCode: 'US', isDomesticVn: false },
] as const;

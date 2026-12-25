import type { AppLanguage } from './i18n/types';

export interface LegalDocumentSection {
  id: string;
  title: string;
  body: string;
}

export interface LegalDocumentContent {
  title: string;
  updatedAt: string;
  summary: string;
  sections: readonly LegalDocumentSection[];
}

export const LEGAL_TERMS_CONTENT: Record<AppLanguage, LegalDocumentContent> = {
  vi: {
    title: 'Điều khoản Sử dụng Nền tảng CrewLink VN',
    updatedAt: '2026-12-01',
    summary:
      'Quy định quyền và nghĩa vụ của Thuyền viên, Chủ tàu / Manning Agency khi kết nối tuyển dụng hàng hải trên CrewLink VN theo chuẩn MLC 2006 và pháp luật Việt Nam.',
    sections: [
      {
        id: 'scope-mlc',
        title: '1. Nguyên tắc Tuyển dụng Không Thu Phí (MLC 2006)',
        body: 'CrewLink VN nghiêm cấm tuyệt đối hành vi thu phí môi giới, phí giới thiệu việc làm hoặc giữ giấy tờ gốc trái phép đối với Thuyền viên theo Công ước Lao động Hàng hải MLC 2006 (Quy định 1.4). Thuyền viên được sử dụng miễn phí 100% tính năng tìm tàu, tạo CV, lưu ví chứng chỉ STCW và nộp đơn ứng tuyển.',
      },
      {
        id: 'kyc-authenticity',
        title: '2. Xác thực Doanh nghiệp (KYC) & Tính trung thực Hồ sơ',
        body: 'Nhà tuyển dụng (Chủ tàu / Công ty cung ứng thuyền viên) phải cung cấp Giấy phép kinh doanh / Giấy phép cung ứng thuyền viên hợp lệ để được duyệt KYC trước khi tin tuyển dụng hiển thị công khai. Thuyền viên cam kết thông tin chứng chỉ STCW, Sổ thuyền viên và Nhật ký đi biển là trung thực.',
      },
      {
        id: 'violation-reporting',
        title: '3. Báo cáo Vi phạm & Chế tài Xử lý',
        body: 'Người dùng có quyền gửi báo cáo MLC 2006 đối với tin tuyển dụng giả mạo, sai lệch điều khoản hợp đồng hoặc đòi thu phí môi giới. Quản trị viên có quyền tạm ẩn tin, thu hồi quyền xác thực KYC hoặc khóa vĩnh viễn tài khoản vi phạm.',
      },
      {
        id: 'governing-law',
        title: '4. Luật áp dụng & Giải quyết Tranh chấp',
        body: 'Điều khoản này được điều chỉnh bởi Bộ luật Hàng hải Việt Nam, Bộ luật Lao động và các quy định hiện hành về dịch vụ việc làm hàng hải.',
      },
    ],
  },
  en: {
    title: 'CrewLink VN Terms of Use',
    updatedAt: '2026-12-01',
    summary:
      'Governs the rights and obligations of Seafarers, Shipowners, and Manning Agencies using CrewLink VN in compliance with MLC 2006 and Vietnamese maritime regulations.',
    sections: [
      {
        id: 'scope-mlc',
        title: '1. Zero Recruitment Fee Policy (MLC 2006)',
        body: 'CrewLink VN strictly prohibits charging placement or brokerage fees to seafarers or unlawfully withholding original identity documents under MLC 2006 Regulation 1.4. Job search, CV studio, STCW vault, and applications are 100% free for seafarers.',
      },
      {
        id: 'kyc-authenticity',
        title: '2. Employer KYC & Profile Integrity',
        body: 'Shipowners and Manning Agencies must submit valid corporate and manning licenses for KYC approval before job listings go public. Seafarers warrant that uploaded STCW certificates, Seaman Book details, and sea service records are genuine.',
      },
      {
        id: 'violation-reporting',
        title: '3. Violation Reporting & Enforcement',
        body: 'Users may submit MLC 2006 reports against fake vacancies, misleading contract terms, or illegal fee demands. Administrators may pause listings, revoke KYC badges, or suspend non-compliant accounts.',
      },
      {
        id: 'governing-law',
        title: '4. Governing Law',
        body: 'These Terms are governed by the Vietnam Maritime Code, the Labor Code of Vietnam, and applicable international maritime conventions.',
      },
    ],
  },
  zh: {
    title: 'CrewLink VN 平台使用条款',
    updatedAt: '2026-12-01',
    summary:
      '规定船员、船东及船员管理机构依据 MLC 2006 公约与越南海事法规使用 CrewLink VN 的权利与义务。',
    sections: [
      {
        id: 'scope-mlc',
        title: '1. 零中介费原则 (MLC 2006)',
        body: '依据《2006年海事劳工公约》(MLC 2006) 第1.4条，严禁向船员收取任何求职中介费或扣押证件原件。船员可免费使用找船、制作简历、STCW 证件库和投递申请功能。',
      },
      {
        id: 'kyc-authenticity',
        title: '2. 企业 KYC 认证与资料真实性',
        body: '船东及船员派遣机构须提交合法营业执照及派遣资质并通过 KYC 审核后，招聘职位方可公开发布。船员须保证上传的 STCW 证书与海上资历真实有效。',
      },
      {
        id: 'violation-reporting',
        title: '3. 违规举报与处理',
        body: '用户可举报虚假招聘、合同条款欺诈或违规收费行为。管理员有权下架职位、撤销 KYC 认证或封禁违规账号。',
      },
      {
        id: 'governing-law',
        title: '4. 适用法律',
        body: '本条款受越南海商法、劳动法及相关海事管理法规管辖。',
      },
    ],
  },
  ja: {
    title: 'CrewLink VN 利用規約',
    updatedAt: '2026-12-01',
    summary:
      'MLC 2006 およびベトナム海事法に基づき、船員・船主・配乗会社が CrewLink VN を利用する際の権利と義務を定めます。',
    sections: [
      {
        id: 'scope-mlc',
        title: '1. 紹介手数料禁止の原則 (MLC 2006)',
        body: 'MLC 2006 第1.4規則に基づき、船員へのあっせん手数料請求や原本書類の不正留置を厳禁とします。船員は求人検索、履歴書作成、STCWウォレット、応募機能を完全無料で利用できます。',
      },
      {
        id: 'kyc-authenticity',
        title: '2. 企業KYC審査と情報の正確性',
        body: '船主および配乗会社は、求人公開前に有効な事業許可証等を提出しKYC承認を受ける必要があります。船員はSTCW証書や乗船履歴の正確性を保証するものとします。',
      },
      {
        id: 'violation-reporting',
        title: '3. 違反報告と措置',
        body: '虚偽求人、契約条件の相違、違法な手数料請求に対してMLC 2006報告を行えます。管理者は求人停止、KYC取消、アカウント停止を行えます。',
      },
      {
        id: 'governing-law',
        title: '4. 準拠法',
        body: '本規約はベトナム海事法、労働法および関連海事法令に準拠します。',
      },
    ],
  },
  ko: {
    title: 'CrewLink VN 이용약관',
    updatedAt: '2026-12-01',
    summary:
      'MLC 2006 및 베트남 해사 법령에 따라 선원, 선주사 및 선원관리사가 CrewLink VN을 이용할 때의 권리와 의무를 규정합니다.',
    sections: [
      {
        id: 'scope-mlc',
        title: '1. 선원 소개 수수료 금지 원칙 (MLC 2006)',
        body: 'MLC 2006 규칙 1.4에 따라 선원에게 취업 알선 수수료를 요구하거나 원본 서류를 불법 보관하는 행위를 엄격히 금지합니다. 선원은 공고 검색, 이력서 작성, STCW 보관함 및 지원을 100% 무료로 이용할 수 있습니다.',
      },
      {
        id: 'kyc-authenticity',
        title: '2. 기업 KYC 인증 및 정보 진실성',
        body: '선주사 및 선원관리사는 채용 공고 공개 전 유효한 사업자 및 선원관리 허가증을 제출해 KYC 승인을 받아야 합니다. 선원은 등록한 STCW 증서와 승선 경력이 사실임을 보증합니다.',
      },
      {
        id: 'violation-reporting',
        title: '3. 위반 신고 및 제재',
        body: '허위 공고, 계약 조건 왜곡 또는 불법 수수료 요구에 대해 MLC 2006 신고를 접수할 수 있습니다. 관리자는 공고 중지, KYC 철회 또는 계정 정지 조치를 취할 수 있습니다.',
      },
      {
        id: 'governing-law',
        title: '4. 준거법',
        body: '본 약관은 베트남 해사법, 노동법 및 관련 해사 규정의 적용을 받습니다.',
      },
    ],
  },
};

export const PRIVACY_POLICY_CONTENT: Record<AppLanguage, LegalDocumentContent> = {
  vi: {
    title: 'Chính sách Bảo mật Dữ liệu Cá nhân (Nghị định 13/2023/NĐ-CP)',
    updatedAt: '2026-12-01',
    summary:
      'CrewLink VN tuân thủ Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân cơ bản và dữ liệu cá nhân nhạy cảm của Thuyền viên và Doanh nghiệp.',
    sections: [
      {
        id: 'pdpl-categories',
        title: '1. Dữ liệu Thu thập & Dữ liệu Nhạy cảm',
        body: 'Chúng tôi thu thập thông tin định danh (Họ tên, Email, SĐT), hồ sơ nghề nghiệp (chức danh, nhật ký đi biển) và dữ liệu nhạy cảm được mã hóa trong Kho riêng tư S3 (bản scan chứng chỉ STCW, số Hộ chiếu, số Sổ thuyền viên, giấy khám sức khỏe MLC 2006, giấy phép KYC doanh nghiệp).',
      },
      {
        id: 'pdpl-consent-vault',
        title: '2. Cơ chế Cấp quyền Xem & Nhật ký Truy cập (Audit Log)',
        body: 'Số Sổ thuyền viên và Hộ chiếu được che một phần (masked) trên danh sách xem nhanh. Nhà tuyển dụng chỉ xem được bản scan chứng chỉ gốc khi bạn bật chia sẻ hồ sơ (documentAccessGrants) hoặc khi bạn đồng ý lời mời / được mở khóa hợp lệ. Mọi lượt xem tài liệu mật đều ghi nhận Audit Log và bạn có quyền thu hồi (Revoke) bất cứ lúc nào.',
      },
      {
        id: 'pdpl-rights',
        title: '3. Quyền của Chủ thể Dữ liệu (Điều 9 Nghị định 13/2023/NĐ-CP)',
        body: 'Bạn có quyền biết, đồng ý, truy cập, chỉnh sửa dữ liệu, rút lại sự đồng ý chia sẻ giấy tờ, hoặc yêu cầu xóa vĩnh viễn tài khoản và dữ liệu cá nhân trực tiếp trong ứng dụng (DELETE /auth/account).',
      },
      {
        id: 'pdpl-security',
        title: '4. Lưu trữ An toàn & Liên hệ Bảo vệ Dữ liệu',
        body: 'Dữ liệu được truyền qua HTTPS/TLS, mật khẩu băm bcrypt, tệp nhạy cảm lưu tại Private S3 Bucket với Presigned URL hết hạn ngắn. Mọi yêu cầu về dữ liệu cá nhân xin liên hệ support@crewlink.vn.',
      },
    ],
  },
  en: {
    title: 'Personal Data Privacy Policy (Vietnam Decree 13/2023/ND-CP)',
    updatedAt: '2026-12-01',
    summary:
      'CrewLink VN complies with Vietnam Personal Data Protection Decree 13/2023/ND-CP for processing standard and sensitive personal data.',
    sections: [
      {
        id: 'pdpl-categories',
        title: '1. Data Collected & Sensitive Personal Data',
        body: 'We process contact details (name, email, phone), maritime career records (rank, sea service), and sensitive documents stored in our private S3 vault (STCW scans, Passport, Seaman Book, MLC medical certificates, corporate KYC licenses).',
      },
      {
        id: 'pdpl-consent-vault',
        title: '2. Explicit Access Grants & Audit Logging',
        body: 'Passport and Seaman Book numbers are masked in quick lists. Employers may view private document scans only under an active documentAccessGrant (application consent, accepted invitation, or verified unlock). Every private view is recorded in documentAuditLogs and can be revoked by the seafarer at any time.',
      },
      {
        id: 'pdpl-rights',
        title: '3. Data Subject Rights',
        body: 'You have the right to be informed, give or withdraw consent, access and rectify your records, revoke document access grants, and permanently delete your account and personal data (DELETE /auth/account).',
      },
      {
        id: 'pdpl-security',
        title: '4. Security & Data Protection Contact',
        body: 'All traffic is encrypted in transit, credentials are hashed, and private documents are served exclusively via short-lived Presigned URLs. Contact support@crewlink.vn for privacy inquiries.',
      },
    ],
  },
  zh: {
    title: '个人数据保护与隐私政策 (第 13/2023/ND-CP 号法令)',
    updatedAt: '2026-12-01',
    summary:
      'CrewLink VN 严格遵守越南第 13/2023/ND-CP 号个人数据保护法令，规范基础与敏感个人数据的处理。',
    sections: [
      {
        id: 'pdpl-categories',
        title: '1. 收集的数据与敏感信息',
        body: '平台收集联系方式、履历及加密存储于私有 S3 保险库的敏感证件（STCW 扫描件、护照、海员证、MLC 体检证明与企业 KYC 执照）。',
      },
      {
        id: 'pdpl-consent-vault',
        title: '2. 授权访问与审计日志',
        body: '列表视图中部分遮盖护照与海员证号。仅在有效的授权记录 (documentAccessGrants) 下，招聘方才可查看原件，所有访问均记录审计日志并可随时撤销授权。',
      },
      {
        id: 'pdpl-rights',
        title: '3. 数据主体权利',
        body: '您有权查阅、更正个人数据，随时撤回文件共享同意，并通过应用内注销功能永久删除账户与个人数据。',
      },
      {
        id: 'pdpl-security',
        title: '4. 数据安全与联系',
        body: '私有文件通过短期有效的 Presigned URL 访问。如有隐私问题请联系 support@crewlink.vn。',
      },
    ],
  },
  ja: {
    title: '個人情報保護方針 (政令 13/2023/ND-CP 準拠)',
    updatedAt: '2026-12-01',
    summary:
      'CrewLink VN はベトナム個人情報保護政令 13/2023/ND-CP に準拠し、一般および要配慮個人情報を保護します。',
    sections: [
      {
        id: 'pdpl-categories',
        title: '1. 収集データと機微情報',
        body: '連絡先、乗船経歴のほか、非公開S3保管庫に保存されるSTCW証書スキャン、パスポート、船員手帳、MLC健康証明書、企業KYC資料を適切に管理します。',
      },
      {
        id: 'pdpl-consent-vault',
        title: '2. アクセス許可と監査ログ',
        body: '一覧画面ではパスポート・船員手帳番号を一部マスク表示します。有効なアクセス許可 (documentAccessGrants) がある場合のみ原本閲覧が可能で、すべての閲覧は監査ログに記録されいつでも取消できます。',
      },
      {
        id: 'pdpl-rights',
        title: '3. データ主体の権利',
        body: '閲覧・訂正、書類共有同意の撤回、ならびにアカウントおよび個人情報の完全削除をいつでも行えます。',
      },
      {
        id: 'pdpl-security',
        title: '4. セキュリティとお問い合わせ',
        body: '機密書類は短時間有効のPresigned URLで配信されます。お問い合わせは support@crewlink.vn までご連絡ください。',
      },
    ],
  },
  ko: {
    title: '개인정보 보호정책 (시행령 13/2023/ND-CP 준수)',
    updatedAt: '2026-12-01',
    summary:
      'CrewLink VN은 베트남 개인정보 보호 시행령 13/2023/ND-CP를 준수하여 일반 및 민감 개인정보를 보호합니다.',
    sections: [
      {
        id: 'pdpl-categories',
        title: '1. 수집 항목 및 민감정보',
        body: '연락처, 승선 경력 및 비공개 S3 보관함에 암호화 저장되는 STCW 증서 스캔본, 여권, 선원수첩, MLC 건강진단서, 기업 KYC 서류를 처리합니다.',
      },
      {
        id: 'pdpl-consent-vault',
        title: '2. 열람 권한 부여 및 감사 로그',
        body: '목록에서는 여권 및 선원수첩 번호가 일부 마스킹됩니다. 유효한 접근 권한(documentAccessGrants)이 있을 때만 원본 스캔본을 열람할 수 있으며 모든 열람은 감사 로그에 기록되고 언제든 철회할 수 있습니다.',
      },
      {
        id: 'pdpl-rights',
        title: '3. 정보주체의 권리',
        body: '정보주체는 자신의 데이터 열람, 정정, 서류 공유 동의 철회 및 계정 영구 삭제를 언제든 요청할 수 있습니다.',
      },
      {
        id: 'pdpl-security',
        title: '4. 보안 조치 및 문의',
        body: '비공개 문서는 단기 만료 Presigned URL을 통해서만 제공됩니다. 문의 사항은 support@crewlink.vn 으로 연락해 주세요.',
      },
    ],
  },
};

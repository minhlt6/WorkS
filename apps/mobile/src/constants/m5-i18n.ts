import type { AppLanguage } from '@crewlink/maritime-constants';
import { useLanguageStore } from '../store/language.store';

type Line5 = readonly [string, string, string, string, string];
const LANG_ORDER: readonly AppLanguage[] = ['vi', 'en', 'zh', 'ja', 'ko'];

const M5_COPY = {
  syncNow: ['Đồng bộ Cloud', 'Sync to Cloud', '同步云端', 'クラウド同期', '클라우드 동기화'],
  syncOk: ['Đã đồng bộ dữ liệu lên Cloud.', 'Synced with cloud.', '已同步至云端。', 'クラウドと同期しました。', '클라우드와 동기화되었습니다.'],
  syncFail: ['Không thể đồng bộ lúc này, đã lưu cục bộ.', 'Sync failed, saved locally.', '暂时无法同步，已保存在本地。', '同期に失敗しましたが端末に保存しました。', '동기화에 실패하여 기기에 저장되었습니다.'],
  pickFromGallery: ['Chọn ảnh từ thư viện', 'Choose from gallery', '从相册选择', 'ライブラリから選択', '갤러리에서 선택'],
  takePhoto: ['Chụp ảnh bằng máy ảnh', 'Take photo', '拍照上传', 'カメラで撮影', '카메라로 촬영'],
  pickPdfOrFile: ['Chọn tệp PDF / ảnh', 'Choose PDF / image', '选择 PDF / 图片', 'PDF・画像を選択', 'PDF / 이미지 선택'],
  uploadSuccess: ['Đã tải tệp lên kho bảo mật thành công.', 'Uploaded securely.', '已安全上传文件。', '安全にアップロードしました。', '안전하게 업로드되었습니다.'],
  noScanYet: ['Chưa đính kèm bản scan', 'No scan attached', '未附扫描件', 'スキャン未添付', '스캔본 미첨부'],
  viewScanError: ['Không thể mở bản scan lúc này.', 'Could not open scan.', '无法打开扫描件。', 'スキャンを開けませんでした。', '스캔본을 열 수 없습니다.'],
  revokeConfirm: ['Đã thu hồi quyền xem tài liệu.', 'Document access revoked.', '已撤销访问权限。', '閲覧権限を取り消しました。', '열람 권한이 철회되었습니다.'],
  grantedVia: ['Nguồn cấp quyền', 'Granted via', '授权来源', '付与経路', '부여 경로'],
  actor: ['Người truy cập', 'Accessed by', '访问者', 'アクセス者', '열람자'],
  status: ['Trạng thái', 'Status', '状态', 'ステータス', '상태'],
  securityTitle: ['Bảo mật & Xác minh Tài khoản', 'Account Security & Verification', '账户安全与验证', 'セキュリティと認証', '보안 및 계정 인증'],
  securityBtn: ['Bảo mật & OTP', 'Security & OTP', '安全与 OTP', 'セキュリティ', '보안 및 OTP'],
  emailLabel: ['Email', 'Email', '邮箱', 'メール', '이메일'],
  phoneLabel: ['Số điện thoại', 'Phone', '手机号', '電話番号', '전화번호'],
  identifierOrEmail: ['Email hoặc Số điện thoại', 'Email or Phone', '邮箱或手机号', 'メールまたは電話番号', '이메일 또는 전화번호'],
  devOtpHint: ['Mã OTP thử nghiệm (Dev): {code}', 'Dev OTP code: {code}', '测试 OTP 验证码：{code}', '開発用OTPコード: {code}', '개발용 OTP 코드: {code}'],
  backToLogin: ['Quay lại Đăng nhập', 'Back to Sign in', '返回登录', 'ログインに戻る', '로그인으로 돌아가기'],
  stepRequestOtp: ['1. Gửi mã OTP', '1. Send OTP', '1. 发送验证码', '1. OTP送信', '1. OTP 발송'],
  stepVerifyOtp: ['2. Xác thực mã', '2. Verify OTP', '2. 验证编码', '2. コード確認', '2. 코드 확인'],
  stepNewPass: ['3. Đặt mật khẩu mới', '3. New password', '3. 设置新密码', '3. 新パスワード', '3. 새 비밀번호'],
  taxCode: ['Mã số thuế', 'Tax ID', '税号', '法人番号', '사업자등록번호'],
  hotline: ['Hotline liên hệ', 'Hotline phone', '联系电话', '連絡先電話', '연락처 전화'],
  zaloLabel: ['Zalo Crewing', 'Zalo contact', 'Zalo 联系方式', 'Zalo連絡先', 'Zalo 연락처'],
  officeLocation: ['Tỉnh / Thành phố', 'City / Region', '城市 / 地区', '都市 / 地域', '도시 / 지역'],
  addressLabel: ['Địa chỉ trụ sở', 'Office address', '办公地址', '所在地', '사무실 주소'],
  companyTypeLabel: ['Loại hình doanh nghiệp', 'Company type', '企业类型', '企業種別', '기업 유형'],
  kycLicenseStatus: ['Giấy phép KYC', 'KYC license', 'KYC 执照', 'KYC許可証', 'KYC 허가증'],
  logoUploaded: ['Đã cập nhật logo', 'Logo uploaded', '已更新徽标', 'ロゴを更新しました', '로고 업로드됨'],
  licenseUploaded: ['Đã tải giấy phép KYC', 'License uploaded', '已上传执照', '許可証をアップロードしました', '허가증 업로드됨'],
  companySaved: ['Đã lưu hồ sơ doanh nghiệp.', 'Company profile saved.', '企业资料已保存。', '企業プロフィールを保存しました。', '기업 프로필이 저장되었습니다.'],
  pendingKycNoticeTitle: ['Tin đang chờ duyệt KYC', 'Listing is Pending KYC', '职位正在等待 KYC 审核', '求人はKYC承認待ちです', '공고가 KYC 승인 대기 중입니다'],
  pendingKycNoticeBody: ['Tin tuyển dụng đã được tạo ở trạng thái PENDING_KYC và sẽ tự động hiển thị công khai ngay khi Admin duyệt hồ sơ công ty.', 'This listing was created in PENDING_KYC status and will go public automatically once Admin verifies your company.', '该职位已创建为 PENDING_KYC 状态，待管理员审核通过企业 KYC 后将自动公开。', '求人は PENDING_KYC 状態で作成されました。管理者が企業KYCを承認すると自動的に公開されます。', '공고가 PENDING_KYC 상태로 등록되었으며 관리자가 기업 KYC를 승인하면 자동으로 공개됩니다.'],
  manageJobsEmpty: ['Chưa có tin tuyển dụng nào.', 'No job posts yet.', '暂无招聘信息。', '求人はまだありません。', '등록된 공고가 없습니다.'],
  jobUpdated: ['Đã cập nhật tin tuyển dụng.', 'Job updated.', '职位已更新。', '求人を更新しました。', '공고가 수정되었습니다.'],
  jobDuplicated: ['Đã nhân bản tin tuyển dụng.', 'Job duplicated.', '职位已复制。', '求人を複製しました。', '공고가 복제되었습니다.'],
  vesselUpdated: ['Đã cập nhật thông tin tàu.', 'Vessel updated.', '船舶信息已更新。', '船舶情報を更新しました。', '선박 정보가 수정되었습니다.'],
  vesselDeleted: ['Đã xóa tàu khỏi đội tàu.', 'Vessel removed from fleet.', '已从船队移除船舶。', '船隊から削除しました。', '선단에서 삭제되었습니다.'],
  memberEmailPlaceholder: ['Email tài khoản EMPLOYER cần mời', 'EMPLOYER account email', '受邀 EMPLOYER 账号邮箱', '招待するEMPLOYERのメール', '초대할 EMPLOYER 이메일'],
  memberInvited: ['Đã thêm thành viên vào phòng Crewing.', 'Member added to crewing team.', '已添加团队成员。', 'メンバーを追加しました。', '팀원이 추가되었습니다.'],
  noMembers: ['Chưa có thành viên khác.', 'No other members yet.', '暂无其他成员。', '他のメンバーはいません。', '다른 멤버가 없습니다.'],
  inviteSentOk: ['Đã gửi lời mời nhận tàu tới thuyền viên.', 'Job invitation sent.', '已发送登船邀请。', '乗船オファーを送信しました。', '승선 제의를 발송했습니다.'],
  noOpenJobsToInvite: ['Công ty chưa có tin tuyển dụng ACTIVE để mời.', 'No ACTIVE job posts available to invite.', '暂无 ACTIVE 状态的招聘职位。', '招待可能な公開中求人がありません。', '초대할 수 있는 ACTIVE 공고가 없습니다.'],
  unlockFailed: ['Không thể mở khóa hồ sơ.', 'Could not unlock contact.', '无法解锁联系方式。', '連絡先を解除できませんでした。', '연락처를 잠금 해제할 수 없습니다.'],
  reviewsTitle: ['Đánh giá uy tín', 'Reviews & Trust', '信誉评价', '評価・レビュー', '신뢰도 및 리뷰'],
  noReviewsYet: ['Chưa có đánh giá nào.', 'No reviews yet.', '暂无评价。', 'レビューはまだありません。', '아직 리뷰가 없습니다.'],
  interviewTitle: ['Đặt lịch Phỏng vấn', 'Schedule Interview', '安排面试', '面接日程を設定', '면접 일정 잡기'],
  interviewDateLabel: ['Thời gian (ISO / YYYY-MM-DD HH:mm)', 'Date & time (YYYY-MM-DD HH:mm)', '时间 (YYYY-MM-DD HH:mm)', '日時 (YYYY-MM-DD HH:mm)', '일시 (YYYY-MM-DD HH:mm)'],
  interviewModeLabel: ['Hình thức', 'Mode', '方式', '形式', '방식'],
  interviewLocationLabel: ['Link họp Online hoặc Địa điểm', 'Meeting link or address', '线上链接或面试地址', '会議リンクまたは場所', '화상 링크 또는 장소'],
  interviewerLabel: ['Người phỏng vấn', 'Interviewer', '面试官', '面接担当者', '면접관'],
  offerTitle: ['Phiếu Đề nghị Nhập tàu (Digital Offer)', 'Digital Joining Offer', '电子登船录用书', '電子乗船オファー', '전자 승선 제안서'],
  agreedSalaryLabel: ['Mức lương chốt', 'Agreed salary', '协议薪资', '合意給与', '합의 급여'],
  flightDateLabel: ['Ngày bay dự kiến (YYYY-MM-DD)', 'Expected flight date (YYYY-MM-DD)', '预计航班日期 (YYYY-MM-DD)', '渡航予定日 (YYYY-MM-DD)', '예상 출국일 (YYYY-MM-DD)'],
  portAgentNameLabel: ['Tên đại lý cảng', 'Port agent name', '港口代理名称', '港湾代理店名', '항만 대리점명'],
  portAgentContactLabel: ['Liên hệ đại lý cảng', 'Port agent contact', '港口代理联系方式', '代理店連絡先', '대리점 연락처'],
  seamanBookMasked: ['Sổ thuyền viên', 'Seaman book', '海员证', '船員手帳', '선원수첩'],
  passportMasked: ['Hộ chiếu', 'Passport', '护照', 'パスポート', '여권'],
  endorseSeaBtn: ['Xác nhận thâm niên', 'Endorse sea service', '认证海上资历', '乗船履歴を承認', '승선 경력 인증'],
  seaServiceIdLabel: ['Mã nhật ký đi biển (Sea Service ID)', 'Sea Service Log ID', '海上资历记录 ID', '乗船履歴ID', '승선 경력 ID'],
  withdrawConfirm: ['Bạn đã rút đơn ứng tuyển.', 'Application withdrawn.', '已撤回申请。', '応募を取り下げました。', '지원을 철회했습니다.'],
  updateAppTitle: ['Cập nhật Hồ sơ Ứng tuyển', 'Update Application', '更新求职申请', '応募内容を更新', '지원서 수정'],
  mlcReasonILLEGAL_BROKER_FEE: ['Thu phí môi giới trái phép (MLC 2006)', 'Illegal recruitment fee (MLC 2006)', '违规收取中介费 (MLC 2006)', '違法な紹介手数料 (MLC 2006)', '불법 알선 수수료 요구 (MLC 2006)'],
  mlcReasonFAKE_JOB: ['Tin tuyển dụng giả mạo', 'Fake job listing', '虚假招聘信息', '虚偽の求人', '허위 채용 공고'],
  mlcReasonMISLEADING_TERMS: ['Sai lệch điều khoản lương / hợp đồng', 'Misleading contract terms', '合同或薪资条款误导', '契約条件の相違', '계약 조건 오도'],
  mlcReasonHARASSMENT: ['Quấy rối / Giao tiếp không chuẩn mực', 'Harassment', '骚扰行为', 'ハラスメント', '괴롭힘'],
  mlcReasonOTHER: ['Vi phạm khác', 'Other violation', '其他违规', 'その他', '기타 위반'],
  reviewSubmitted: ['Cảm ơn bạn đã gửi đánh giá!', 'Review submitted!', '感谢您的评价！', 'レビューを送信しました！', '평가가 등록되었습니다!'],
  reportSubmitted: ['Đã gửi báo cáo MLC 2006 tới Quản trị viên.', 'MLC 2006 report submitted to Admin.', '已向管理员提交 MLC 2006 举报。', 'MLC 2006 報告を管理者に送信しました。', 'MLC 2006 신고가 관리자에게 접수되었습니다.'],
  unreadNotifications: ['Thông báo', 'Notifications', '通知', '通知', '알림'],
  messagesInbox: ['Tin nhắn', 'Messages', '消息', 'メッセージ', '메시지'],
  noThreads: ['Chưa có cuộc trò chuyện nào.', 'No conversations yet.', '暂无对话。', '会話はまだありません。', '대화가 없습니다.'],
  noThreadsSub: ['Bắt đầu nhắn tin từ đơn ứng tuyển hoặc lời mời nhận tàu.', 'Start a chat from an application or job invitation.', '可从求职申请或登船邀请发起对话。', '応募またはオファーからチャットを開始できます。', '지원서 또는 승선 제의에서 대화를 시작하세요.'],
  realtimeOnline: ['Kết nối trực tuyến', 'Realtime connected', '实时已连接', 'リアルタイム接続中', '실시간 연결됨'],
  realtimePolling: ['Chế độ đồng bộ REST', 'REST sync mode', 'REST 同步模式', 'REST同期モード', 'REST 동기화 모드'],
  viewAttachment: ['Xem tệp đính kèm', 'Open attachment', '查看附件', '添付を開く', '첨부 파일 보기'],
  deleteAccountBtn: ['Xóa tài khoản vĩnh viễn', 'Delete account permanently', '永久注销账号', 'アカウントを完全削除', '계정 영구 삭제'],
  deleteAccountConfirm: ['Xác nhận xóa vĩnh viễn tài khoản và dữ liệu cá nhân?', 'Permanently delete your account and personal data?', '确认永久删除您的账号与个人数据？', 'アカウントと個人データを完全に削除しますか？', '계정과 개인정보를 영구 삭제하시겠습니까?'],
} as const satisfies Record<string, Line5>;

export type M5CopyKey = keyof typeof M5_COPY;

export function getM5Text(lang: AppLanguage, key: M5CopyKey): string {
  const idx = Math.max(0, LANG_ORDER.indexOf(lang));
  return M5_COPY[key][idx] ?? M5_COPY[key][0];
}

export function useM5Copy(): (key: M5CopyKey) => string {
  const language = useLanguageStore((s) => s.language);
  return (key) => getM5Text(language, key);
}

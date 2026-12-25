import type { AppLanguage } from './types';

export interface LifecycleUiDictionary {
  authExtended: {
    forgotPasswordLink: string;
    resetPasswordTitle: string;
    changePasswordTitle: string;
    currentPasswordLabel: string;
    newPasswordLabel: string;
    sendOtpBtn: string;
    verifyOtpBtn: string;
    otpCodeLabel: string;
    otpChannelLabel: string;
    verifyEmailTitle: string;
    verifyPhoneTitle: string;
    verifiedBadge: string;
    unverifiedBadge: string;
    resetSuccessMsg: string;
    changeSuccessMsg: string;
    termsAgreeLabel: string;
    legalLinkLabel: string;
  };
  legal: {
    pageTitle: string;
    tabTerms: string;
    tabPrivacy: string;
    updatedPrefix: string;
    pdplBadge: string;
  };
  vaultExtended: {
    uploadScanBtn: string;
    uploadingScan: string;
    viewScanBtn: string;
    scanAttachedBadge: string;
    cloudSyncedBadge: string;
    pendingSyncBadge: string;
    accessHistoryTitle: string;
    accessHistoryEmpty: string;
    revokeAccessBtn: string;
    revokedBadge: string;
    activeGrantBadge: string;
    auditLogsTitle: string;
    endorsedBadge: string;
    unverifiedBadge: string;
  };
  talentsExtended: {
    inviteToJobBtn: string;
    selectJobLabel: string;
    inviteMessagePlaceholder: string;
    sendInviteBtn: string;
    unlockContactBtn: string;
    unlockedBadge: string;
    creditsRemainingLabel: string;
    verifyRequiredHint: string;
    contactRevealTitle: string;
    viewDefaultCvBtn: string;
  };
  employerExtended: {
    tabCompanyKyc: string;
    tabManageJobs: string;
    tabMembers: string;
    tabQuota: string;
    companyProfileTitle: string;
    uploadLicenseBtn: string;
    uploadLogoBtn: string;
    submitKycBtn: string;
    pendingKycBanner: string;
    rejectedKycBanner: string;
    editJobBtn: string;
    pauseJobBtn: string;
    resumeJobBtn: string;
    closeJobBtn: string;
    duplicateJobBtn: string;
    editVesselBtn: string;
    deleteVesselBtn: string;
    inviteMemberTitle: string;
    memberRoleLabel: string;
    quotaActiveJobsLabel: string;
    quotaUnlockCreditsLabel: string;
    quotaUrgentCreditsLabel: string;
    verifiedCertBadge: string;
    selfDeclaredCertBadge: string;
    viewDocScanBtn: string;
    endorseSeaServiceBtn: string;
    scheduleInterviewBtn: string;
    sendOfferBtn: string;
  };
  myJobsExtended: {
    tabInvitations: string;
    acceptInviteBtn: string;
    declineInviteBtn: string;
    withdrawAppBtn: string;
    editAppBtn: string;
    interviewSectionTitle: string;
    confirmInterviewBtn: string;
    declineInterviewBtn: string;
    offerSectionTitle: string;
    acceptOfferBtn: string;
    declineOfferBtn: string;
    joiningPortLabel: string;
    portAgentLabel: string;
    flightDateLabel: string;
    victuallingLabel: string;
    agreedSalaryLabel: string;
    openChatBtn: string;
    leaveReviewBtn: string;
    reportMlcBtn: string;
  };
  chatAndNotifications: {
    notificationsTitle: string;
    markAllReadBtn: string;
    emptyNotifications: string;
    chatTitle: string;
    chatEmpty: string;
    messagePlaceholder: string;
    sendBtn: string;
    attachFileBtn: string;
    callPhoneBtn: string;
    openZaloBtn: string;
    unreadBadge: string;
  };
  trustAndMlc: {
    reviewModalTitle: string;
    ratingLabel: string;
    paidOnTimeLabel: string;
    vesselSafetyLabel: string;
    noIllegalFeeLabel: string;
    commentPlaceholder: string;
    submitReviewBtn: string;
    mlcReportTitle: string;
    reasonLabel: string;
    descriptionPlaceholder: string;
    submitReportBtn: string;
  };
  adminExtended: {
    tabCertificates: string;
    tabUsers: string;
    tabMasterData: string;
    tabAuditLogs: string;
    tabMlcReports: string;
    tabOtaPolicy: string;
    viewLicenseBtn: string;
    rejectionReasonPlaceholder: string;
    topUpQuotaBtn: string;
    runOcrBtn: string;
    approveCertBtn: string;
    rejectCertBtn: string;
    suspendUserBtn: string;
    activateUserBtn: string;
    savePolicyBtn: string;
    addMasterItemBtn: string;
  };
}

export const LIFECYCLE_DICTIONARIES: Record<AppLanguage, LifecycleUiDictionary> = {
  vi: {
    authExtended: {
      forgotPasswordLink: 'Quên mật khẩu?',
      resetPasswordTitle: 'Khôi phục Mật khẩu qua OTP',
      changePasswordTitle: 'Đổi Mật khẩu Tài khoản',
      currentPasswordLabel: 'Mật khẩu hiện tại',
      newPasswordLabel: 'Mật khẩu mới (tối thiểu 8 ký tự)',
      sendOtpBtn: 'Gửi mã OTP',
      verifyOtpBtn: 'Xác thực OTP',
      otpCodeLabel: 'Mã OTP 6 chữ số',
      otpChannelLabel: 'Kênh nhận OTP',
      verifyEmailTitle: 'Xác minh Email',
      verifyPhoneTitle: 'Xác minh Số điện thoại / Zalo',
      verifiedBadge: 'Đã xác minh',
      unverifiedBadge: 'Chưa xác minh',
      resetSuccessMsg: 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại.',
      changeSuccessMsg: 'Đổi mật khẩu thành công.',
      termsAgreeLabel: 'Tôi đồng ý với Điều khoản sử dụng & Chính sách bảo mật (NĐ 13/2023/NĐ-CP)',
      legalLinkLabel: 'Điều khoản & Bảo mật Dữ liệu',
    },
    legal: {
      pageTitle: 'Pháp lý & Bảo vệ Dữ liệu Cá nhân',
      tabTerms: 'Điều khoản Sử dụng (MLC 2006)',
      tabPrivacy: 'Chính sách Bảo mật (NĐ 13/2023)',
      updatedPrefix: 'Cập nhật lần cuối:',
      pdplBadge: 'Tuân thủ Nghị định 13/2023/NĐ-CP & MLC 2006',
    },
    vaultExtended: {
      uploadScanBtn: 'Tải lên bản scan (PDF/JPG/PNG)',
      uploadingScan: 'Đang tải lên kho bảo mật S3...',
      viewScanBtn: 'Xem bản scan gốc',
      scanAttachedBadge: 'Có bản scan gốc',
      cloudSyncedBadge: 'Đã đồng bộ Cloud',
      pendingSyncBadge: 'Chờ đồng bộ',
      accessHistoryTitle: 'Quyền xem Giấy tờ & Nhật ký Truy cập',
      accessHistoryEmpty: 'Chưa có doanh nghiệp nào được cấp quyền xem giấy tờ nhạy cảm.',
      revokeAccessBtn: 'Thu hồi quyền xem',
      revokedBadge: 'Đã thu hồi',
      activeGrantBadge: 'Đang cấp quyền',
      auditLogsTitle: 'Nhật ký Xem Tài liệu Mật (Audit Log)',
      endorsedBadge: 'Chủ tàu đã xác nhận',
      unverifiedBadge: 'Tự khai báo',
    },
    talentsExtended: {
      inviteToJobBtn: 'Mời nhận tàu / Ứng tuyển',
      selectJobLabel: 'Chọn tin tuyển dụng đang mở',
      inviteMessagePlaceholder: 'Lời nhắn gửi thuyền viên (tuyến tàu, lịch nhập tàu, đãi ngộ)...',
      sendInviteBtn: 'Gửi lời mời',
      unlockContactBtn: 'Mở khóa liên hệ & CV ({credits} lượt)',
      unlockedBadge: 'Đã mở khóa liên hệ',
      creditsRemainingLabel: 'Lượt mở CV còn lại: {credits}',
      verifyRequiredHint: 'Doanh nghiệp cần đạt trạng thái Đã xác thực (KYC) để mở khóa liên hệ trực tiếp.',
      contactRevealTitle: 'Thông tin Liên hệ Đã mở khóa',
      viewDefaultCvBtn: 'Xem CV đầy đủ',
    },
    employerExtended: {
      tabCompanyKyc: 'Hồ sơ & KYC',
      tabManageJobs: 'Quản lý Tin',
      tabMembers: 'Thành viên',
      tabQuota: 'Hạn mức B2B',
      companyProfileTitle: 'Hồ sơ Doanh nghiệp & Giấy phép KYC',
      uploadLicenseBtn: 'Tải lên Giấy phép Kinh doanh / Crewing',
      uploadLogoBtn: 'Tải lên Logo Công ty',
      submitKycBtn: 'Lưu & Gửi duyệt KYC',
      pendingKycBanner: 'Doanh nghiệp đang chờ duyệt KYC — tin đăng mới sẽ ở trạng thái Chờ duyệt KYC cho tới khi Admin xác thực.',
      rejectedKycBanner: 'Hồ sơ KYC bị từ chối: {reason}',
      editJobBtn: 'Chỉnh sửa',
      pauseJobBtn: 'Tạm dừng',
      resumeJobBtn: 'Mở lại',
      closeJobBtn: 'Đóng tin',
      duplicateJobBtn: 'Nhân bản',
      editVesselBtn: 'Sửa tàu',
      deleteVesselBtn: 'Xóa tàu',
      inviteMemberTitle: 'Mời thành viên phòng Crewing',
      memberRoleLabel: 'Vai trò phân quyền',
      quotaActiveJobsLabel: 'Hạn mức tin đang mở',
      quotaUnlockCreditsLabel: 'Lượt mở khóa hồ sơ (CV Unlock)',
      quotaUrgentCreditsLabel: 'Lượt đăng tin Tuyển gấp (Urgent)',
      verifiedCertBadge: 'Đã xác thực (Verified)',
      selfDeclaredCertBadge: 'Tự khai báo',
      viewDocScanBtn: 'Xem bản scan chứng chỉ',
      endorseSeaServiceBtn: 'Xác nhận thâm niên',
      scheduleInterviewBtn: 'Đặt lịch Phỏng vấn',
      sendOfferBtn: 'Gửi Phiếu Nhập tàu (Offer)',
    },
    myJobsExtended: {
      tabInvitations: 'Lời mời nhận tàu ({count})',
      acceptInviteBtn: 'Đồng ý nhận lời mời',
      declineInviteBtn: 'Từ chối',
      withdrawAppBtn: 'Rút đơn',
      editAppBtn: 'Cập nhật hồ sơ',
      interviewSectionTitle: 'Lịch Phỏng vấn',
      confirmInterviewBtn: 'Xác nhận tham gia',
      declineInterviewBtn: 'Xin đổi / Từ chối',
      offerSectionTitle: 'Phiếu Đề nghị Nhập tàu (Digital Offer)',
      acceptOfferBtn: 'Chấp nhận Nhập tàu',
      declineOfferBtn: 'Từ chối Offer',
      joiningPortLabel: 'Cảng nhập tàu',
      portAgentLabel: 'Đại lý cảng',
      flightDateLabel: 'Ngày bay dự kiến',
      victuallingLabel: 'Phụ cấp tiền ăn',
      agreedSalaryLabel: 'Lương chốt hợp đồng',
      openChatBtn: 'Nhắn tin 1-1',
      leaveReviewBtn: 'Đánh giá sau hợp đồng',
      reportMlcBtn: 'Báo cáo vi phạm MLC 2006',
    },
    chatAndNotifications: {
      notificationsTitle: 'Trung tâm Thông báo',
      markAllReadBtn: 'Đánh dấu đã đọc tất cả',
      emptyNotifications: 'Bạn chưa có thông báo mới nào.',
      chatTitle: 'Trao đổi Trực tiếp 1-1',
      chatEmpty: 'Chưa có tin nhắn nào. Hãy bắt đầu trao đổi lịch phỏng vấn hoặc thủ tục nhập tàu.',
      messagePlaceholder: 'Nhập tin nhắn gửi thuyền viên / nhà tuyển dụng...',
      sendBtn: 'Gửi',
      attachFileBtn: 'Đính kèm ảnh / PDF',
      callPhoneBtn: 'Gọi điện',
      openZaloBtn: 'Mở Zalo',
      unreadBadge: '{count} chưa đọc',
    },
    trustAndMlc: {
      reviewModalTitle: 'Đánh giá Uy tín Sau Hợp đồng (SIGNED_ON)',
      ratingLabel: 'Điểm đánh giá (1–5 sao)',
      paidOnTimeLabel: 'Trả lương đúng hạn',
      vesselSafetyLabel: 'An toàn tàu & điều kiện sinh hoạt MLC',
      noIllegalFeeLabel: 'Không thu phí môi giới trái phép',
      commentPlaceholder: 'Nhận xét khách quan về chuyến tàu / tác phong làm việc...',
      submitReviewBtn: 'Gửi đánh giá',
      mlcReportTitle: 'Báo cáo Vi phạm Chuẩn MLC 2006',
      reasonLabel: 'Lý do báo cáo',
      descriptionPlaceholder: 'Mô tả chi tiết dấu hiệu thu phí môi giới, tin giả hoặc sai lệch hợp đồng...',
      submitReportBtn: 'Gửi báo cáo tới Admin',
    },
    adminExtended: {
      tabCertificates: 'Duyệt Chứng chỉ STCW',
      tabUsers: 'Người dùng',
      tabMasterData: 'Master Data DB',
      tabAuditLogs: 'Audit Log Tài liệu',
      tabMlcReports: 'Báo cáo MLC 2006',
      tabOtaPolicy: 'Phiên bản & OTA',
      viewLicenseBtn: 'Xem giấy phép KYC',
      rejectionReasonPlaceholder: 'Nhập lý do từ chối (nếu từ chối)...',
      topUpQuotaBtn: 'Cấp thêm Quota B2B',
      runOcrBtn: 'Chạy OCR trích xuất',
      approveCertBtn: 'Duyệt hợp lệ',
      rejectCertBtn: 'Từ chối',
      suspendUserBtn: 'Khóa tài khoản',
      activateUserBtn: 'Kích hoạt lại',
      savePolicyBtn: 'Lưu chính sách OTA',
      addMasterItemBtn: '+ Thêm mới vào DB',
    },
  },
  en: {
    authExtended: {
      forgotPasswordLink: 'Forgot password?',
      resetPasswordTitle: 'Reset Password via OTP',
      changePasswordTitle: 'Change Account Password',
      currentPasswordLabel: 'Current Password',
      newPasswordLabel: 'New Password (min 8 chars)',
      sendOtpBtn: 'Send OTP',
      verifyOtpBtn: 'Verify OTP',
      otpCodeLabel: '6-digit OTP Code',
      otpChannelLabel: 'OTP Channel',
      verifyEmailTitle: 'Verify Email',
      verifyPhoneTitle: 'Verify Phone / Zalo',
      verifiedBadge: 'Verified',
      unverifiedBadge: 'Unverified',
      resetSuccessMsg: 'Password reset successful. Please sign in again.',
      changeSuccessMsg: 'Password updated successfully.',
      termsAgreeLabel: 'I agree to the Terms of Use & Privacy Policy (Decree 13/2023/ND-CP)',
      legalLinkLabel: 'Terms & Data Privacy',
    },
    legal: {
      pageTitle: 'Legal Terms & Personal Data Protection',
      tabTerms: 'Terms of Use (MLC 2006)',
      tabPrivacy: 'Privacy Policy (Decree 13/2023)',
      updatedPrefix: 'Last updated:',
      pdplBadge: 'Compliant with Decree 13/2023/ND-CP & MLC 2006',
    },
    vaultExtended: {
      uploadScanBtn: 'Upload Scan (PDF/JPG/PNG)',
      uploadingScan: 'Uploading to Private S3 Vault...',
      viewScanBtn: 'View Original Scan',
      scanAttachedBadge: 'Scan Attached',
      cloudSyncedBadge: 'Cloud Synced',
      pendingSyncBadge: 'Pending Sync',
      accessHistoryTitle: 'Document Access Grants & Audit History',
      accessHistoryEmpty: 'No employer currently holds access to your private scans.',
      revokeAccessBtn: 'Revoke Access',
      revokedBadge: 'Revoked',
      activeGrantBadge: 'Active Grant',
      auditLogsTitle: 'Sensitive Document Audit Log',
      endorsedBadge: 'Employer Endorsed',
      unverifiedBadge: 'Self-Declared',
    },
    talentsExtended: {
      inviteToJobBtn: 'Invite to Vacancy',
      selectJobLabel: 'Select Active Job Posting',
      inviteMessagePlaceholder: 'Message to seafarer (vessel, sign-on schedule, terms)...',
      sendInviteBtn: 'Send Invitation',
      unlockContactBtn: 'Unlock Contact & CV ({credits} credits)',
      unlockedBadge: 'Contact Unlocked',
      creditsRemainingLabel: 'CV Unlock Credits: {credits}',
      verifyRequiredHint: 'Company must be KYC Verified to unlock seafarer contacts directly.',
      contactRevealTitle: 'Unlocked Contact Details',
      viewDefaultCvBtn: 'View Full CV',
    },
    employerExtended: {
      tabCompanyKyc: 'Company & KYC',
      tabManageJobs: 'Manage Jobs',
      tabMembers: 'Members',
      tabQuota: 'B2B Quota',
      companyProfileTitle: 'Company Profile & KYC License',
      uploadLicenseBtn: 'Upload Business / Manning License',
      uploadLogoBtn: 'Upload Company Logo',
      submitKycBtn: 'Save & Submit KYC',
      pendingKycBanner: 'Company is Pending KYC — new postings stay in Pending KYC status until Admin approval.',
      rejectedKycBanner: 'KYC Rejected: {reason}',
      editJobBtn: 'Edit',
      pauseJobBtn: 'Pause',
      resumeJobBtn: 'Resume',
      closeJobBtn: 'Close',
      duplicateJobBtn: 'Duplicate',
      editVesselBtn: 'Edit Vessel',
      deleteVesselBtn: 'Delete Vessel',
      inviteMemberTitle: 'Invite Crewing Team Member',
      memberRoleLabel: 'Role Permission',
      quotaActiveJobsLabel: 'Active Job Quota',
      quotaUnlockCreditsLabel: 'CV Unlock Credits',
      quotaUrgentCreditsLabel: 'Urgent Post Credits',
      verifiedCertBadge: 'Verified',
      selfDeclaredCertBadge: 'Self-Declared',
      viewDocScanBtn: 'View Certificate Scan',
      endorseSeaServiceBtn: 'Endorse Sea Service',
      scheduleInterviewBtn: 'Schedule Interview',
      sendOfferBtn: 'Send Joining Offer',
    },
    myJobsExtended: {
      tabInvitations: 'Job Invitations ({count})',
      acceptInviteBtn: 'Accept Invitation',
      declineInviteBtn: 'Decline',
      withdrawAppBtn: 'Withdraw',
      editAppBtn: 'Update Application',
      interviewSectionTitle: 'Interview Schedule',
      confirmInterviewBtn: 'Confirm Attendance',
      declineInterviewBtn: 'Decline / Reschedule',
      offerSectionTitle: 'Digital Joining Offer',
      acceptOfferBtn: 'Accept & Sign On',
      declineOfferBtn: 'Decline Offer',
      joiningPortLabel: 'Joining Port',
      portAgentLabel: 'Port Agent',
      flightDateLabel: 'Expected Flight Date',
      victuallingLabel: 'Victualling Allowance',
      agreedSalaryLabel: 'Agreed Salary',
      openChatBtn: '1-1 Chat',
      leaveReviewBtn: 'Leave Post-Contract Review',
      reportMlcBtn: 'Report MLC 2006 Violation',
    },
    chatAndNotifications: {
      notificationsTitle: 'Notifications',
      markAllReadBtn: 'Mark all as read',
      emptyNotifications: 'No notifications yet.',
      chatTitle: 'Direct 1-1 Messaging',
      chatEmpty: 'No messages yet. Start discussing interview or joining instructions.',
      messagePlaceholder: 'Type a message...',
      sendBtn: 'Send',
      attachFileBtn: 'Attach Image / PDF',
      callPhoneBtn: 'Call',
      openZaloBtn: 'Open Zalo',
      unreadBadge: '{count} unread',
    },
    trustAndMlc: {
      reviewModalTitle: 'Post-Contract Review (SIGNED_ON)',
      ratingLabel: 'Rating (1–5 stars)',
      paidOnTimeLabel: 'Wages paid on time',
      vesselSafetyLabel: 'Vessel safety & MLC living standards',
      noIllegalFeeLabel: 'No illegal brokerage fee charged',
      commentPlaceholder: 'Share objective feedback on this contract...',
      submitReviewBtn: 'Submit Review',
      mlcReportTitle: 'Report MLC 2006 Violation',
      reasonLabel: 'Violation Reason',
      descriptionPlaceholder: 'Describe illegal fee demands, fake listing, or misleading terms...',
      submitReportBtn: 'Submit Report to Admin',
    },
    adminExtended: {
      tabCertificates: 'STCW Certificates',
      tabUsers: 'Users',
      tabMasterData: 'Master Data DB',
      tabAuditLogs: 'Document Audit Logs',
      tabMlcReports: 'MLC 2006 Reports',
      tabOtaPolicy: 'App & OTA Policy',
      viewLicenseBtn: 'View KYC License',
      rejectionReasonPlaceholder: 'Rejection reason (optional)...',
      topUpQuotaBtn: 'Top Up B2B Quota',
      runOcrBtn: 'Run OCR Extraction',
      approveCertBtn: 'Verify Valid',
      rejectCertBtn: 'Reject',
      suspendUserBtn: 'Suspend User',
      activateUserBtn: 'Reactivate',
      savePolicyBtn: 'Save OTA Policy',
      addMasterItemBtn: '+ Add Record',
    },
  },
  zh: {
    authExtended: {
      forgotPasswordLink: '忘记密码？',
      resetPasswordTitle: '通过 OTP 重置密码',
      changePasswordTitle: '修改账户密码',
      currentPasswordLabel: '当前密码',
      newPasswordLabel: '新密码（至少8位）',
      sendOtpBtn: '发送验证码',
      verifyOtpBtn: '验证 OTP',
      otpCodeLabel: '6位 OTP 验证码',
      otpChannelLabel: '接收渠道',
      verifyEmailTitle: '验证邮箱',
      verifyPhoneTitle: '验证手机号 / Zalo',
      verifiedBadge: '已验证',
      unverifiedBadge: '未验证',
      resetSuccessMsg: '密码重置成功，请重新登录。',
      changeSuccessMsg: '密码修改成功。',
      termsAgreeLabel: '我同意使用条款与隐私政策（第 13/2023/ND-CP 号法令）',
      legalLinkLabel: '使用条款与数据隐私',
    },
    legal: {
      pageTitle: '法律条款与个人数据保护',
      tabTerms: '使用条款 (MLC 2006)',
      tabPrivacy: '隐私政策 (NĐ 13/2023)',
      updatedPrefix: '最后更新：',
      pdplBadge: '符合第 13/2023/ND-CP 号法令与 MLC 2006',
    },
    vaultExtended: {
      uploadScanBtn: '上传扫描件 (PDF/JPG/PNG)',
      uploadingScan: '正在上传至 S3 私有加密库...',
      viewScanBtn: '查看原始扫描件',
      scanAttachedBadge: '已附扫描件',
      cloudSyncedBadge: '已同步云端',
      pendingSyncBadge: '待同步',
      accessHistoryTitle: '证件访问授权与审计记录',
      accessHistoryEmpty: '暂无企业获准查看您的敏感证件。',
      revokeAccessBtn: '撤销查看权限',
      revokedBadge: '已撤销',
      activeGrantBadge: '授权有效',
      auditLogsTitle: '敏感文档访问审计日志',
      endorsedBadge: '船东已背书',
      unverifiedBadge: '自主申报',
    },
    talentsExtended: {
      inviteToJobBtn: '邀请登船 / 投递',
      selectJobLabel: '选择在招职位',
      inviteMessagePlaceholder: '给船员的留言（船型、登船日期、待遇）...',
      sendInviteBtn: '发送邀请',
      unlockContactBtn: '解锁联系方式与简历（剩余 {credits} 次）',
      unlockedBadge: '已解锁联系',
      creditsRemainingLabel: '剩余简历解锁额度：{credits}',
      verifyRequiredHint: '企业需完成 KYC 认证后方可解锁船员联系方式。',
      contactRevealTitle: '已解锁联系方式',
      viewDefaultCvBtn: '查看完整简历',
    },
    employerExtended: {
      tabCompanyKyc: '企业资料与 KYC',
      tabManageJobs: '职位管理',
      tabMembers: '团队成员',
      tabQuota: 'B2B 额度',
      companyProfileTitle: '企业资料与 KYC 资质文件',
      uploadLicenseBtn: '上传营业执照 / 派遣资质',
      uploadLogoBtn: '上传企业 Logo',
      submitKycBtn: '保存并提交 KYC 审核',
      pendingKycBanner: '企业正在等待 KYC 审核 — 新发布职位将处于待 KYC 审核状态直至管理员批准。',
      rejectedKycBanner: 'KYC 未通过：{reason}',
      editJobBtn: '编辑',
      pauseJobBtn: '暂停',
      resumeJobBtn: '恢复',
      closeJobBtn: '关闭',
      duplicateJobBtn: '复制职位',
      editVesselBtn: '编辑船舶',
      deleteVesselBtn: '删除船舶',
      inviteMemberTitle: '邀请船员部成员',
      memberRoleLabel: '权限角色',
      quotaActiveJobsLabel: '在招职位数额度',
      quotaUnlockCreditsLabel: '简历解锁额度',
      quotaUrgentCreditsLabel: '急聘置顶额度',
      verifiedCertBadge: '已核验',
      selfDeclaredCertBadge: '自主申报',
      viewDocScanBtn: '查看证书扫描件',
      endorseSeaServiceBtn: '背书海上资历',
      scheduleInterviewBtn: '安排面试',
      sendOfferBtn: '发送登船录用通知',
    },
    myJobsExtended: {
      tabInvitations: '登船邀请 ({count})',
      acceptInviteBtn: '接受邀请',
      declineInviteBtn: '拒绝',
      withdrawAppBtn: '撤回申请',
      editAppBtn: '更新申请',
      interviewSectionTitle: '面试安排',
      confirmInterviewBtn: '确认参加',
      declineInterviewBtn: '拒绝 / 改期',
      offerSectionTitle: '电子登船录用书',
      acceptOfferBtn: '接受并确认登船',
      declineOfferBtn: '拒绝录用',
      joiningPortLabel: '登船港口',
      portAgentLabel: '港口代理',
      flightDateLabel: '预计航班日期',
      victuallingLabel: '伙食补贴',
      agreedSalaryLabel: '约定月薪',
      openChatBtn: '1对1沟通',
      leaveReviewBtn: '航次结束评价',
      reportMlcBtn: '举报 MLC 2006 违规',
    },
    chatAndNotifications: {
      notificationsTitle: '消息通知中心',
      markAllReadBtn: '全部标为已读',
      emptyNotifications: '暂无新通知。',
      chatTitle: '1对1 在线沟通',
      chatEmpty: '暂无消息，可开始沟通面试或登船事宜。',
      messagePlaceholder: '输入消息...',
      sendBtn: '发送',
      attachFileBtn: '发送图片 / PDF',
      callPhoneBtn: '拨打电话',
      openZaloBtn: '打开 Zalo',
      unreadBadge: '{count} 条未读',
    },
    trustAndMlc: {
      reviewModalTitle: '合同完成后双向评价 (SIGNED_ON)',
      ratingLabel: '评分（1–5星）',
      paidOnTimeLabel: '按时足额发薪',
      vesselSafetyLabel: '船舶安全与 MLC 生活条件',
      noIllegalFeeLabel: '未收取违规中介费',
      commentPlaceholder: '请填写客观评价...',
      submitReviewBtn: '提交评价',
      mlcReportTitle: '举报违反 MLC 2006 行为',
      reasonLabel: '举报原因',
      descriptionPlaceholder: '请详细描述违规收费、虚假职位或合同欺诈情况...',
      submitReportBtn: '提交至管理员',
    },
    adminExtended: {
      tabCertificates: 'STCW 证书审核',
      tabUsers: '用户管理',
      tabMasterData: '主数据字典',
      tabAuditLogs: '文档审计日志',
      tabMlcReports: 'MLC 2006 举报',
      tabOtaPolicy: '版本与 OTA',
      viewLicenseBtn: '查看 KYC 执照',
      rejectionReasonPlaceholder: '填写驳回原因（可选）...',
      topUpQuotaBtn: '增加 B2B 额度',
      runOcrBtn: '运行 OCR 识别',
      approveCertBtn: '核验通过',
      rejectCertBtn: '驳回',
      suspendUserBtn: '封禁账号',
      activateUserBtn: '恢复激活',
      savePolicyBtn: '保存 OTA 策略',
      addMasterItemBtn: '+ 新增记录',
    },
  },
  ja: {
    authExtended: {
      forgotPasswordLink: 'パスワードをお忘れですか？',
      resetPasswordTitle: 'OTP でパスワード再設定',
      changePasswordTitle: 'パスワード変更',
      currentPasswordLabel: '現在のパスワード',
      newPasswordLabel: '新しいパスワード（8文字以上）',
      sendOtpBtn: 'OTP 送信',
      verifyOtpBtn: 'OTP 認証',
      otpCodeLabel: '6桁 OTP コード',
      otpChannelLabel: '送信チャネル',
      verifyEmailTitle: 'メール認証',
      verifyPhoneTitle: '電話番号 / Zalo 認証',
      verifiedBadge: '認証済み',
      unverifiedBadge: '未認証',
      resetSuccessMsg: 'パスワードを再設定しました。再度ログインしてください。',
      changeSuccessMsg: 'パスワードを変更しました。',
      termsAgreeLabel: '利用規約・個人情報保護方針 (政令 13/2023/ND-CP) に同意します',
      legalLinkLabel: '利用規約・データ保護',
    },
    legal: {
      pageTitle: '法的規約および個人情報保護',
      tabTerms: '利用規約 (MLC 2006)',
      tabPrivacy: 'プライバシーポリシー (政令 13/2023)',
      updatedPrefix: '最終更新日:',
      pdplBadge: '政令 13/2023/ND-CP & MLC 2006 準拠',
    },
    vaultExtended: {
      uploadScanBtn: 'スキャンをアップロード (PDF/JPG/PNG)',
      uploadingScan: '暗号化 S3 保管庫へアップロード中...',
      viewScanBtn: '原本スキャンを見る',
      scanAttachedBadge: 'スキャン添付済',
      cloudSyncedBadge: 'クラウド同期済',
      pendingSyncBadge: '同期待ち',
      accessHistoryTitle: '書類閲覧権限および監査履歴',
      accessHistoryEmpty: '機微書類の閲覧権限を持つ企業はありません。',
      revokeAccessBtn: '閲覧権限を取消',
      revokedBadge: '取消済み',
      activeGrantBadge: '許可中',
      auditLogsTitle: '機微書類アクセス監査ログ',
      endorsedBadge: '船主確認済み',
      unverifiedBadge: '自己申告',
    },
    talentsExtended: {
      inviteToJobBtn: '乗船スカウトを送る',
      selectJobLabel: '募集中の求人を選択',
      inviteMessagePlaceholder: '船員へのメッセージ（船型・乗船予定・条件など）...',
      sendInviteBtn: 'スカウト送信',
      unlockContactBtn: '連絡先と履歴書を開示（残り {credits} 枠）',
      unlockedBadge: '連絡先開示済み',
      creditsRemainingLabel: '履歴書開示クレジット残高: {credits}',
      verifyRequiredHint: '連絡先を直接開示するには企業 KYC 承認が必要です。',
      contactRevealTitle: '開示された連絡先',
      viewDefaultCvBtn: '履歴書全文を見る',
    },
    employerExtended: {
      tabCompanyKyc: '企業情報・KYC',
      tabManageJobs: '求人管理',
      tabMembers: 'メンバー',
      tabQuota: 'B2B 利用枠',
      companyProfileTitle: '企業プロフィールと KYC 許可証',
      uploadLicenseBtn: '事業・配乗許可証をアップロード',
      uploadLogoBtn: '企業ロゴをアップロード',
      submitKycBtn: '保存して KYC 審査を申請',
      pendingKycBanner: 'KYC 審査待ちです — 管理者承認まで新規求人は「KYC審査待ち」状態になります。',
      rejectedKycBanner: 'KYC 却下理由: {reason}',
      editJobBtn: '編集',
      pauseJobBtn: '一時停止',
      resumeJobBtn: '再開',
      closeJobBtn: '終了',
      duplicateJobBtn: '複製',
      editVesselBtn: '船舶編集',
      deleteVesselBtn: '船舶削除',
      inviteMemberTitle: '配乗チームメンバーを招待',
      memberRoleLabel: '権限ロール',
      quotaActiveJobsLabel: '公開求人枠',
      quotaUnlockCreditsLabel: '履歴書開示クレジット',
      quotaUrgentCreditsLabel: '緊急募集クレジット',
      verifiedCertBadge: '認証済み',
      selfDeclaredCertBadge: '自己申告',
      viewDocScanBtn: '証書スキャンを見る',
      endorseSeaServiceBtn: '乗船履歴を証明',
      scheduleInterviewBtn: '面接を設定',
      sendOfferBtn: '乗船オファーを送信',
    },
    myJobsExtended: {
      tabInvitations: '乗船スカウト ({count})',
      acceptInviteBtn: 'スカウトを承諾',
      declineInviteBtn: '辞退',
      withdrawAppBtn: '応募を取下げ',
      editAppBtn: '応募内容を更新',
      interviewSectionTitle: '面接予定',
      confirmInterviewBtn: '参加を確定',
      declineInterviewBtn: '辞退・日程変更',
      offerSectionTitle: '電子乗船オファー (Digital Offer)',
      acceptOfferBtn: 'オファー承諾・乗船確定',
      declineOfferBtn: 'オファー辞退',
      joiningPortLabel: '乗船港',
      portAgentLabel: '港湾代理店',
      flightDateLabel: '渡航予定日',
      victuallingLabel: '食料手当',
      agreedSalaryLabel: '合意給与',
      openChatBtn: '1対1チャット',
      leaveReviewBtn: '契約完了レビュー',
      reportMlcBtn: 'MLC 2006 違反を報告',
    },
    chatAndNotifications: {
      notificationsTitle: '通知センター',
      markAllReadBtn: 'すべて既読にする',
      emptyNotifications: '新しい通知はありません。',
      chatTitle: '1対1 ダイレクトチャット',
      chatEmpty: 'メッセージはまだありません。面接や乗船手続きの連絡を開始してください。',
      messagePlaceholder: 'メッセージを入力...',
      sendBtn: '送信',
      attachFileBtn: '画像 / PDF 添付',
      callPhoneBtn: '電話する',
      openZaloBtn: 'Zalo を開く',
      unreadBadge: '未読 {count} 件',
    },
    trustAndMlc: {
      reviewModalTitle: '乗船契約後の相互評価 (SIGNED_ON)',
      ratingLabel: '評価（1〜5つ星）',
      paidOnTimeLabel: '給与の定時支払い',
      vesselSafetyLabel: '船舶の安全性と MLC 居住環境',
      noIllegalFeeLabel: '違法な紹介手数料なし',
      commentPlaceholder: '客観的なフィードバックを入力してください...',
      submitReviewBtn: '評価を送信',
      mlcReportTitle: 'MLC 2006 違反の報告',
      reasonLabel: '報告理由',
      descriptionPlaceholder: '違法な手数料請求、虚偽求人、契約条件の相違等を記載してください...',
      submitReportBtn: '管理者に報告',
    },
    adminExtended: {
      tabCertificates: 'STCW 証書審査',
      tabUsers: 'ユーザー管理',
      tabMasterData: 'マスターデータ DB',
      tabAuditLogs: '書類監査ログ',
      tabMlcReports: 'MLC 2006 報告',
      tabOtaPolicy: 'アプリ & OTA',
      viewLicenseBtn: 'KYC 許可証を見る',
      rejectionReasonPlaceholder: '却下理由（任意）...',
      topUpQuotaBtn: 'B2B 利用枠を追加',
      runOcrBtn: 'OCR 抽出を実行',
      approveCertBtn: '有効として承認',
      rejectCertBtn: '却下',
      suspendUserBtn: 'アカウント停止',
      activateUserBtn: '再有効化',
      savePolicyBtn: 'OTA ポリシー保存',
      addMasterItemBtn: '+ 新規追加',
    },
  },
  ko: {
    authExtended: {
      forgotPasswordLink: '비밀번호를 잊으셨나요?',
      resetPasswordTitle: 'OTP로 비밀번호 재설정',
      changePasswordTitle: '계정 비밀번호 변경',
      currentPasswordLabel: '현재 비밀번호',
      newPasswordLabel: '새 비밀번호 (최소 8자)',
      sendOtpBtn: 'OTP 발송',
      verifyOtpBtn: 'OTP 인증',
      otpCodeLabel: '6자리 OTP 코드',
      otpChannelLabel: '수신 채널',
      verifyEmailTitle: '이메일 인증',
      verifyPhoneTitle: '휴대폰 / Zalo 인증',
      verifiedBadge: '인증됨',
      unverifiedBadge: '미인증',
      resetSuccessMsg: '비밀번호가 재설정되었습니다. 다시 로그인해 주세요.',
      changeSuccessMsg: '비밀번호가 변경되었습니다.',
      termsAgreeLabel: '이용약관 및 개인정보 보호정책(시행령 13/2023/ND-CP)에 동의합니다',
      legalLinkLabel: '이용약관 및 데이터 보호',
    },
    legal: {
      pageTitle: '법적 고지 및 개인정보 보호',
      tabTerms: '이용약관 (MLC 2006)',
      tabPrivacy: '개인정보 보호정책 (시행령 13/2023)',
      updatedPrefix: '최종 업데이트:',
      pdplBadge: '시행령 13/2023/ND-CP & MLC 2006 준수',
    },
    vaultExtended: {
      uploadScanBtn: '스캔본 업로드 (PDF/JPG/PNG)',
      uploadingScan: '보안 S3 보관함에 업로드 중...',
      viewScanBtn: '원본 스캔본 보기',
      scanAttachedBadge: '스캔본 첨부됨',
      cloudSyncedBadge: '클라우드 동기화됨',
      pendingSyncBadge: '동기화 대기',
      accessHistoryTitle: '서류 열람 권한 및 감사 이력',
      accessHistoryEmpty: '현재 민감 서류 열람 권한이 부여된 기업이 없습니다.',
      revokeAccessBtn: '열람 권한 철회',
      revokedBadge: '철회됨',
      activeGrantBadge: '권한 활성',
      auditLogsTitle: '민감 서류 열람 감사 로그',
      endorsedBadge: '선주사 인증 완료',
      unverifiedBadge: '자가 신고',
    },
    talentsExtended: {
      inviteToJobBtn: '승선 제의 보내기',
      selectJobLabel: '모집 중인 채용 공고 선택',
      inviteMessagePlaceholder: '선원에게 보낼 메시지 (선박, 승선 일정, 처우)...',
      sendInviteBtn: '제의 발송',
      unlockContactBtn: '연락처 및 이력서 잠금 해제 ({credits}회 남음)',
      unlockedBadge: '연락처 해제됨',
      creditsRemainingLabel: '남은 이력서 열람 크레딧: {credits}',
      verifyRequiredHint: '직접 연락처를 열람하려면 기업 KYC 인증이 완료되어야 합니다.',
      contactRevealTitle: '잠금 해제된 연락처 정보',
      viewDefaultCvBtn: '전체 이력서 보기',
    },
    employerExtended: {
      tabCompanyKyc: '기업 정보 및 KYC',
      tabManageJobs: '공고 관리',
      tabMembers: '팀 멤버',
      tabQuota: 'B2B 할당량',
      companyProfileTitle: '기업 프로필 및 KYC 허가증',
      uploadLicenseBtn: '사업자 / 선원관리 허가증 업로드',
      uploadLogoBtn: '기업 로고 업로드',
      submitKycBtn: '저장 및 KYC 심사 요청',
      pendingKycBanner: 'KYC 심사 대기 중 — 관리자 승인 전까지 신규 공고는 KYC 심사 대기 상태가 됩니다.',
      rejectedKycBanner: 'KYC 반려 사유: {reason}',
      editJobBtn: '수정',
      pauseJobBtn: '일시 중지',
      resumeJobBtn: '재개',
      closeJobBtn: '마감',
      duplicateJobBtn: '복제',
      editVesselBtn: '선박 수정',
      deleteVesselBtn: '선박 삭제',
      inviteMemberTitle: '선원관리팀 멤버 초대',
      memberRoleLabel: '권한 역할',
      quotaActiveJobsLabel: '활성 채용 공고 한도',
      quotaUnlockCreditsLabel: '이력서 잠금 해제 크레딧',
      quotaUrgentCreditsLabel: '긴급 채용 크레딧',
      verifiedCertBadge: '인증 완료',
      selfDeclaredCertBadge: '자가 신고',
      viewDocScanBtn: '증서 스캔본 보기',
      endorseSeaServiceBtn: '승선 경력 인증',
      scheduleInterviewBtn: '면접 일정 잡기',
      sendOfferBtn: '승선 제안서(Offer) 발송',
    },
    myJobsExtended: {
      tabInvitations: '승선 제의 ({count})',
      acceptInviteBtn: '제의 수락',
      declineInviteBtn: '거절',
      withdrawAppBtn: '지원 철회',
      editAppBtn: '지원서 수정',
      interviewSectionTitle: '면접 일정',
      confirmInterviewBtn: '참석 확정',
      declineInterviewBtn: '불참 / 일정 변경',
      offerSectionTitle: '전자 승선 제안서 (Digital Offer)',
      acceptOfferBtn: '제안 수락 및 승선 확정',
      declineOfferBtn: '제안 거절',
      joiningPortLabel: '승선 항구',
      portAgentLabel: '항만 대리점',
      flightDateLabel: '예상 항공편 날짜',
      victuallingLabel: '식대 수당',
      agreedSalaryLabel: '합의 급여',
      openChatBtn: '1:1 채팅',
      leaveReviewBtn: '계약 완료 평가 작성',
      reportMlcBtn: 'MLC 2006 위반 신고',
    },
    chatAndNotifications: {
      notificationsTitle: '알림 센터',
      markAllReadBtn: '모두 읽음 처리',
      emptyNotifications: '새 알림이 없습니다.',
      chatTitle: '1:1 다이렉트 채팅',
      chatEmpty: '아직 메시지가 없습니다. 면접이나 승선 절차를 논의해 보세요.',
      messagePlaceholder: '메시지를 입력하세요...',
      sendBtn: '전송',
      attachFileBtn: '이미지 / PDF 첨부',
      callPhoneBtn: '전화 걸기',
      openZaloBtn: 'Zalo 열기',
      unreadBadge: '{count}건 읽지 않음',
    },
    trustAndMlc: {
      reviewModalTitle: '승선 계약 완료 후 상호 평가 (SIGNED_ON)',
      ratingLabel: '평점 (1–5점)',
      paidOnTimeLabel: '급여 정시 지급',
      vesselSafetyLabel: '선박 안전 및 MLC 거주 환경',
      noIllegalFeeLabel: '불법 알선 수수료 없음',
      commentPlaceholder: '객관적인 후기를 작성해 주세요...',
      submitReviewBtn: '평가 제출',
      mlcReportTitle: 'MLC 2006 위반 신고',
      reasonLabel: '신고 사유',
      descriptionPlaceholder: '불법 수수료 요구, 허위 공고 또는 계약 조건 오도를 상세히 적어주세요...',
      submitReportBtn: '관리자에게 신고 제출',
    },
    adminExtended: {
      tabCertificates: 'STCW 증서 심사',
      tabUsers: '사용자 관리',
      tabMasterData: '마스터 데이터 DB',
      tabAuditLogs: '문서 감사 로그',
      tabMlcReports: 'MLC 2006 신고',
      tabOtaPolicy: '앱 및 OTA 정책',
      viewLicenseBtn: 'KYC 허가증 보기',
      rejectionReasonPlaceholder: '반려 사유 (선택 사항)...',
      topUpQuotaBtn: 'B2B 할당량 충전',
      runOcrBtn: 'OCR 추출 실행',
      approveCertBtn: '유효 승인',
      rejectCertBtn: '반려',
      suspendUserBtn: '계정 정지',
      activateUserBtn: '재활성화',
      savePolicyBtn: 'OTA 정책 저장',
      addMasterItemBtn: '+ 항목 추가',
    },
  },
};

export function getLifecycleDictionary(lang: AppLanguage): LifecycleUiDictionary {
  return LIFECYCLE_DICTIONARIES[lang] ?? LIFECYCLE_DICTIONARIES.vi;
}

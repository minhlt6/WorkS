'use client';

import { memo, useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search, ShieldAlert, UserCheck } from 'lucide-react';
import { type AppLanguage, getLifecycleDictionary } from '@crewlink/maritime-constants';
import type { AdminUserSummaryDto } from '@crewlink/shared-types';
import { listUsers, updateUserStatus } from '@/lib/admin-api';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { Badge } from './ui';

const COPY: Record<
  AppLanguage,
  {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    allRoles: string;
    allStatuses: string;
    colUser: string;
    colRole: string;
    colVerification: string;
    colStatus: string;
    colActions: string;
    emailVerified: string;
    phoneVerified: string;
    unverified: string;
    empty: string;
    selfGuard: string;
  }
> = {
  vi: {
    title: 'Quản lý Người dùng & Trạng thái Tài khoản',
    subtitle: 'Tìm kiếm thuyền viên, nhà tuyển dụng, kiểm tra xác thực Email/SĐT và khóa/mở tài khoản.',
    searchPlaceholder: 'Tìm theo họ tên, email hoặc số điện thoại...',
    allRoles: 'Mọi vai trò',
    allStatuses: 'Mọi trạng thái',
    colUser: 'Người dùng',
    colRole: 'Vai trò',
    colVerification: 'Xác thực OTP',
    colStatus: 'Trạng thái',
    colActions: 'Thao tác',
    emailVerified: 'Email ✓',
    phoneVerified: 'SĐT ✓',
    unverified: 'Chưa xác thực',
    empty: 'Không tìm thấy tài khoản nào khớp bộ lọc.',
    selfGuard: 'Tài khoản đang đăng nhập',
  },
  en: {
    title: 'User & Account Status Management',
    subtitle: 'Search seafarers, employers, inspect Email/Phone verification, and activate or suspend accounts.',
    searchPlaceholder: 'Search by name, email, or phone...',
    allRoles: 'All Roles',
    allStatuses: 'All Statuses',
    colUser: 'User',
    colRole: 'Role',
    colVerification: 'OTP Verification',
    colStatus: 'Status',
    colActions: 'Actions',
    emailVerified: 'Email ✓',
    phoneVerified: 'Phone ✓',
    unverified: 'Unverified',
    empty: 'No users match the current filter.',
    selfGuard: 'Current session',
  },
  zh: {
    title: '用户与账户状态管理',
    subtitle: '搜索船员、雇主，检查邮箱/手机验证状态，并启用或封禁账户。',
    searchPlaceholder: '按姓名、邮箱或手机号搜索...',
    allRoles: '所有角色',
    allStatuses: '所有状态',
    colUser: '用户',
    colRole: '角色',
    colVerification: 'OTP 验证',
    colStatus: '状态',
    colActions: '操作',
    emailVerified: '邮箱 ✓',
    phoneVerified: '手机 ✓',
    unverified: '未验证',
    empty: '没有符合条件的用户。',
    selfGuard: '当前登录账号',
  },
  ja: {
    title: 'ユーザー・アカウント管理',
    subtitle: '船員・事業者の検索、メール/電話番号認証の確認、アカウントの有効化・停止を行います。',
    searchPlaceholder: '氏名、メール、電話番号で検索...',
    allRoles: 'すべてのロール',
    allStatuses: 'すべての状態',
    colUser: 'ユーザー',
    colRole: 'ロール',
    colVerification: 'OTP 認証',
    colStatus: 'ステータス',
    colActions: '操作',
    emailVerified: 'メール ✓',
    phoneVerified: '電話 ✓',
    unverified: '未認証',
    empty: '条件に一致するユーザーはいません。',
    selfGuard: 'ログイン中',
  },
  ko: {
    title: '사용자 및 계정 상태 관리',
    subtitle: '선원·선주 검색, 이메일/휴대폰 인증 여부 확인 및 계정 활성화/정지를 관리합니다.',
    searchPlaceholder: '이름, 이메일 또는 전화번호 검색...',
    allRoles: '모든 역할',
    allStatuses: '모든 상태',
    colUser: '사용자',
    colRole: '역할',
    colVerification: 'OTP 인증',
    colStatus: '상태',
    colActions: '작업',
    emailVerified: '이메일 ✓',
    phoneVerified: '휴대폰 ✓',
    unverified: '미인증',
    empty: '조건에 맞는 사용자가 없습니다.',
    selfGuard: '현재 로그인됨',
  },
};

export const UsersPanel = memo(function UsersPanel({
  language,
  currentAdminId,
}: {
  language: AppLanguage;
  currentAdminId: string;
}) {
  const ext = getLifecycleDictionary(language).adminExtended;
  const copy = COPY[language] ?? COPY.vi;

  const [role, setRole] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 250);

  const [users, setUsers] = useState<AdminUserSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await listUsers({ role, status, q: debouncedQuery });
      setUsers(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách người dùng');
    } finally {
      setLoading(false);
    }
  }, [role, status, debouncedQuery]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleToggleStatus = async (user: AdminUserSummaryDto, next: 'ACTIVE' | 'SUSPENDED') => {
    setBusyId(user.id);
    setError(null);
    try {
      const updated = await updateUserStatus(user.id, next);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cập nhật trạng thái người dùng thất bại');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4">
        <div>
          <h2 className="text-base font-semibold">{copy.title}</h2>
          <p className="mt-0.5 text-xs text-ink-soft">{copy.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative w-full sm:w-64">
            <Search size={15} aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              data-testid="admin-users-search-input"
              placeholder={copy.searchPlaceholder}
              className="field h-9 pl-9 text-xs"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <select
            data-testid="admin-users-role-filter"
            className="field h-9 w-auto text-xs"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          >
            <option value="ALL">{copy.allRoles}</option>
            <option value="SEAFARER">SEAFARER</option>
            <option value="EMPLOYER">EMPLOYER</option>
            <option value="ADMIN">ADMIN</option>
          </select>
          <select
            data-testid="admin-users-status-filter"
            className="field h-9 w-auto text-xs"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="ALL">{copy.allStatuses}</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="PENDING_VERIFICATION">PENDING_VERIFICATION</option>
            <option value="SUSPENDED">SUSPENDED</option>
          </select>
          <button
            type="button"
            disabled={loading}
            onClick={() => void load()}
            className="btn btn-secondary h-9 px-3 text-xs"
          >
            <RefreshCw size={14} aria-hidden className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="border-b border-line bg-danger-bg px-4 py-2.5 text-xs font-medium text-danger">
          {error}
        </p>
      )}

      {users.length === 0 ? (
        <p className="px-4 py-10 text-center text-ink-muted">{loading ? '...' : copy.empty}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead className="table-head bg-canvas">
              <tr>
                <th>{copy.colUser}</th>
                <th>{copy.colRole}</th>
                <th>{copy.colVerification}</th>
                <th>{copy.colStatus}</th>
                <th className="!text-right">{copy.colActions}</th>
              </tr>
            </thead>
            <tbody className="table-body">
              {users.map((u) => {
                const isSelf = u.id === currentAdminId;
                const busy = busyId === u.id;
                return (
                  <tr key={u.id} data-testid={`admin-user-row-${u.id}`} className="hover:bg-canvas">
                    <td className="min-w-[220px]">
                      <p className="font-semibold">{u.fullName}</p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {u.email}
                        {u.phone ? ` • ${u.phone}` : ''}
                      </p>
                    </td>
                    <td>
                      <Badge
                        tone={
                          u.role === 'ADMIN'
                            ? 'primary'
                            : u.role === 'EMPLOYER'
                              ? 'sand'
                              : 'neutral'
                        }
                      >
                        {u.role}
                      </Badge>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1.5">
                        {u.emailVerified && <Badge tone="ok">{copy.emailVerified}</Badge>}
                        {u.phoneVerified && <Badge tone="ok">{copy.phoneVerified}</Badge>}
                        {!u.emailVerified && !u.phoneVerified && (
                          <Badge tone="neutral">{copy.unverified}</Badge>
                        )}
                      </div>
                    </td>
                    <td>
                      <Badge
                        tone={
                          u.status === 'ACTIVE'
                            ? 'ok'
                            : u.status === 'SUSPENDED'
                              ? 'danger'
                              : 'sand'
                        }
                      >
                        {u.status}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap text-right">
                      {isSelf ? (
                        <span className="text-xs text-ink-muted">{copy.selfGuard}</span>
                      ) : u.status === 'ACTIVE' ? (
                        <button
                          type="button"
                          disabled={busy}
                          data-testid={`admin-user-suspend-${u.id}`}
                          onClick={() => void handleToggleStatus(u, 'SUSPENDED')}
                          className="btn btn-danger h-8 text-xs"
                        >
                          <ShieldAlert size={14} aria-hidden />
                          {ext.suspendUserBtn}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          data-testid={`admin-user-activate-${u.id}`}
                          onClick={() => void handleToggleStatus(u, 'ACTIVE')}
                          className="btn btn-primary h-8 text-xs"
                        >
                          <UserCheck size={14} aria-hidden />
                          {ext.activateUserBtn}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
});

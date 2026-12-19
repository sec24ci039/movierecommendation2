import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, Shield, UserCheck, UserX } from 'lucide-react';
import { useState } from 'react';
import { apiFetch } from '../../services/api';

interface AdminUserRow {
  id: string;
  email: string;
  username: string;
  displayName: string;
  isEmailVerified: boolean;
  isSuspended: boolean;
  lastActiveAt: string | null;
  role: { name: 'USER' | 'ADMIN' };
}

export function AdminUsersPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'users', search],
    queryFn: () =>
      apiFetch<{ users: AdminUserRow[] }>(
        `/admin/users${search.trim() ? `?q=${encodeURIComponent(search.trim())}` : ''}`,
      ),
  });

  const updateUser = useMutation({
    mutationFn: (payload: { id: string; role?: 'USER' | 'ADMIN'; isSuspended?: boolean }) =>
      apiFetch(`/admin/users/${payload.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ role: payload.role, isSuspended: payload.isSuspended }),
      }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] }),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white">User Management</h1>
          <p className="text-xs text-[#9CA3AF]">Search users, assign roles, or suspend/restore accounts.</p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search email or username..."
            className="h-9 w-full rounded-xl border border-[#29313D] bg-[#12151C] pl-9 pr-3 text-xs text-white"
          />
        </div>
      </div>

      <div className="rounded-2xl border border-[#29313D] bg-[#12151C] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#29313D] text-[#9CA3AF]">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#29313D]">
            {isLoading ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-[#9CA3AF]">
                  Loading users...
                </td>
              </tr>
            ) : (
              (data?.users ?? []).map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-semibold text-white">
                    {u.displayName} <span className="text-[#9CA3AF]">@{u.username}</span>
                  </td>
                  <td className="px-4 py-3">{u.email}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#191D25] px-2.5 py-0.5 font-bold text-[#A3FF12] border border-[#29313D]">
                      <Shield className="h-3 w-3" /> {u.role.name}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {u.isSuspended ? (
                      <span className="rounded-full bg-red-500/15 px-2 py-0.5 font-bold text-red-400">
                        Suspended
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-bold text-emerald-400">
                        Active
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateUser.mutate({
                          id: u.id,
                          role: u.role.name === 'ADMIN' ? 'USER' : 'ADMIN',
                        })
                      }
                      className="rounded-lg border border-[#29313D] px-2.5 py-1 text-white hover:border-[#A3FF12]"
                    >
                      Toggle Role
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateUser.mutate({ id: u.id, isSuspended: !u.isSuspended })
                      }
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 ${
                        u.isSuspended
                          ? 'border-emerald-500/40 text-emerald-400'
                          : 'border-red-500/40 text-red-400'
                      }`}
                    >
                      {u.isSuspended ? (
                        <>
                          <UserCheck className="h-3.5 w-3.5" /> Restore
                        </>
                      ) : (
                        <>
                          <UserX className="h-3.5 w-3.5" /> Suspend
                        </>
                      )}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
